import { STORAGE_KEYS } from '../config.js'
import { canUnlock, START_COUNT } from '../music/ear.js'
import { averageMastery, itemMastery, reviewItem } from './mastery.js'

// Progresso do treino de ouvido, salvo só no aparelho:
// { items: { "modo-nota": item do modelo de domínio }, count: { modo: notas liberadas },
//   recent: { modo: [acertos desde a última nota nova] }, reps, practiceMs }
// Os dois modos (com e sem referência) têm progresso separado: são habilidades diferentes.

export const EAR_MODES = ['reference', 'pure']
const EMPTY = {
  items: {},
  count: { reference: START_COUNT, pure: START_COUNT },
  recent: { reference: [], pure: [] },
  reps: 0,
  practiceMs: 0,
}
const ALL_KEYS = EAR_MODES.flatMap((mode) => Array.from({ length: 12 }, (_, pc) => `${mode}-${pc}`))

export function readEarProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.earProgress))
    if (saved && typeof saved.items === 'object') {
      return {
        ...EMPTY,
        ...saved,
        count: { ...EMPTY.count, ...saved.count },
        recent: { ...EMPTY.recent, ...saved.recent },
      }
    }
  } catch {
    // dado corrompido ou localStorage bloqueado: começa do zero
  }
  return EMPTY
}

export function saveEarProgress(progress) {
  try {
    localStorage.setItem(STORAGE_KEYS.earProgress, JSON.stringify(progress))
  } catch {
    // sem problema: só não fica salvo
  }
}

// Registra uma resposta. tracked: a resposta conta para liberar notas novas (não conta com "todas as notas")
// Devolve { progress, unlocked }: unlocked = true quando uma nota nova entrou agora
export function recordAnswer(progress, { mode, pc, correct, ms, now, tracked = true, idleMs }) {
  const key = `${mode}-${pc}`
  const items = { ...progress.items, [key]: reviewItem(progress.items[key], { correct, ms, mode: 'ear', now }) }
  let count = progress.count[mode]
  let recent = progress.recent[mode]
  let unlocked = false
  if (tracked) {
    recent = [...recent, correct].slice(-40)
    if (count < 12 && canUnlock(recent)) {
      count++
      recent = [] // a contagem recomeça com a nota nova
      unlocked = true
    }
  }
  return {
    unlocked,
    progress: {
      ...progress,
      items,
      count: { ...progress.count, [mode]: count },
      recent: { ...progress.recent, [mode]: recent },
      reps: progress.reps + 1,
      practiceMs: progress.practiceMs + Math.min(ms, idleMs ?? ms),
    },
  }
}

// Peso de cada nota no sorteio: as mais fracas saem mais vezes
export function noteWeights(progress, mode, pcs, now = Date.now()) {
  return Object.fromEntries(pcs.map((pc) => [pc, 1.5 - itemMastery(progress.items[`${mode}-${pc}`], now)]))
}

// Nível no radar: domínio médio das 12 notas nos dois modos (cada modo vale metade do nível),
// calculado na hora: cai sozinho se a pessoa passar dias sem treinar
export function earLevel(progress = readEarProgress(), now = Date.now()) {
  return averageMastery(progress.items, ALL_KEYS, now)
}
