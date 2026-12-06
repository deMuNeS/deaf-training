import { describe, expect, it } from 'vitest'
import { averageMastery, itemMastery, recallProbability, reviewItem, speedScore } from './mastery.js'

const HOUR = 3600 * 1000
const DAY = 24 * HOUR

// Responde várias vezes seguidas (a cada 10 s), sempre com o mesmo tempo de resposta
function drill(item, times, { ms = 1000, start = 0 } = {}) {
  let now = start
  for (let i = 0; i < times; i++) {
    item = reviewItem(item, { correct: true, ms, now })
    now += 10 * 1000
  }
  return item
}

describe('domínio (memória + fluência)', () => {
  it('mede a rapidez da resposta', () => {
    expect(speedScore(1000)).toBe(1)
    expect(speedScore(6000)).toBe(0)
    expect(speedScore(3750)).toBeCloseTo(0.5)
    expect(speedScore(3000, 'guitar')).toBe(1) // no violão o tempo esperado é maior
  })

  it('esquece com o tempo: metade da chance a cada meia-vida', () => {
    const item = reviewItem(null, { correct: true, ms: 1000, now: 0 })
    expect(recallProbability(item, 0)).toBe(1)
    expect(recallProbability(item, item.h * HOUR)).toBeCloseTo(0.5)
    expect(itemMastery(item, 3 * DAY)).toBeLessThan(itemMastery(item, 0) / 2)
  })

  it('um acerto só não é domínio, e acertar devagar vale menos', () => {
    expect(itemMastery(reviewItem(null, { correct: true, ms: 1000, now: 0 }), 0)).toBeLessThan(0.3)
    const fast = drill(null, 5, { ms: 1000 })
    const slow = drill(null, 5, { ms: 5500 })
    expect(itemMastery(fast, 60 * 1000)).toBeGreaterThan(itemMastery(slow, 60 * 1000) * 2)
  })

  it('treinar em dias diferentes fixa mais que repetir tudo num dia (espaçamento)', () => {
    const massed = drill(null, 9) // 9 vezes seguidas
    let spaced = drill(null, 3) // 3 vezes por dia, em 3 dias
    spaced = drill(spaced, 3, { start: DAY })
    spaced = drill(spaced, 3, { start: 2 * DAY })
    expect(spaced.h).toBeGreaterThan(massed.h * 2)
    // Uma semana depois, quem espaçou ainda domina bem mais
    const later = 9 * DAY
    expect(itemMastery(spaced, later)).toBeGreaterThan(itemMastery(massed, later) * 2)
  })

  it('errar derruba a memória', () => {
    const known = drill(null, 5)
    const lapsed = reviewItem(known, { correct: false, ms: 2000, now: 60 * 1000 })
    expect(lapsed.h).toBeCloseTo(known.h / 2)
    expect(lapsed.lapses).toBe(1)
    expect(itemMastery(reviewItem(null, { correct: false, ms: 900, now: 0 }), 0)).toBe(0)
  })

  it('ignora o tempo de quem saiu do treino', () => {
    const item = reviewItem(null, { correct: true, ms: 120 * 1000, now: 0 })
    expect(item.speeds).toEqual([])
    expect(itemMastery(item, 0)).toBe(0)
  })

  it('faz a média contando itens nunca treinados como zero', () => {
    const items = { a: drill(null, 5) }
    const now = 60 * 1000
    expect(averageMastery(items, ['a', 'b'], now)).toBeCloseTo(itemMastery(items.a, now) / 2)
    expect(averageMastery({}, [], now)).toBe(0)
  })
})
