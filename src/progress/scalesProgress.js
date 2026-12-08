import { STORAGE_KEYS } from '../config.js'
import { reviewItem } from './mastery.js'

// Progresso das escalas, salvo só no aparelho: { items: { "escala-desenho": item do modelo de domínio } }.
// Um item é um desenho de uma escala (ex.: "minorPentatonic-1"). Vale em qualquer tom, porque no violão
// o desenho só muda de casa. Só conta o Tocar junto conferido pelo microfone: cada volta completa
// no desenho vira uma resposta do modelo (src/progress/mastery.js).

const EMPTY = { items: {} }
export const PASS_ACCURACY = 0.9 // acertou 90% das notas da volta: conta como acerto
export const IGNORE_BELOW = 0.5 // menos da metade: a pessoa provavelmente não estava tocando; não conta

export const scaleItemKey = (scale, shape) => `${scale}-${shape}`
// O mesmo desenho na medição de Técnica (src/progress/proficiency.js), ao lado dos exercícios
export const scaleProbeKey = (scale, shape) => `scale-${scaleItemKey(scale, shape)}`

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
