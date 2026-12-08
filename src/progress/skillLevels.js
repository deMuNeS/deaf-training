import { SKILLS } from '../config.js'
import { readProficiency, skillRecord, skillScore } from './proficiency.js'

// Nível de cada habilidade no radar, de 0 a 1: o domínio medido de forma discreta no treino
// (src/progress/proficiency.js). Técnica soma os exercícios e as escalas tocadas junto, metade cada.

export function readSkillLevels() {
  const all = readProficiency()
  return Object.fromEntries(SKILLS.map((skill) => [skill.id, skillScore(skillRecord(all, skill.id), skill.id)]))
}
