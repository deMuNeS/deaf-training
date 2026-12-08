import { STORAGE_KEYS } from '../config.js'

// Progresso do treino de notas no braço, salvo só no aparelho (escolhe as casas mais fracas para perguntar;
// o radar mostra o teste de nível, em proficiency.js):
// { items: { "corda-casa": item do modelo de domínio }, reps: respostas, practiceMs: tempo de treino }

const EMPTY = { items: {}, reps: 0, practiceMs: 0 }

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
