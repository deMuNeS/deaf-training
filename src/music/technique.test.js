import { describe, expect, it } from 'vitest'
import { midiAt, STANDARD_GUITAR } from './fretboard.js'
import {
  betterRecord,
  dailyRoutine,
  EXERCISE_DOMAIN,
  EXERCISES,
  exerciseCells,
  exerciseKey,
  FINGER_ORDERS,
  LEGATO_PAIRS,
  nextTempo,
  routineBpm,
  START_FRETS,
} from './technique.js'

describe('exercícios de técnica', () => {
  it('cromático 1234: sobe da 6ª à 1ª corda com um dedo por casa e volta com 4321', () => {
    const cells = exerciseCells('chromatic', { start: 5, order: '1234' })
    expect(cells).toHaveLength(48)
    expect(cells.slice(0, 4).map((c) => [c.string, c.fret, c.finger])).toEqual([
      [0, 5, 1],
      [0, 6, 2],
      [0, 7, 3],
      [0, 8, 4],
    ])
    expect(cells.slice(24, 28).map((c) => [c.string, c.fret, c.finger])).toEqual([
      [5, 8, 4],
      [5, 7, 3],
      [5, 6, 2],
      [5, 5, 1],
    ])
    expect(cells[0].midi).toBe(midiAt(STANDARD_GUITAR, 0, 5)) // Lá
  })

  it('a ordem dos dedos muda as casas e o dedo vai sempre na sua casa', () => {
    const cells = exerciseCells('chromatic', { start: 3, order: '1324' })
    expect(cells.slice(0, 4).map((c) => c.fret)).toEqual([3, 5, 4, 6])
    for (const id of EXERCISES) {
      for (const start of START_FRETS) {
        for (const c of exerciseCells(id, { start, order: '1432', pair: '24' })) expect(c.fret - start + 1).toBe(c.finger)
      }
    }
  })

  it('todo exercício tem um número de notas múltiplo de 4 e não passa da casa 15', () => {
    for (const id of EXERCISES) {
      const cells = exerciseCells(id, { start: 12 })
      expect(cells.length % 4).toBe(0)
      expect(Math.max(...cells.map((c) => c.fret))).toBeLessThanOrEqual(15)
    }
  })

  it('aranha troca de corda a cada nota; pular cordas salta uma corda', () => {
    const spider = exerciseCells('spider', { start: 1 })
    // dentro de cada grupo de 4 notas a corda troca a cada nota; o grupo seguinte sobe um par de cordas
    for (let i = 1; i < 40; i++) if (i % 4) expect(spider[i].string).not.toBe(spider[i - 1].string)
    const skip = exerciseCells('skip', { start: 1 })
    expect([0, 4, 8, 12].map((i) => skip[i].string)).toEqual([0, 2, 1, 3])
  })

  it('ligados: só a primeira nota de cada corda é palhetada', () => {
    const cells = exerciseCells('legato', { start: 5, pair: '13' })
    expect(cells.slice(0, 4).map((c) => [c.fret, c.legato])).toEqual([
      [5, false],
      [7, true],
      [5, true],
      [7, true],
    ])
    expect(cells.filter((c) => !c.legato)).toHaveLength(6)
  })

  it('itens da medição: 6 ordens, aranha, pular cordas, 6 pares de ligados e palhetada', () => {
    expect(EXERCISE_DOMAIN).toHaveLength(FINGER_ORDERS.length + LEGATO_PAIRS.length + 3)
    expect(new Set(EXERCISE_DOMAIN).size).toBe(EXERCISE_DOMAIN.length)
    expect(exerciseKey('chromatic', { order: '1342' })).toBe('ex-chromatic-1342')
    expect(exerciseKey('spider', { order: '1342' })).toBe('ex-spider')
  })
})

describe('escada de velocidade e recordes', () => {
  const rules = { step: 4, cleanPasses: 3, min: 30, max: 220 }

  it('sobe depois de 3 voltas limpas seguidas', () => {
    let s = { bpm: 60, clean: 0, misses: 0 }
    s = nextTempo(s, true, rules)
    s = nextTempo(s, true, rules)
    expect(s.change).toBe(null)
    s = nextTempo(s, true, rules)
    expect(s).toEqual({ bpm: 64, clean: 0, misses: 0, change: 'up' })
  })

  it('uma volta ruim zera a contagem; duas seguidas descem o andamento', () => {
    let s = { bpm: 60, clean: 2, misses: 0 }
    s = nextTempo(s, false, rules)
    expect(s).toMatchObject({ bpm: 60, clean: 0, misses: 1, change: null })
    s = nextTempo(s, false, rules)
    expect(s).toEqual({ bpm: 56, clean: 0, misses: 0, change: 'down' })
    expect(nextTempo({ bpm: 32, clean: 0, misses: 1 }, false, rules).bpm).toBe(32) // não passa do mínimo
  })

  it('o recorde é o mais rápido em notas por minuto', () => {
    expect(betterRecord(null, { bpm: 60, perBeat: 2 })).toEqual({ bpm: 60, perBeat: 2 })
    expect(betterRecord({ bpm: 60, perBeat: 2 }, { bpm: 100, perBeat: 1 })).toEqual({ bpm: 60, perBeat: 2 })
    expect(betterRecord({ bpm: 60, perBeat: 2 }, { bpm: 70, perBeat: 2 })).toEqual({ bpm: 70, perBeat: 2 })
  })

  it('rotina: 6 passos que variam por dia, a 80% do recorde', () => {
    expect(dailyRoutine(0)).toHaveLength(6)
    expect(dailyRoutine(1)[1].order).not.toBe(dailyRoutine(2)[1].order)
    expect(dailyRoutine(1)[1].order).not.toBe('1234')
    expect(routineBpm({ bpm: 100, perBeat: 2 }, 2, { fallback: 60, min: 30 })).toBe(80)
    expect(routineBpm({ bpm: 100, perBeat: 2 }, 4, { fallback: 60, min: 30 })).toBe(40)
    expect(routineBpm(null, 2, { fallback: 60, min: 30 })).toBe(60)
  })
})
