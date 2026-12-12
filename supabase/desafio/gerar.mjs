// Gera o supabase/04_desafio_perguntas.sql a partir de perguntas.mjs.
// Como usar (na pasta do projeto): node supabase/desafio/gerar.mjs
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { normalize } from './normalizar.mjs'
import { PROMPTS } from './perguntas.mjs'

const out = fileURLToPath(new URL('../04_desafio_perguntas.sql', import.meta.url))
const sql = (text) => `'${String(text).replaceAll("'", "''")}'`
const withoutParens = (text) => text.replace(/\([^)]*\)/g, ' ') // "Yellow (Coldplay)" também vale "Yellow"

const promptRows = []
const answerRows = []
const problems = []
const promptIds = new Set()

for (const prompt of PROMPTS) {
  if (promptIds.has(prompt.id)) problems.push(`pergunta repetida: ${prompt.id}`)
  promptIds.add(prompt.id)
  promptRows.push(`  (${sql(prompt.id)}, ${sql(prompt.en)}, ${sql(prompt.pt)})`)

  const owner = new Map() // jeito de escrever -> resposta dona dele (um jeito só pode ter uma dona)
  const names = new Set()
  const lines = prompt.answers.split('\n').map((line) => line.trim()).filter(Boolean)
  for (const line of lines) {
    const [nameText, fameText, ...extra] = line.split('|').map((part) => part.trim())
    const [en, pt = en] = nameText.split(' / ').map((part) => part.trim())
    const fame = Number(fameText)
    if (!(fame >= 1 && fame <= 5)) problems.push(`${prompt.id}: fama errada em "${line}"`)
    if (names.has(en)) problems.push(`${prompt.id}: resposta repetida "${en}"`)
    names.add(en)

    const spellings = [...new Set([en, pt, withoutParens(en), withoutParens(pt), ...extra].map(normalize).filter(Boolean))]
    const own = spellings.filter((spelling) => {
      if (owner.has(spelling)) {
        problems.push(`${prompt.id}: "${spelling}" serve para "${owner.get(spelling)}" e "${en}"`)
        return false
      }
      owner.set(spelling, en)
      return true
    })
    answerRows.push(`  (${sql(prompt.id)}, ${sql(en)}, ${sql(pt)}, ${fame}, array[${own.map(sql).join(', ')}])`)
  }
}

if (problems.length) {
  console.error(problems.join('\n'))
  process.exit(1)
}

const ids = PROMPTS.map((p) => sql(p.id)).join(', ')
const text = `-- Perguntas do Desafio do dia e as respostas certas de cada uma.
-- Gerado por supabase/desafio/gerar.mjs a partir de supabase/desafio/perguntas.mjs: não edite à mão.
-- Como usar: depois do 03_desafio.sql, cole este arquivo no SQL Editor do Supabase e clique em "Run".
-- Pode rodar de novo: atualiza as perguntas e as respostas. Perguntas que saíram da lista
-- param de ser sorteadas, mas os dias que já foram jogados continuam iguais.

insert into public.challenge_prompts (id, text_en, text_pt) values
${promptRows.join(',\n')}
on conflict (id) do update set text_en = excluded.text_en, text_pt = excluded.text_pt;

update public.challenge_prompts set active = (id in (${ids}));

-- Os jeitos de escrever são refeitos do zero (o banco normaliza de novo com challenge_norm)
delete from public.challenge_aliases where prompt_id in (${ids});

with v (prompt_id, name_en, name_pt, fame, spellings) as (values
${answerRows.join(',\n')}
), e as (
  insert into public.challenge_entries (prompt_id, name_en, name_pt, fame, source)
  select v.prompt_id, v.name_en, v.name_pt, v.fame, 'seed' from v
  on conflict (prompt_id, name_en) do update
    set name_pt = excluded.name_pt, fame = excluded.fame, valid = true
  returning id, prompt_id, name_en
)
insert into public.challenge_aliases (prompt_id, norm, entry_id)
select distinct on (v.prompt_id, public.challenge_norm(s.norm)) v.prompt_id, public.challenge_norm(s.norm), e.id
from v
join e on e.prompt_id = v.prompt_id and e.name_en = v.name_en
cross join lateral unnest(v.spellings) as s (norm)
on conflict (prompt_id, norm) do update set entry_id = excluded.entry_id;
`

writeFileSync(out, text)
console.log(`${PROMPTS.length} perguntas e ${answerRows.length} respostas em ${out}`)
