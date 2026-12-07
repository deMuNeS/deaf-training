import { STORAGE_KEYS } from '../config.js'
import { STANDARD_GUITAR } from '../music/fretboard.js'
import { scalePositions, SCALES } from '../music/scales.js'
import { averageMastery, reviewItem } from './mastery.js'

// Progresso das escalas, salvo só no aparelho: { items: { "escala-desenho": item do modelo de domínio } }.
// Um item é um desenho de uma escala (ex.: "minorPentatonic-1"). Vale em qualquer tom, porque no violão
// o desenho só muda de casa. Só conta o Tocar junto conferido pelo microfone: cada volta completa
// no desenho vira uma resposta do modelo (src/progress/mastery.js).

const EMPTY = { items: {} }
export const PASS_ACCURACY = 0.9 // acertou 90% das notas da volta: conta como acerto
export const IGNORE_BELOW = 0.5 // menos da metade: a pessoa provavelmente não estava tocando; não conta

export const scaleItemKey = (scale, shape) => `${scale}-${shape}`

// Todos os desenhos de todas as escalas (5 nas pentatônicas e no blues, 7 nas de 7 notas)
const ALL_KEYS = Object.keys(SCALES).flatMap((scale) =>
  scalePositions(STANDARD_GUITAR, 0, scale).map((_, i) => scaleItemKey(scale, i + 1)),
)

export function readScalesProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.scalesProgress))
    if (saved && typeof saved.items === 'object') return { ...EMPTY, ...saved }
  } catch {
    // dado corrompido ou localStorage bloqueado: começa do zero
  }
  return EMPTY
}

export function saveScalesProgress(progress) {
  try {
    localStorage.setItem(STORAGE_KEYS.scalesProgress, JSON.stringify(progress))
  } catch {
    // sem problema: só não fica salvo
  }
}

// Registra uma volta completa no desenho. msPerNote: tempo de uma nota para a outra (mede a rapidez).
export function recordPass(progress, { scale, shape, hits, total, msPerNote, now }) {
  const accuracy = total ? hits / total : 0
  if (accuracy < IGNORE_BELOW) return progress
  const key = scaleItemKey(scale, shape)
  const item = reviewItem(progress.items[key], { correct: accuracy >= PASS_ACCURACY, ms: msPerNote, mode: 'scale', now })
  return { ...progress, items: { ...progress.items, [key]: item } }
}

// Nível da habilidade no radar: domínio médio de todos os desenhos, calculado na hora
// (cai sozinho se a pessoa passar dias sem treinar, como no braço)
export function scalesLevel(progress = readScalesProgress(), now = Date.now()) {
  return averageMastery(progress.items, ALL_KEYS, now)
}
