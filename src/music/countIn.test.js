import { describe, expect, it } from 'vitest'
import { countInBeats, countInSeconds } from './countIn.js'

const seconds = (bpm) => (countInBeats(bpm) * 60) / bpm

describe('contagem antes de tocar junto', () => {
  it('dura de 3 a 5 segundos em qualquer andamento', () => {
    for (let bpm = 30; bpm <= 300; bpm++) {
      expect(seconds(bpm)).toBeGreaterThanOrEqual(3 - 1e-9)
      expect(seconds(bpm)).toBeLessThanOrEqual(5 + 1e-9)
    }
  })

  it('fecha compassos inteiros quando cabe', () => {
    expect(countInBeats(60)).toBe(4) // 4 s
    expect(countInBeats(120)).toBe(8) // 4 s
    expect(countInBeats(200)).toBe(12) // 3,6 s
    expect(countInBeats(40)).toBe(2) // 4 cliques dariam 6 s: só 2 (3 s)
  })

  it('mostra os segundos que faltam', () => {
    expect([4, 3, 2, 1].map((n) => countInSeconds(n, 60))).toEqual([4, 3, 2, 1])
    expect([8, 7, 6, 5, 4, 3, 2, 1].map((n) => countInSeconds(n, 120))).toEqual([4, 4, 3, 3, 2, 2, 1, 1])
  })
})
