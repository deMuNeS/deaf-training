import { SKILLS, STORAGE_KEYS } from '../config.js'
import { fretboardLevel } from './fretboardProgress.js'
import { scalesLevel } from './scalesProgress.js'
import { earLevel } from './earProgress.js'
import { chordsLevel } from './chordsProgress.js'

// Nível de cada habilidade, de 0 (começando) a 1 (dominada), salvo só no aparelho (localStorage).
// Cada exercício grava o próprio nível com writeSkillLevel; o radar da página inicial lê com readSkillLevels.
// Algumas habilidades calculam o nível na hora (LIVE), porque a memória enfraquece com o tempo.

const LIVE = { fretboard: fretboardLevel, scales: scalesLevel, ear: earLevel, chords: chordsLevel }

const clamp01 = (value) => Math.min(1, Math.max(0, value))

export function readSkillLevels() {
  let saved = {}
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.skills)) ?? {}
  } catch {
    saved = {} // dado corrompido ou localStorage bloqueado: começa do zero
  }
  return Object.fromEntries(
    SKILLS.map((skill) => [skill.id, clamp01(LIVE[skill.id] ? LIVE[skill.id]() : Number(saved[skill.id]) || 0)]),
  )
}

export function writeSkillLevel(id, level) {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.skills)) ?? {}
    saved[id] = clamp01(level)
    localStorage.setItem(STORAGE_KEYS.skills, JSON.stringify(saved))
  } catch {
    // localStorage bloqueado: o treino funciona, só não fica salvo
  }
}
