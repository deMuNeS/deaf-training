import { SKILLS } from '../config.js'
import { midiAt, pcOf, STANDARD_GUITAR } from '../music/fretboard.js'
import { levelOf, streakOf, xpInDays } from './player.js'
import { DOMAINS, measuredCount, skillRecord, skillScore } from './proficiency.js'

// Números do painel de estatísticas (funções puras: recebem o perfil e as medições salvos)

const clamp01 = (x) => Math.min(1, Math.max(0, x))
const NO_STATS = { answers: 0, correct: 0, ms: 0 }

// Habilidades que já têm treino com medição (teoria ainda não)
export const MEASURED_SKILLS = SKILLS.map((skill) => skill.id).filter((id) => DOMAINS[id])

// Resumo do jogador: nível, XP, tempo, respostas, acertos, sequência de dias
export function overview(player, now) {
  const totals = Object.values(player.stats).reduce(
    (sum, s) => ({ answers: sum.answers + s.answers, correct: sum.correct + s.correct, ms: sum.ms + s.ms }),
    NO_STATS,
  )
  return {
    ...levelOf(player.xp),
    xp: player.xp,
    ...totals,
    accuracy: totals.answers ? totals.correct / totals.answers : null,
    streak: streakOf(player.days, now),
    daysPracticed: Object.keys(player.days).length,
    xpToday: xpInDays(player.days, now, 1),
    xpWeek: xpInDays(player.days, now, 7),
  }
}

// Uma habilidade: domínio medido, quantos itens já foram medidos e o que a pessoa respondeu
export function skillSummary(all, player, skill) {
  const record = skillRecord(all, skill)
  const stats = player.stats[skill] ?? NO_STATS
  return {
    id: skill,
    score: skillScore(record, skill),
    measured: measuredCount(record, skill),
    total: DOMAINS[skill].length,
    ...stats,
    accuracy: stats.answers ? stats.correct / stats.answers : null,
  }
}

// Domínio de cada uma das 12 notas no braço: a mesma conta do radar, só com as casas daquela nota
export function noteMastery(record) {
  const notes = Array.from({ length: 12 }, (_, pc) => ({ pc, sum: 0, measured: 0, total: 0 }))
  for (const key of DOMAINS.fretboard) {
    const [string, fret] = key.split('-').map(Number)
    const note = notes[pcOf(midiAt(STANDARD_GUITAR, string, fret))]
    note.total++
    const item = record.items[key]
    if (item) {
      note.measured++
      note.sum += item.c
    }
  }
  return notes.map(({ pc, sum, measured, total }) => ({ pc, score: clamp01(sum / total), measured, total }))
}

// O que mudou por último: para cada item, só a mudança mais nova (esqueceu ou aprendeu)
export function recentChanges(all, limit = 8) {
  const latest = new Map()
  for (const skill of MEASURED_SKILLS) {
    for (const change of skillRecord(all, skill).changes) {
      const id = `${skill}:${change.key}`
      if (!latest.has(id) || latest.get(id).at <= change.at) latest.set(id, { ...change, skill })
    }
  }
  const sorted = [...latest.values()].sort((a, b) => b.at - a.at)
  return {
    forgotten: sorted.filter((c) => c.change === 'forgotten').slice(0, limit),
    learned: sorted.filter((c) => c.change === 'learned').slice(0, limit),
  }
}

// Tempo em horas e minutos (arredondado para baixo)
export function splitDuration(ms) {
  const minutes = Math.floor(ms / 60000)
  return { h: Math.floor(minutes / 60), m: minutes % 60 }
}
