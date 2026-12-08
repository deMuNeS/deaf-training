import { describe, expect, it } from 'vitest'
import { dayKey } from './player.js'
import { noteMastery, overview, recentChanges, skillSummary, splitDuration } from './stats.js'

const NOW = new Date(2026, 11, 7, 15).getTime()
const DAY = 86400000
const player = {
  xp: 150,
  days: { [dayKey(NOW)]: 30, [dayKey(NOW - DAY)]: 20, [dayKey(NOW - 10 * DAY)]: 100 },
  stats: { fretboard: { answers: 8, correct: 6, ms: 60000 }, ear: { answers: 2, correct: 1, ms: 30000 } },
}

describe('estatísticas do painel', () => {
  it('soma tudo o que a pessoa respondeu', () => {
    const o = overview(player, NOW)
    expect(o).toMatchObject({ level: 2, xp: 150, answers: 10, correct: 7, ms: 90000, streak: 2, daysPracticed: 3, xpToday: 30, xpWeek: 50 })
    expect(o.accuracy).toBeCloseTo(0.7)
    expect(overview({ xp: 0, days: {}, stats: {} }, NOW).accuracy).toBe(null)
  })

  it('resume uma habilidade com o domínio medido', () => {
    const all = { fretboard: { items: { '0-0': { c: 1, at: 0 }, '0-1': { c: 1, at: 0 } }, seen: {}, changes: [], days: {} } }
    const s = skillSummary(all, player, 'fretboard')
    expect(s).toMatchObject({ measured: 2, total: 78, answers: 8, correct: 6 })
    expect(s.score).toBeCloseTo(2 / 78)
    expect(skillSummary({}, player, 'chords')).toMatchObject({ score: 0, measured: 0, answers: 0, accuracy: null })
  })

  it('domínio de cada nota: só as casas daquela nota', () => {
    // Mi aparece 7 vezes da casa 0 à 12 nas 6 cordas; as duas cordas soltas de Mi certas = 2/7
    const record = { items: { '0-0': { c: 1, at: 0 }, '5-0': { c: 1, at: 0 }, '0-1': { c: -0.1, at: 0 } }, changes: [] }
    const notes = noteMastery(record)
    expect(notes).toHaveLength(12)
    expect(notes[4]).toMatchObject({ measured: 2 })
    expect(notes[4].score).toBeCloseTo(2 / notes[4].total)
    expect(notes[5].score).toBe(0) // errou e não fica negativo
    expect(notes.reduce((sum, n) => sum + n.total, 0)).toBe(78)
  })

  it('mostra só a mudança mais nova de cada item', () => {
    const all = {
      fretboard: {
        items: {},
        changes: [
          { key: '0-3', change: 'learned', at: 1 },
          { key: '0-3', change: 'forgotten', at: 5 },
          { key: '1-2', change: 'learned', at: 3 },
        ],
      },
      ear: { items: {}, changes: [{ key: 'note-0', change: 'learned', at: 4 }] },
    }
    const { forgotten, learned } = recentChanges(all)
    expect(forgotten.map((c) => c.key)).toEqual(['0-3'])
    expect(learned.map((c) => [c.skill, c.key])).toEqual([
      ['ear', 'note-0'],
      ['fretboard', '1-2'],
    ])
  })

  it('tempo em horas e minutos', () => {
    expect(splitDuration(0)).toEqual({ h: 0, m: 0 })
    expect(splitDuration(59 * 60000 + 59000)).toEqual({ h: 0, m: 59 })
    expect(splitDuration(125 * 60000)).toEqual({ h: 2, m: 5 })
  })
})
