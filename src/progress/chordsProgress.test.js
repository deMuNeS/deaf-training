import { describe, expect, it } from 'vitest'
import { pairKey, recordChanges } from './chordsProgress.js'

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

})
