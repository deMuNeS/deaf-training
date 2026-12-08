import { STORAGE_KEYS } from '../config.js'
import { canUnlock, CHORD_ORDER, INTERVALS, START_COUNT } from '../music/ear.js'
import { averageMastery, itemMastery, reviewItem } from './mastery.js'

// Progresso do treino de ouvido, salvo só no aparelho:
// { items: { "trilha-item": item do modelo de domínio }, count: { trilha: itens liberados },
//   recent: { trilha: [acertos desde o último item novo] }, reps, practiceMs }
// Cada exercício tem a sua "trilha" (ex.: reference e pure no "que nota é essa?", com e sem referência):
// são habilidades diferentes, então o progresso é separado.

export const EAR_MODES = ['reference', 'pure']
const EMPTY = { items: {}, count: {}, recent: {}, reps: 0, practiceMs: 0 }
const PCS = Array.from({ length: 12 }, (_, pc) => pc)

// Partes do nível do radar: cada exercício vale o mesmo. tracks = trilhas do exercício, items = todos os itens
const LEVEL_PARTS = [
  { tracks: EAR_MODES, items: PCS }, // que nota é (com e sem referência)
  { tracks: ['find'], items: PCS }, // ache no violão
  { tracks: ['interval'], items: INTERVALS },
  { tracks: ['chord'], items: CHORD_ORDER },
  { tracks: ['melody'], items: [2, 3, 4, 5] }, // repita a melodia: frases de até 5 notas já enchem o nível
]

export function readEarProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.earProgress))
    if (saved && typeof saved.items === 'object') {
      return { ...EMPTY, ...saved, count: { ...saved.count }, recent: { ...saved.recent } }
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

// Quantos itens a trilha já liberou
export const countOf = (progress, track, start = START_COUNT) => progress.count[track] ?? start

// Registra uma resposta. tracked: a resposta conta para liberar itens novos
// (não conta quando a pessoa escolhe os itens à mão). total: quantos itens a trilha tem.
// speed: a régua de rapidez do modelo de domínio (SPEED em mastery.js)
// Devolve { progress, unlocked }: unlocked = true quando um item novo entrou agora
export function recordAnswer(
  progress,
  { track, item, correct, ms, now, tracked = true, idleMs, total = 12, start = START_COUNT, speed = 'ear' },
) {
  const key = `${track}-${item}`
  const items = { ...progress.items, [key]: reviewItem(progress.items[key], { correct, ms, mode: speed, now }) }
  let count = countOf(progress, track, start)
  let recent = progress.recent[track] ?? []
  let unlocked = false
  if (tracked) {
    recent = [...recent, correct].slice(-40)
    if (count < total && canUnlock(recent)) {
      count++
      recent = [] // a contagem recomeça com o item novo
      unlocked = true
    }
  }
  return {
    unlocked,
    progress: {
      ...progress,
      items,
      count: { ...progress.count, [track]: count },
      recent: { ...progress.recent, [track]: recent },
      reps: progress.reps + 1,
      practiceMs: progress.practiceMs + Math.min(ms, idleMs ?? ms),
    },
  }
}

// Domínio de um item agora (0 a 1), para o XP: item fraco rende mais
export const earItemMastery = (progress, track, item, now = Date.now()) => itemMastery(progress.items[`${track}-${item}`], now)

// Peso de cada item no sorteio: os mais fracos saem mais
export function itemWeights(progress, track, items, now = Date.now()) {
  return Object.fromEntries(items.map((item) => [item, 1.5 - itemMastery(progress.items[`${track}-${item}`], now)]))
}

// Nível no radar: domínio médio de cada exercício (todos os itens de todas as trilhas dele),
// e a média dos exercícios. Calculado na hora: cai sozinho se a pessoa passar dias sem treinar
export function earLevel(progress = readEarProgress(), now = Date.now()) {
  const levels = LEVEL_PARTS.map(({ tracks, items }) =>
    averageMastery(
      progress.items,
      tracks.flatMap((track) => items.map((item) => `${track}-${item}`)),
      now,
    ),
  )
  return levels.reduce((sum, level) => sum + level, 0) / levels.length
}
