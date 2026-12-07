import { describe, expect, it } from 'vitest'
import { chordsLevel, pairKey, recordChanges, recordQuiz } from './chordsProgress.js'

const EMPTY = { items: {}, best: {} }
const NOW = Date.UTC(2026, 0, 1)

describe('progresso dos acordes', () => {
  it('o par vale nos dois sentidos', () => {
    expect(pairKey([9, 'min'], [4, 'maj'])).toBe(pairKey([4, 'maj'], [9, 'min']))
  })

  it('recorde de trocas por minuto (30 s contam em dobro)', () => {
    const pair = pairKey([0, 'maj'], [7, 'maj'])
    const first = recordChanges(EMPTY, { pair, count: 20, seconds: 30, now: NOW })
    expect(first.record).toBe(true)
    expect(first.progress.best[pair]).toBe(40)
    const worse = recordChanges(first.progress, { pair, count: 30, seconds: 60, now: NOW + 1000 })
    expect(worse.record).toBe(false)
    expect(worse.progress.best[pair]).toBe(40)
  })

  it('rodada sem trocas não conta', () => {
    const r = recordChanges(EMPTY, { pair: 'x', count: 1, seconds: 60, now: NOW })
    expect(r.progress).toBe(EMPTY)
  })

  it('o nível sobe com o treino e cai com o tempo', () => {
    let p = EMPTY
    p = recordQuiz(p, { root: 0, type: 'maj', correct: true, ms: 2000, now: NOW })
    p = recordChanges(p, { pair: pairKey([9, 'min'], [4, 'maj']), count: 50, seconds: 60, now: NOW }).progress
    const level = chordsLevel(p, NOW)
    expect(level).toBeGreaterThan(0)
    expect(chordsLevel(p, NOW + 30 * 24 * 3600 * 1000)).toBeLessThan(level)
  })
})
