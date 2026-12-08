import { describe, expect, it } from 'vitest'
import { recordPass, scaleItemKey } from './scalesProgress.js'

const NOW = Date.UTC(2026, 0, 1)
const EMPTY = { items: {} }
const pass = (hits, total, msPerNote = 375) => ({ scale: 'minorPentatonic', shape: 1, hits, total, msPerNote, now: NOW })

describe('progresso das escalas', () => {
  it('uma volta boa registra o desenho', () => {
    const after = recordPass(EMPTY, pass(12, 12))
    expect(after.items[scaleItemKey('minorPentatonic', 1)]).toMatchObject({ reps: 1, lapses: 0 })
  })

  it('volta com erros conta como erro; quase nada ouvido não conta', () => {
    expect(recordPass(EMPTY, pass(8, 12)).items['minorPentatonic-1']).toMatchObject({ lapses: 1 })
    expect(recordPass(EMPTY, pass(3, 12))).toBe(EMPTY)
  })
})
