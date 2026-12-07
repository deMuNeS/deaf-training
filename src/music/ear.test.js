import { describe, expect, it } from 'vitest'
import {
  canUnlock,
  chordNotes,
  CHORD_ORDER,
  CHORDS,
  EAR_ORDER,
  EAR_RANGE,
  inPlay,
  INTERVAL_ORDER,
  INTERVAL_RANGE,
  intervalNotes,
  makeMelody,
  melodyNotes,
  INTERVALS,
  midisOf,
  nextItem,
  nextNote,
  notesInPlay,
  pickItem,
  pickQuestion,
} from './ear.js'

// Sequência fixa no lugar de Math.random, para o teste dar sempre o mesmo resultado
const fixed = (...values) => {
  let i = 0
  return () => values[i++ % values.length]
}

describe('treino de ouvido', () => {
  it('as 12 notas entram uma vez cada, começando por Dó, Sol e Mi', () => {
    expect([...EAR_ORDER].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])
    expect(notesInPlay(3)).toEqual([0, 4, 7])
    expect(nextNote(3)).toBe(9)
    expect(nextNote(12)).toBe(null)
  })

  it('nota nova só com 90% de acerto nas últimas 20', () => {
    const answers = (right, wrong) => [...Array(right).fill(true), ...Array(wrong).fill(false)]
    expect(canUnlock(answers(18, 0))).toBe(false) // poucas respostas ainda
    expect(canUnlock(answers(18, 2))).toBe(true)
    expect(canUnlock(answers(17, 3))).toBe(false)
    expect(canUnlock([false, false, ...answers(20, 0)])).toBe(true) // só as 20 últimas contam
  })

  it('cada nota aparece em 3 oitavas dentro da faixa', () => {
    expect(midisOf(0)).toEqual([48, 60]) // C3 e C4 (C5 = 72 passa do Si da 1ª corda)
    expect(midisOf(4)).toEqual([40, 52, 64])
    for (let pc = 0; pc < 12; pc++) {
      for (const m of midisOf(pc)) expect(m).toBeGreaterThanOrEqual(EAR_RANGE.low)
      expect(midisOf(pc).length).toBeGreaterThanOrEqual(2)
    }
  })

  it('sorteio: só notas em jogo, nunca a mesma nota duas vezes seguidas', () => {
    const pcs = [0, 4, 7]
    for (let i = 0; i < 50; i++) {
      const prev = pickQuestion({ pcs })
      const next = pickQuestion({ pcs, prev })
      expect(pcs).toContain(next % 12)
      expect(next % 12).not.toBe(prev % 12)
    }
  })

  it('sorteio: nota com peso maior sai mais', () => {
    // r = 0,5 do total 1 + 1 + 4 = 6 → cai na nota de peso 4 (a última)
    expect(pickQuestion({ pcs: [0, 4, 7], weights: { 7: 4 }, rand: fixed(0.5, 0) }) % 12).toBe(7)
    expect(pickQuestion({ pcs: [0, 4, 7], rand: fixed(0.1, 0) }) % 12).toBe(0)
  })
})

describe('itens genéricos (intervalos, acordes…)', () => {
  it('libera na ordem e sorteia sem repetir o anterior', () => {
    expect(inPlay(['a', 'b', 'c'], 2)).toEqual(['a', 'b'])
    expect(nextItem(['a', 'b'], 2)).toBe(null)
    for (let i = 0; i < 30; i++) expect(pickItem({ items: ['a', 'b'], prev: 'a' })).toBe('b')
  })
})

describe('intervalos e acordes', () => {
  it('cada intervalo entra uma vez, e as notas cabem nas gravações', () => {
    expect([...INTERVAL_ORDER].sort((a, b) => a - b)).toEqual(INTERVALS)
    for (const r of [0, 0.5, 0.999]) {
      const { notes } = intervalNotes(12, 'up', () => r)
      expect(notes[0]).toBeGreaterThanOrEqual(INTERVAL_RANGE.low)
      expect(notes[1]).toBeLessThanOrEqual(INTERVAL_RANGE.high)
    }
  })

  it('subindo, descendo e juntas', () => {
    expect(intervalNotes(7, 'up', Math.random, 48).notes).toEqual([48, 55])
    expect(intervalNotes(7, 'down', Math.random, 48).notes).toEqual([55, 48])
    expect(intervalNotes(7, 'together', Math.random, 48).notes).toEqual([[48, 55]])
  })

  it('acordes: Dó maior, Lá menor com sétima', () => {
    expect(chordNotes('maj', 48)).toEqual([48, 52, 55])
    expect(chordNotes('min7', 45)).toEqual([45, 48, 52, 55])
    expect([...CHORD_ORDER].sort()).toEqual(Object.keys(CHORDS).sort())
  })
})

describe('melodia para repetir', () => {
  it('começa no Dó, fica em Dó maior e nunca repete a nota seguida', () => {
    for (let i = 0; i < 100; i++) {
      const m = makeMelody(5)
      expect(m).toHaveLength(5)
      expect(m[0] % 12).toBe(0)
      for (let j = 0; j < m.length; j++) {
        expect([0, 2, 4, 5, 7, 9, 11]).toContain(m[j] % 12)
        expect(m[j]).toBeGreaterThanOrEqual(48)
        expect(m[j]).toBeLessThanOrEqual(67)
        if (j > 0) expect(m[j]).not.toBe(m[j - 1])
      }
    }
  })
})

describe('melodia: tom, escala, saltos e começo', () => {
  it('em Lá menor pentatônica só usa as notas da escala e começa no Lá', () => {
    for (let i = 0; i < 50; i++) {
      const m = makeMelody(6, { root: 9, scale: 'minorPentatonic', motion: 'leaps' })
      expect(m[0] % 12).toBe(9)
      for (const note of m) expect([9, 0, 2, 4, 7]).toContain(note % 12)
    }
  })

  it('com saltos anda até 4 notas da escala; com passos, até 2', () => {
    const notes = melodyNotes(0, 'major')
    for (let i = 0; i < 50; i++) {
      const m = makeMelody(8, { motion: 'steps' }).map((n) => notes.indexOf(n))
      for (let j = 1; j < m.length; j++) expect(Math.abs(m[j] - m[j - 1])).toBeLessThanOrEqual(2)
    }
    const seen = new Set()
    for (let i = 0; i < 200; i++) {
      const m = makeMelody(8, { motion: 'leaps' }).map((n) => notes.indexOf(n))
      for (let j = 1; j < m.length; j++) seen.add(Math.abs(m[j] - m[j - 1]))
    }
    expect(Math.max(...seen)).toBe(4)
  })

  it('começo em qualquer nota: nem sempre a tônica', () => {
    const firsts = new Set(Array.from({ length: 100 }, () => makeMelody(2, { start: 'any' })[0] % 12))
    expect(firsts.size).toBeGreaterThan(1)
  })
})
