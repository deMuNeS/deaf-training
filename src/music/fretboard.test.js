import { describe, expect, it } from 'vitest'
import {
  cellsInRange,
  fretsOf,
  masteryLevel,
  MASTERED,
  midiAt,
  pickCell,
  recordAnswer,
  STANDARD_GUITAR,
} from './fretboard.js'

describe('braço', () => {
  it('sabe a nota de cada casa', () => {
    expect(midiAt(STANDARD_GUITAR, 0, 0)).toBe(40) // E2 solta
    expect(midiAt(STANDARD_GUITAR, 0, 5)).toBe(45) // A2 = Lá da 5ª casa, igual à corda Lá solta
    expect(midiAt(STANDARD_GUITAR, 4, 1)).toBe(60) // C4 na 1ª casa da corda Si
  })

  it('lista as casas do trecho escolhido', () => {
    expect(cellsInRange(STANDARD_GUITAR, 12)).toHaveLength(78) // 6 cordas × 13 casas
    expect(cellsInRange(STANDARD_GUITAR, 5)).toHaveLength(36)
    const naturals = cellsInRange(STANDARD_GUITAR, 12, true)
    expect(naturals.every((c) => [0, 2, 4, 5, 7, 9, 11].includes(c.midi % 12))).toBe(true)
    // 7 naturais por corda, mais a casa 12 que repete a corda solta (todas as soltas são naturais) = 8 × 6
    expect(naturals).toHaveLength(48)
  })

  it('acha as casas de uma nota numa corda', () => {
    expect(fretsOf(STANDARD_GUITAR, 3, 7, 12)).toEqual([0, 12]) // G na corda Sol
    expect(fretsOf(STANDARD_GUITAR, 0, 6, 12)).toEqual([2]) // F# na corda Mi grave
    expect(fretsOf(STANDARD_GUITAR, 0, 6, 1)).toEqual([])
  })

  it('guarda acertos e calcula o nível', () => {
    let progress = {}
    const cell = { string: 0, fret: 3 }
    for (let i = 0; i < 5; i++) progress = recordAnswer(progress, cell, true)
    expect(progress['0-3']).toBe(MASTERED)
    progress = recordAnswer(progress, cell, false)
    expect(progress['0-3']).toBe(0)
    expect(masteryLevel({})).toBe(0)
    const all = Object.fromEntries(cellsInRange(STANDARD_GUITAR, 12).map((c) => [`${c.string}-${c.fret}`, MASTERED]))
    expect(masteryLevel(all)).toBe(1)
  })

  it('sorteia mais as casas menos dominadas e não repete a última', () => {
    const cells = [
      { string: 0, fret: 0 },
      { string: 0, fret: 1 },
    ]
    expect(pickCell(cells, {}, cells[0], () => 0)).toEqual(cells[1])
    const progress = { '0-0': MASTERED } // peso 1 contra peso 4
    const counts = [0, 0]
    for (let i = 0; i < 100; i++) counts[pickCell(cells, progress, null, () => i / 100).fret]++
    expect(counts[1]).toBeGreaterThan(counts[0] * 3)
  })
})
