import { PROFICIENCY, STORAGE_KEYS } from '../config.js'
import { INTERVALS, CHORD_ORDER } from '../music/ear.js'
import { cellKey, cellsInRange, FULL_NECK, STANDARD_GUITAR } from '../music/fretboard.js'
import { scalePositions, SCALES } from '../music/scales.js'
import { EXERCISE_DOMAIN } from '../music/technique.js'
import { THEORY_DOMAIN } from '../music/theoryQuiz.js'
import { CHORD_DOMAIN } from './chordsProgress.js'
import { dayKey } from './player.js'
import { scaleProbeKey } from './scalesProgress.js'

// Medição discreta do domínio: é o que o radar mostra. Não existe uma tela de teste: algumas perguntas
// do próprio treino são "medições", e a pessoa não sabe quais. Uma pergunta só vira medição quando é justa:
// - o item não apareceu na última hora (mede a memória de verdade, não o que acabou de ver);
// - o item não foi medido nas últimas 12 h (cada item é medido no máximo uma vez por sessão);
// - aí, metade das vezes, a pergunta seguinte é desse item (o que foi medido há mais tempo vem primeiro).
// Cada medição vale como uma questão de prova:
// - certa e rápida (até 3 s) vale 1; certa e devagar vale menos (até 0,2 a partir de 10 s: contou casas);
// - errada TIRA ponto: 1/(opções − 1). Assim chutar não compensa (na média, chute vale zero);
// - mostrar a resposta ("não sei") vale 0.
// A medição nova de um item substitui a anterior: errar o que sabia faz o domínio cair.
// Domínio = soma das notas de todos os itens / total de itens (o que nunca foi medido vale 0).
// 100% = todos os itens certos e rápidos, medidos longe do treino.

const clamp01 = (x) => Math.min(1, Math.max(0, x))
const round2 = (x) => Math.round(x * 100) / 100

// Todos os desenhos das 11 escalas, tocados com o microfone (o "tocar junto" das escalas, em Teoria)
const SCALE_SHAPES = Object.keys(SCALES).flatMap((scale) =>
  scalePositions(STANDARD_GUITAR, 0, scale).map((_, i) => scaleProbeKey(scale, i + 1)),
)

// Todos os itens de cada habilidade (o que precisa saber para 100%)
export const DOMAINS = {
  // as 78 casas, da 0 à 12, nas 6 cordas
  fretboard: cellsInRange(STANDARD_GUITAR, FULL_NECK).map(cellKey),
  // 12 notas (com o Dó antes), 12 intervalos e 9 tipos de acorde
  ear: [
    ...Array.from({ length: 12 }, (_, pc) => `note-${pc}`),
    ...INTERVALS.map((n) => `interval-${n}`),
    ...CHORD_ORDER.map((id) => `chord-${id}`),
  ],
  // 14 acordes abertos e 8 desenhos com pestana
  chords: CHORD_DOMAIN,
  // técnica: os exercícios (src/music/technique.js) e os desenhos de escala, tocados com o microfone
  technique: [...EXERCISE_DOMAIN, ...SCALE_SHAPES],
  // teoria: intervalos (no papel e no braço), tons, graus do campo harmônico, acordes e escalas
  theory: THEORY_DOMAIN,
}

// Quanto vale uma medição. choices = quantos botões de resposta (null = não dá para chutar, ex.: no violão)
export function probeCredit({ correct, skipped = false, ms, choices = null }, rules = PROFICIENCY) {
  if (skipped) return 0
  if (!correct) return choices ? -1 / Math.max(1, choices - 1) : 0
  if (ms <= rules.fast) return 1
  if (ms >= rules.slow) return rules.floor
  return 1 - ((1 - rules.floor) * (ms - rules.fast)) / (rules.slow - rules.fast)
}

// Um item pode ser medido agora?
export function canProbe(record, key, now, rules = PROFICIENCY) {
  const seen = record.seen[key] ?? -Infinity
  const measured = record.items[key]?.at ?? -Infinity
  return now - seen >= rules.unseenMs && now - measured >= rules.reprobeMs
}

// Escolhe um item para medir entre keys (os que a pergunta pode mostrar), ou null (pergunta normal)
export function pickProbe(record, keys, now, rand = Math.random, rules = PROFICIENCY) {
  const ready = keys.filter((key) => canProbe(record, key, now, rules))
  if (!ready.length || rand() >= rules.chance) return null
  // O que foi medido há mais tempo (ou nunca) primeiro; empate: sorteio
  const age = (key) => record.items[key]?.at ?? -Infinity
  const oldest = Math.min(...ready.map(age))
  const pool = ready.filter((key) => age(key) === oldest)
  return pool[Math.floor(rand() * pool.length)]
}

// Registra uma resposta de um item do domínio. probe: era uma medição. Devolve o registro novo (puro)
export function applyAnswer(record, key, { probe, credit }, now, rules = PROFICIENCY) {
  const seen = { ...record.seen, [key]: now }
  if (!probe) return { ...record, seen }
  const old = record.items[key]?.c
  const c = round2(credit)
  // Esqueceu (sabia e errou agora) ou aprendeu (não sabia e acertou agora): guarda os últimos
  let change = null
  if (old !== undefined && old >= rules.forgotten && c <= 0) change = 'forgotten'
  else if ((old === undefined || old <= 0) && c >= rules.forgotten) change = 'learned'
  const changes = change ? [...record.changes, { key, change, at: now }].slice(-rules.changesKept) : record.changes
  return { ...record, seen, changes, items: { ...record.items, [key]: { c, at: now } } }
}

// Partes de uma habilidade que pesam igual. Técnica: metade os exercícios, metade as escalas
// (as escalas têm muito mais itens e, somadas direto, valeriam quase tudo)
const PARTS = { technique: [EXERCISE_DOMAIN, SCALE_SHAPES] }

// Domínio da habilidade (0 a 1)
export function skillScore(record, skill) {
  const parts = PARTS[skill] ?? [DOMAINS[skill]]
  if (!parts[0]?.length) return 0
  const mean = (keys) => keys.reduce((sum, key) => sum + (record.items[key]?.c ?? 0), 0) / keys.length
  return clamp01(parts.reduce((sum, keys) => sum + mean(keys), 0) / parts.length)
}

// Quantos itens já foram medidos
export const measuredCount = (record, skill) => DOMAINS[skill].filter((key) => record.items[key]).length

// ---------- Salvo no aparelho: { fretboard: { items: { chave: { c, at } }, seen, changes, days }, ear: … } ----------

const EMPTY = { items: {}, seen: {}, changes: [], days: {} }

// As escalas eram medidas à parte ("scales"); agora contam para Técnica, com "scale-" na frente.
// Só na primeira vez: depois que Técnica é salva, ela já tem tudo.
function oldScales(saved) {
  const prefix = (obj = {}) => Object.fromEntries(Object.entries(obj).map(([key, value]) => [`scale-${key}`, value]))
  return { ...saved, items: prefix(saved.items), seen: prefix(saved.seen), changes: (saved.changes ?? []).map((c) => ({ ...c, key: `scale-${c.key}` })) }
}

// Registro de uma habilidade, aceitando o formato antigo (teste de nível com nota por item)
export function skillRecord(all, skill) {
  const saved = skill === 'technique' && !all.technique && all.scales ? oldScales(all.scales) : (all[skill] ?? {})
  const items = {}
  for (const [key, value] of Object.entries(saved.items ?? {})) {
    items[key] = typeof value === 'number' ? { c: value, at: saved.at ?? 0 } : value
  }
  return { ...EMPTY, seen: { ...saved.seen }, changes: saved.changes ?? [], days: { ...saved.days }, items }
}

export function readProficiency() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.proficiency))
    if (saved && typeof saved === 'object') return saved
  } catch {
    // dado corrompido ou localStorage bloqueado: começa do zero
  }
  return {}
}

export const readSkillRecord = (skill) => skillRecord(readProficiency(), skill)

function saveSkillRecord(skill, record) {
  try {
    localStorage.setItem(STORAGE_KEYS.proficiency, JSON.stringify({ ...readProficiency(), [skill]: record }))
  } catch {
    // sem problema: só não fica salvo
  }
}

// Escolhe a próxima medição de uma habilidade (ou null). keys: os itens que a pergunta pode mostrar agora
export const nextProbe = (skill, keys, now = Date.now()) =>
  pickProbe(readSkillRecord(skill), keys.filter((key) => DOMAINS[skill].includes(key)), now)

// Pode medir este item agora? (escalas: a pessoa escolhe o que tocar, então cada volta justa mede)
export const probeReady = (skill, key, now = Date.now()) => DOMAINS[skill].includes(key) && canProbe(readSkillRecord(skill), key, now)

// Guarda uma resposta de um item do domínio (medição ou não) e o domínio do dia (para gráficos no futuro)
export function saveAnswer(skill, key, answer, rules = PROFICIENCY) {
  if (!DOMAINS[skill]?.includes(key)) return
  const now = Date.now()
  const credit = answer.probe ? probeCredit(answer, answer.rules ?? rules) : 0
  let record = applyAnswer(readSkillRecord(skill), key, { probe: answer.probe, credit }, now, rules)
  if (answer.probe) {
    const day = dayKey(now)
    const days = { ...record.days, [day]: round2(skillScore(record, skill)) }
    const keep = Object.keys(days).sort().slice(-rules.historyDays)
    record = { ...record, days: Object.fromEntries(keep.map((d) => [d, days[d]])) }
  }
  saveSkillRecord(skill, record)
}

