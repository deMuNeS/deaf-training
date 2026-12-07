import { describe, expect, it } from 'vitest'
import { recordPass, scaleItemKey, scalesLevel } from './scalesProgress.js'

const NOW = Date.UTC(2026, 0, 1)
const EMPTY = { items: {} }
const pass = (hits, total, msPerNote = 375) => ({ scale: 'minorPentatonic', shape: 1, hits, total, msPerNote, now: NOW })

describe('progresso das escalas', () => {
  it('uma volta boa registra o desenho e sobe o nível', () => {
    const after = recordPass(EMPTY, pass(12, 12))
    expect(after.items[scaleItemKey('minorPentatonic', 1)]).toMatchObject({ reps: 1, lapses: 0 })
    expect(scalesLevel(after, NOW)).toBeGreaterThan(0)
    expect(scalesLevel(EMPTY, NOW)).toBe(0)
  })

  it('volta com erros conta como erro; quase nada ouvido não conta', () => {
    expect(recordPass(EMPTY, pass(8, 12)).items['minorPentatonic-1']).toMatchObject({ lapses: 1 })
    expect(recordPass(EMPTY, pass(3, 12))).toBe(EMPTY)
  })

  it('o nível é a média de todos os desenhos: um desenho só é pouco', () => {
    let progress = EMPTY
    for (let i = 0; i < 5; i++) progress = recordPass(progress, pass(12, 12, 250))
    const level = scalesLevel(progress, NOW)
    expect(level).toBeGreaterThan(0)
    expect(level).toBeLessThan(0.05)
  })
})
