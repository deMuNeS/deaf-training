import { STORAGE_KEYS } from '../config.js'
import { cellKey, cellsInRange, FULL_NECK, STANDARD_GUITAR } from '../music/fretboard.js'
import { averageMastery } from './mastery.js'

// Progresso do treino de notas no braço, salvo só no aparelho:
// { items: { "corda-casa": item do modelo de domínio }, reps: respostas, practiceMs: tempo de treino }

const EMPTY = { items: {}, reps: 0, practiceMs: 0 }
const ALL_KEYS = cellsInRange(STANDARD_GUITAR, FULL_NECK).map(cellKey) // 6 cordas × casas 0 a 12

export function readFretboardProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.fretboardProgress))
    if (saved && typeof saved.items === 'object') return { ...EMPTY, ...saved }
  } catch {
    // dado corrompido ou localStorage bloqueado: começa do zero
  }
  return EMPTY
}

export function saveFretboardProgress(progress) {
  try {
    localStorage.setItem(STORAGE_KEYS.fretboardProgress, JSON.stringify(progress))
  } catch {
    // sem problema: só não fica salvo
  }
}

// Nível da habilidade no radar: domínio médio das 78 casas (0 a 12), calculado na hora,
// então cai sozinho se a pessoa passar dias sem treinar
export function fretboardLevel(progress = readFretboardProgress(), now = Date.now()) {
  return averageMastery(progress.items, ALL_KEYS, now)
}
