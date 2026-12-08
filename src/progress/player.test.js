import { describe, expect, it } from 'vitest'
import { addXp, answerXp, dayKey, levelOf, testXp, xpToNext } from './player.js'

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

  it('o teste dá mais XP com nota maior e com recorde', () => {
    expect(testXp(0.5, 0.5)).toBe(200)
    expect(testXp(0.6, 0.5)).toBeGreaterThan(testXp(0.6, 0.6))
  })

  it('soma o XP do dia e nunca desce', () => {
    const now = new Date(2026, 11, 7, 15).getTime()
    let player = { v: 1, xp: 0, days: {} }
    player = addXp(player, 10, now)
    player = addXp(player, 5, now)
    player = addXp(player, -50, now)
    expect(player.xp).toBe(15)
    expect(player.days[dayKey(now)]).toBe(15)
    expect(dayKey(now)).toBe('2026-12-07')
  })
})
