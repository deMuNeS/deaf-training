import { describe, expect, it } from 'vitest'
import { STANDARD_GUITAR } from './fretboard.js'
import { noteToMidi } from './notes.js'
import {
  practiceOrder,
  SCALE_GROUPS,
  scaleCells,
  scaleDegrees,
  scalePitchClasses,
  scalePositions,
  SCALES,
  scaleSteps,
  spellScale,
} from './scales.js'

const ALL = Object.keys(SCALES)
const pcOfName = (name) => noteToMidi(`${name}4`) % 12

describe('escalas em qualquer tom', () => {
  it('a grafia bate com as notas, em todos os 12 tons e todas as escalas', () => {
    for (let root = 0; root < 12; root++) {
      for (const scale of ALL) {
        const names = spellScale(root, scale)
        expect(names.map(pcOfName), `${root} ${scale}`).toEqual(scalePitchClasses(root, scale))
        expect(names.every((n) => /^[A-G](b{0,2}|#{0,2})$/.test(n))).toBe(true)
        // Escalas de 7 notas usam cada letra uma vez só (por isso Fá maior tem Bb, e não A#)
        if (names.length === 7) expect(new Set(names.map((n) => n[0])).size).toBe(7)
      }
    }
  })

  it('escolhe a grafia mais simples', () => {
    expect(spellScale(5, 'major')).toEqual(['F', 'G', 'A', 'Bb', 'C', 'D', 'E'])
    expect(spellScale(1, 'major')[0]).toBe('Db') // Db maior (5 bemóis) e não C# maior (7 sustenidos)
    expect(spellScale(1, 'naturalMinor')[0]).toBe('C#') // C# menor (4 sustenidos) e não Db menor
    expect(spellScale(8, 'naturalMinor')).toEqual(['G#', 'A#', 'B', 'C#', 'D#', 'E', 'F#'])
    expect(spellScale(9, 'blues')).toEqual(['A', 'C', 'D', 'Eb', 'E', 'G'])
    expect(spellScale(3, 'blues')).toEqual(['Eb', 'Gb', 'Ab', 'A', 'Bb', 'Db']) // sem Bbb
    expect(spellScale(4, 'majorPentatonic')).toEqual(['E', 'F#', 'G#', 'B', 'C#'])
  })

  it('graus e intervalos', () => {
    expect(scaleDegrees('lydian')).toEqual(['1', '2', '3', '#4', '5', '6', '7'])
    expect(scaleDegrees('locrian')).toEqual(['1', 'b2', 'b3', '4', 'b5', 'b6', 'b7'])
    expect(scaleDegrees('minorPentatonic')).toEqual(['1', 'b3', '4', '5', 'b7'])
    expect(scaleSteps('major')).toEqual([2, 2, 1, 2, 2, 2, 1])
    expect(scaleSteps('minorPentatonic')).toEqual([3, 2, 2, 3, 2])
    for (const scale of ALL) expect(scaleSteps(scale).reduce((a, b) => a + b)).toBe(12)
  })

  it('toda escala aparece na lista uma vez', () => {
    expect(SCALE_GROUPS.flatMap((g) => g.scales).sort()).toEqual([...ALL].sort())
  })
})

describe('escalas no braço', () => {
  it('marca só as notas da escala', () => {
    const cells = scaleCells(STANDARD_GUITAR, 9, 'minorPentatonic', 12)
    expect(cells.find((c) => c.string === 0 && c.fret === 5)).toMatchObject({ step: 0 }) // Lá na 5ª casa da 6ª corda
    expect(cells.some((c) => c.string === 0 && c.fret === 6)).toBe(false) // Bb não está
  })

  it('Lá menor pentatônica, posição 1: o desenho clássico da 5ª casa', () => {
    const [first] = scalePositions(STANDARD_GUITAR, 9, 'minorPentatonic')
    const byString = (s) => first.filter((c) => c.string === s).map((c) => c.fret)
    expect([0, 1, 2, 3, 4, 5].map(byString)).toEqual([[5, 8], [5, 7], [5, 7], [5, 7], [5, 8], [5, 8]])
  })

  it('desenhos: o número certo de notas por corda, sem casas negativas e sem saltos grandes', () => {
    for (let root = 0; root < 12; root++) {
      for (const scale of ALL) {
        const positions = scalePositions(STANDARD_GUITAR, root, scale)
        expect(positions).toHaveLength(scale === 'blues' ? 5 : SCALES[scale].length)
        for (const cells of positions) {
          const frets = cells.map((c) => c.fret)
          expect(Math.min(...frets)).toBeGreaterThanOrEqual(0)
          expect(Math.max(...frets) - Math.min(...frets), `${root} ${scale}`).toBeLessThanOrEqual(6)
          const perString = SCALES[scale].length === 7 ? 3 : 2
          if (scale !== 'blues') for (let s = 0; s < 6; s++) expect(cells.filter((c) => c.string === s)).toHaveLength(perString)
          for (const c of cells) expect(SCALES[scale]).toContain(c.step)
        }
      }
    }
  })

  it('o blues ganha a b5 dentro do desenho', () => {
    const [first] = scalePositions(STANDARD_GUITAR, 9, 'blues')
    const blue = first.filter((c) => c.step === 6).map((c) => `${c.string}-${c.fret}`)
    expect(blue).toEqual(['1-6', '3-8']) // Eb na 5ª corda casa 6 e na 3ª corda casa 8
  })
})

describe('ordem dos exercícios', () => {
  it('sobe e desce, terças e grupos de 3', () => {
    expect(practiceOrder(4, 'updown')).toEqual([0, 1, 2, 3, 2, 1, 0])
    expect(practiceOrder(5, 'thirds')).toEqual([0, 2, 1, 3, 2, 4, 4, 2, 3, 1, 2, 0])
    expect(practiceOrder(4, 'groups3')).toEqual([0, 1, 2, 1, 2, 3, 3, 2, 1, 2, 1, 0])
  })
})
