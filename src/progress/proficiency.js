import { PROFICIENCY, STORAGE_KEYS } from '../config.js'

// Teste de nível: é o que o radar mostra. O treino não mexe no radar; só o teste mede.
// Por que assim: no treino a pessoa escolhe as opções (só algumas cordas, só notas naturais…), pode errar
// sem perder nada e repetir o que já sabe. No teste as condições são sempre as mesmas e difíceis:
// - tudo entra (ex.: as 78 casas do braço, da 0 à 12, nas 6 cordas), cada item uma vez;
// - resposta certa e rápida (até 3 s) vale 1; certa e devagar vale menos (até 0,2: a pessoa contou casas);
// - resposta errada TIRA ponto: 1/(opções − 1). Assim chutar não compensa (na média, chute vale zero);
// - "Não sei" vale 0: é melhor ser honesto do que chutar.
// A nota de cada item fica guardada: o próximo teste mostra o que a pessoa esqueceu e o que aprendeu.
// Funções puras (menos read/save): recebem o "agora" para poderem ser testadas.

const EMPTY_SKILL = { score: 0, best: 0, at: null, tests: 0, practice: 0, items: {}, history: [] }
const clamp01 = (x) => Math.min(1, Math.max(0, x))
const round2 = (x) => Math.round(x * 100) / 100

// Embaralha uma lista (sem mexer na original). rand: Math.random, ou uma função fixa nos testes
export function shuffle(list, rand = Math.random) {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

// Quanto vale uma resposta do teste. answer = { correct, skipped, ms, choices }
export function answerCredit({ correct, skipped = false, ms, choices }, rules = PROFICIENCY) {
  if (skipped) return 0
  if (!correct) return -1 / Math.max(1, choices - 1)
  if (ms <= rules.fast) return 1
  if (ms >= rules.slow) return rules.floor
  return 1 - ((1 - rules.floor) * (ms - rules.fast)) / (rules.slow - rules.fast)
}

// Resultado de um teste inteiro. answers = [{ key, correct, skipped, ms, choices }]
export function scoreTest(answers, rules = PROFICIENCY) {
  const items = {}
  let sum = 0
  const count = { right: 0, fast: 0, wrong: 0, skipped: 0 }
  for (const a of answers) {
    const credit = answerCredit(a, rules)
    items[a.key] = round2(credit)
    sum += credit
    if (a.skipped) count.skipped++
    else if (!a.correct) count.wrong++
    else {
      count.right++
      if (a.ms <= rules.fast) count.fast++
    }
  }
  return { score: answers.length ? clamp01(sum / answers.length) : 0, items, total: answers.length, ...count }
}

// O que mudou desde o teste anterior: forgotten = valia bem e agora errou ou pulou; learned = o contrário
export function compareItems(before, now, rules = PROFICIENCY) {
  const forgotten = []
  const learned = []
  for (const [key, credit] of Object.entries(now)) {
    const old = before[key]
    if (old === undefined) continue
    if (old >= rules.forgotten && credit <= 0) forgotten.push(key)
    else if (old <= 0 && credit >= rules.forgotten) learned.push(key)
  }
  return { forgotten, learned }
}

// O teste está liberado? O primeiro sempre; depois, a cada unlockAfter respostas de treino
export function testStatus(record, unlockAfter) {
  if (!record.tests) return { available: true, remaining: 0, first: true }
  const remaining = Math.max(0, unlockAfter - record.practice)
  return { available: remaining === 0, remaining, first: false }
}

// Guarda um teste terminado. Devolve { record, result } (result: nota, a anterior, o melhor e o que mudou)
export function recordTest(record, answers, now, rules = PROFICIENCY) {
  const scored = scoreTest(answers, rules)
  const changes = record.tests ? compareItems(record.items, scored.items, rules) : { forgotten: [], learned: [] }
  const next = {
    ...record,
    score: scored.score,
    best: Math.max(record.best, scored.score),
    at: now,
    tests: record.tests + 1,
    practice: 0, // o próximo teste pede treino de novo
    items: { ...record.items, ...scored.items },
    history: [...record.history, { at: now, score: round2(scored.score) }].slice(-rules.history),
  }
  return {
    record: next,
    result: { ...scored, ...changes, previous: record.tests ? record.score : null, previousBest: record.best },
  }
}

// ---------- Salvo no aparelho: { fretboard: { score, best, at, tests, practice, items, history }, ear: … } ----------

export function readProficiency() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.proficiency))
    if (saved && typeof saved === 'object') return saved
  } catch {
    // dado corrompido ou localStorage bloqueado: começa do zero
  }
  return {}
}

export const skillRecord = (all, skill) => ({ ...EMPTY_SKILL, ...all[skill] })

export function saveSkillRecord(skill, record) {
  try {
    const all = readProficiency()
    localStorage.setItem(STORAGE_KEYS.proficiency, JSON.stringify({ ...all, [skill]: record }))
  } catch {
    // sem problema: só não fica salvo
  }
}

export const readSkillRecord = (skill) => skillRecord(readProficiency(), skill)

// Uma resposta de treino conta para liberar o próximo teste
export function countPractice(skill, n = 1) {
  const record = readSkillRecord(skill)
  if (!record.tests) return // antes do primeiro teste não precisa contar: ele já está liberado
  saveSkillRecord(skill, { ...record, practice: record.practice + n })
}
