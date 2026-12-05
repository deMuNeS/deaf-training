import { SKILLS, STORAGE_KEYS } from '../config.js'

// Nível de cada habilidade, de 0 (começando) a 1 (dominada), salvo só no aparelho (localStorage).
// Por enquanto nada escreve aqui: os exercícios vão preencher conforme forem construídos.

const clamp01 = (value) => Math.min(1, Math.max(0, value))

export function readSkillLevels() {
  let saved = {}
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.skills)) ?? {}
  } catch {
    saved = {} // dado corrompido ou localStorage bloqueado: começa do zero
  }
  return Object.fromEntries(SKILLS.map((skill) => [skill.id, clamp01(Number(saved[skill.id]) || 0)]))
}
