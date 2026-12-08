import { SKILLS } from '../config.js'
import { readProficiency, skillRecord } from './proficiency.js'

// Nível de cada habilidade no radar, de 0 a 1: a nota do último teste de nível (src/progress/proficiency.js).
// Treinar não mexe no radar: o treino dá XP e libera o próximo teste; o teste mede de verdade.

export function readSkillLevels() {
  const all = readProficiency()
  return Object.fromEntries(SKILLS.map((skill) => [skill.id, skillRecord(all, skill.id).score]))
}
