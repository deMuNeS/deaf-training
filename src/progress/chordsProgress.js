import { STORAGE_KEYS } from '../config.js'
import { averageMastery, reviewItem } from './mastery.js'

// Progresso dos acordes, salvo só no aparelho:
// { items: { "quiz-raiz-tipo" | "change-par": item do modelo de domínio }, best: { par: recorde de trocas por minuto } }
// - "Que acorde é esse?": cada acorde (tônica + tipo) é um item.
// - Trocas de 1 minuto: cada par de acordes é um item. Conta como acerto chegar a PASS_PER_MINUTE trocas,
//   e a rapidez (ms por troca) entra na fluência.

const EMPTY = { items: {}, best: {} }
export const PASS_PER_MINUTE = 30

// Acordes abertos que todo violonista aprende primeiro: a base do nível do radar
export const CORE_CHORDS = [
  [0, 'maj'], [2, 'maj'], [4, 'maj'], [7, 'maj'], [9, 'maj'],
  [2, 'min'], [4, 'min'], [9, 'min'],
  [0, 'dom7'], [2, 'dom7'], [4, 'dom7'], [7, 'dom7'], [9, 'dom7'], [11, 'dom7'],
]
// Pares de troca do começo (também aparecem como sugestões na tela)
export const BEGINNER_PAIRS = [
  [[9, 'min'], [4, 'maj']],
  [[0, 'maj'], [7, 'maj']],
  [[2, 'maj'], [9, 'maj']],
  [[4, 'min'], [0, 'maj']],
  [[7, 'maj'], [2, 'maj']],
  [[9, 'min'], [2, 'min']],
]

export const quizKey = (root, type) => `quiz-${root}-${type}`
// O par vale nos dois sentidos: Am → E é o mesmo treino que E → Am
export const pairKey = (a, b) => [`${a[0]}${a[1]}`, `${b[0]}${b[1]}`].sort().join('-')

export function readChordsProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.chordsProgress))
    if (saved && typeof saved.items === 'object') return { ...EMPTY, ...saved, best: { ...saved.best } }
  } catch {
    // dado corrompido ou localStorage bloqueado: começa do zero
  }
  return EMPTY
}

export function saveChordsProgress(progress) {
  try {
    localStorage.setItem(STORAGE_KEYS.chordsProgress, JSON.stringify(progress))
  } catch {
    // sem problema: só não fica salvo
  }
}

// Uma resposta do "que acorde é esse?"
export function recordQuiz(progress, { root, type, correct, ms, now }) {
  const key = quizKey(root, type)
  const item = reviewItem(progress.items[key], { correct, ms, mode: 'chordName', now })
  return { ...progress, items: { ...progress.items, [key]: item } }
}

// Uma rodada de trocas: count trocas em seconds segundos. Devolve { progress, record } (record = bateu o recorde)
export function recordChanges(progress, { pair, count, seconds, now }) {
  const perMinute = Math.round((count * 60) / seconds)
  if (count < 2) return { progress, record: false } // nem começou: não conta
  const key = `change-${pair}`
  const item = reviewItem(progress.items[key], {
    correct: perMinute >= PASS_PER_MINUTE,
    ms: Math.round(60000 / Math.max(1, perMinute)),
    mode: 'chordChange',
    now,
  })
  const record = perMinute > (progress.best[pair] ?? 0)
  return {
    record,
    progress: {
      ...progress,
      items: { ...progress.items, [key]: item },
      best: record ? { ...progress.best, [pair]: perMinute } : progress.best,
    },
  }
}

// Nível no radar: metade reconhecer os acordes básicos, metade trocar entre eles.
// Calculado na hora: cai sozinho se a pessoa passar dias sem treinar
export function chordsLevel(progress = readChordsProgress(), now = Date.now()) {
  const quiz = averageMastery(progress.items, CORE_CHORDS.map(([r, t]) => quizKey(r, t)), now)
  const changes = averageMastery(progress.items, BEGINNER_PAIRS.map(([a, b]) => `change-${pairKey(a, b)}`), now)
  return (quiz + changes) / 2
}
