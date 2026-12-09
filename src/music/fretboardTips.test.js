import { describe, expect, it } from 'vitest'
import { STANDARD_GUITAR as G } from './fretboard.js'
import { noteMap, octaveUp, tipCells, TIPS, unisonFret } from './fretboardTips.js'

describe('mapa e atalhos do braço', () => {
  it('mapa: só as notas e cordas pedidas', () => {
    const cells = noteMap(G, 12, [0], [0, 1]) // Dó na 6ª e 5ª cordas
    expect(cells.map((c) => `${c.string}-${c.fret}`)).toEqual(['0-8', '1-3'])
    expect(noteMap(G, 12, [4], [0]).map((c) => c.fret)).toEqual([0, 12])
  })

  it('oitava: 2 cordas e 2 casas nas cordas graves, 3 casas quando passa pela corda Si', () => {
    expect(octaveUp(G, 0, 3)).toEqual({ string: 2, fret: 5 }) // Sol na 6ª → Sol na 4ª
    expect(octaveUp(G, 1, 3)).toEqual({ string: 3, fret: 5 }) // Dó na 5ª → Dó na 3ª
    expect(octaveUp(G, 2, 2)).toEqual({ string: 4, fret: 5 }) // Mi na 4ª → Mi na 2ª
    expect(octaveUp(G, 3, 2)).toEqual({ string: 5, fret: 5 }) // Lá na 3ª → Lá na 1ª
    expect(octaveUp(G, 4, 2)).toBeNull()
  })

  it('casa 5 = corda solta seguinte, casa 4 na corda Sol', () => {
    expect([0, 1, 2, 3, 4].map((s) => unisonFret(G, s))).toEqual([5, 5, 5, 4, 5])
    expect(unisonFret(G, 5)).toBeNull()
  })

  it('cada dica tem um desenho com a mesma nota onde promete', () => {
    for (const tip of TIPS) expect(tipCells(G, tip).length).toBeGreaterThan(0)
    const octave = tipCells(G, 'octave')
    for (let i = 0; i < octave.length; i += 2) expect(octave[i].pc).toBe(octave[i + 1].pc)
    const twelve = tipCells(G, 'twelve')
    for (let i = 0; i < twelve.length; i += 2) expect(twelve[i].pc).toBe(twelve[i + 1].pc)
  })
})
