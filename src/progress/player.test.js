import { describe, expect, it } from 'vitest'
import { addPractice, addXp, answerXp, dayKey, levelOf, streakOf, xpInDays, xpToNext } from './player.js'

const DAY = 86400000
const NOW = new Date(2026, 11, 7, 15).getTime()
const empty = () => ({ v: 2, xp: 0, days: {}, stats: {}, achievements: {}, titles: [] })

describe('XP e nível', () => {
  it('cada nível pede um pouco mais de XP', () => {
    expect(xpToNext(1)).toBe(100)
    expect(xpToNext(2)).toBeGreaterThan(xpToNext(1))
    expect(xpToNext(10)).toBeGreaterThan(xpToNext(9))
  })

  it('calcula o nível e o quanto falta', () => {
    expect(levelOf(0)).toEqual({ level: 1, into: 0, need: 100 })
    expect(levelOf(99).level).toBe(1)
    expect(levelOf(100)).toEqual({ level: 2, into: 0, need: xpToNext(2) })
    expect(levelOf(100 + xpToNext(2) + 5)).toEqual({ level: 3, into: 5, need: xpToNext(3) })
  })

  it('item fraco vale mais XP que item dominado', () => {
    expect(answerXp(0)).toBe(10)
    expect(answerXp(1)).toBe(2)
    expect(answerXp(0.5)).toBe(6)
  })

  it('soma o XP do dia e nunca desce', () => {
    let player = empty()
    player = addXp(player, 10, NOW)
    player = addXp(player, 5, NOW)
    player = addXp(player, -50, NOW)
    expect(player.xp).toBe(15)
    expect(player.days[dayKey(NOW)]).toBe(15)
    expect(dayKey(NOW)).toBe('2026-12-07')
  })
})

describe('estatísticas', () => {
  it('conta respostas, acertos e tempo de cada habilidade', () => {
    let player = addPractice(empty(), 'fretboard', { correct: true, ms: 1500 })
    player = addPractice(player, 'fretboard', { correct: false, ms: 2500 })
    expect(player.stats.fretboard).toEqual({ answers: 2, correct: 1, ms: 4000 })
  })

  it('sequência de dias: conta até hoje, ou até ontem se hoje ainda não treinou', () => {
    const days = { [dayKey(NOW)]: 10, [dayKey(NOW - DAY)]: 5, [dayKey(NOW - 2 * DAY)]: 5, [dayKey(NOW - 4 * DAY)]: 5 }
    expect(streakOf(days, NOW)).toBe(3)
    expect(streakOf(days, NOW + DAY)).toBe(3) // amanhã cedo a sequência ainda vale
    expect(streakOf(days, NOW + 2 * DAY)).toBe(0)
    expect(xpInDays(days, NOW, 7)).toBe(25)
  })
})
