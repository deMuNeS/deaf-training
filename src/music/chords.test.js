import { describe, expect, it } from 'vitest'
import {
  CHORD_GROUPS,
  CHORD_TYPES,
  chordVoicings,
  diatonicChords,
  isValidVoicing,
  pickVoicing,
  progressionChords,
  PROGRESSIONS,
  spellChord,
  voicingMidis,
  voicingPosition,
} from './chords.js'

const ROOTS = Array.from({ length: 12 }, (_, pc) => pc)
const TYPES = Object.keys(CHORD_TYPES)
const name = (pcs) => pcs.map((pc) => ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'][pc])

describe('tipos de acorde', () => {
  it('todo tipo está em um grupo, uma vez só', () => {
    const grouped = CHORD_GROUPS.flatMap((g) => g.types)
    expect(grouped.sort()).toEqual([...TYPES].sort())
  })

  it('cada grau combina com o seu intervalo', () => {
    for (const { steps, degrees } of Object.values(CHORD_TYPES)) expect(steps.length).toBe(degrees.length)
  })
})

describe('spellChord', () => {
  it('usa a letra certa de cada grau', () => {
    expect(spellChord('C', 'maj')).toEqual(['C', 'E', 'G'])
    expect(spellChord('F', 'min')).toEqual(['F', 'Ab', 'C'])
    expect(spellChord('B', 'dim')).toEqual(['B', 'D', 'F'])
    expect(spellChord('E', 'aug')).toEqual(['E', 'G#', 'B#'])
    expect(spellChord('C', 'dim7')).toEqual(['C', 'Eb', 'Gb', 'Bbb'])
    expect(spellChord('D', 'dom9')).toEqual(['D', 'F#', 'A', 'C', 'E'])
    expect(spellChord('Bb', 'maj7')).toEqual(['Bb', 'D', 'F', 'A'])
  })
})

describe('desenhos no braço', () => {
  it('todo acorde de todo tom tem pelo menos 2 desenhos, todos certos', () => {
    for (const root of ROOTS) {
      for (const type of TYPES) {
        const voicings = chordVoicings(root, type)
        expect(voicings.length, `${name([root])} ${type}`).toBeGreaterThanOrEqual(2)
        for (const v of voicings) expect(isValidVoicing(v, root, type), `${name([root])} ${type} ${v.frets}`).toBe(true)
      }
    }
  })

  it('cada corda tem um dedo, e as casas cabem na mão (até 4 casas de abertura)', () => {
    for (const root of ROOTS) {
      for (const type of TYPES) {
        for (const v of chordVoicings(root, type)) {
          const pressed = v.frets.filter((f) => f !== null && f > 0)
          if (pressed.length) expect(Math.max(...pressed) - Math.min(...pressed)).toBeLessThanOrEqual(4)
          v.frets.forEach((f, i) => {
            if (f === null) expect(v.fingers[i]).toBeNull()
            else if (f === 0) expect(v.fingers[i]).toBe(0)
            else expect(v.fingers[i]).toBeGreaterThanOrEqual(1)
          })
        }
      }
    }
  })

  it('a pestana cobre as cordas dela na casa dela', () => {
    for (const root of ROOTS) {
      for (const type of TYPES) {
        for (const v of chordVoicings(root, type)) {
          for (const b of v.barres) {
            expect(v.frets[b.from]).toBe(b.fret)
            expect(v.frets[b.to]).toBe(b.fret)
            for (let s = b.from; s <= b.to; s++) if (v.frets[s] !== null) expect(v.frets[s]).toBeGreaterThanOrEqual(b.fret)
          }
        }
      }
    }
  })

  it('os acordes abertos conhecidos aparecem primeiro', () => {
    expect(chordVoicings(4, 'min')[0].frets).toEqual([0, 2, 2, 0, 0, 0]) // Em
    expect(chordVoicings(0, 'maj')[0].frets).toEqual([null, 3, 2, 0, 1, 0]) // C
    expect(chordVoicings(9, 'min')[0].frets).toEqual([null, 0, 2, 2, 1, 0]) // Am
    expect(chordVoicings(2, 'maj')[0].frets).toEqual([null, null, 0, 2, 3, 2]) // D
    expect(chordVoicings(7, 'maj')[0].shape).toBe('open') // G
  })

  it('F maior com pestana na 1ª casa (desenho de Mi)', () => {
    const f = chordVoicings(5, 'maj').find((v) => v.shape === 'E')
    expect(f.frets).toEqual([1, 3, 3, 2, 1, 1])
    expect(f.barres).toEqual([{ fret: 1, from: 0, to: 5, finger: 1 }])
    expect(voicingPosition(f)).toBe(1)
  })

  it('voicingMidis lê do grave para o agudo, sem as abafadas', () => {
    expect(voicingMidis({ frets: [null, 3, 2, 0, 1, 0] })).toEqual([48, 52, 55, 60, 64])
  })

  it('pickVoicing escolhe o desenho pedido, ou o mais perto do anterior', () => {
    const g = chordVoicings(7, 'maj')
    expect(pickVoicing(g, 'open').shape).toBe('open')
    expect(pickVoicing(g, 'A').shape).toBe('A')
    const bm = chordVoicings(11, 'min').find((v) => v.shape === 'A') // Bm na 2ª casa
    expect(voicingPosition(pickVoicing(chordVoicings(4, 'min'), 'near', bm))).toBeLessThan(5)
  })
})

describe('campo harmônico', () => {
  it('Dó maior: C Dm Em F G Am B°', () => {
    const field = diatonicChords(0, 'major')
    expect(field.map((c) => c.type)).toEqual(['maj', 'min', 'min', 'maj', 'maj', 'min', 'dim'])
    expect(field.map((c) => c.root)).toEqual([0, 2, 4, 5, 7, 9, 11])
    expect(field.map((c) => c.roman)).toEqual(['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii'])
  })

  it('com sétima: C7M Dm7 Em7 F7M G7 Am7 Bm7(b5)', () => {
    expect(diatonicChords(0, 'major', true).map((c) => c.type)).toEqual(['maj7', 'min7', 'min7', 'maj7', 'dom7', 'min7', 'm7b5'])
  })

  it('Lá menor: Am B° C Dm Em F G', () => {
    expect(diatonicChords(9, 'minor').map((c) => c.type)).toEqual(['min', 'dim', 'maj', 'min', 'min', 'maj', 'maj'])
  })
})

describe('progressões', () => {
  it('pop em Sol: G D Em C', () => {
    const chords = progressionChords(7, 'major', [0, 4, 5, 3])
    expect(chords.map((c) => [c.root, c.type])).toEqual([[7, 'maj'], [2, 'maj'], [4, 'min'], [0, 'maj']])
  })

  it('V maior emprestado no tom menor (Lá menor: E maior)', () => {
    const p = PROGRESSIONS.find((x) => x.id === 'andalusian')
    const chords = progressionChords(9, p.mode, p.steps)
    expect(chords.at(-1)).toMatchObject({ root: 4, type: 'maj', roman: 'V' })
  })

  it('blues: todos com sétima', () => {
    const p = PROGRESSIONS.find((x) => x.id === 'blues')
    expect(new Set(progressionChords(9, p.mode, p.steps, p).map((c) => c.type))).toEqual(new Set(['dom7']))
  })

  it('toda progressão pronta dá acordes que existem no braço', () => {
    for (const p of PROGRESSIONS) {
      for (const root of ROOTS) {
        for (const c of progressionChords(root, p.mode, p.steps, p)) expect(chordVoicings(c.root, c.type).length).toBeGreaterThan(0)
      }
    }
  })
})

describe('desenhos da progressão', () => {
  it('perto um do outro: em Lá maior, nenhum salto maior que 5 casas', async () => {
    const { progressionVoicings } = await import('./chords.js')
    const chords = progressionChords(9, 'major', [0, 4, 5, 3])
    const voicings = progressionVoicings(chords, 'near')
    const centers = voicings.map((v) => voicingPosition(v))
    for (let i = 1; i < centers.length; i++) expect(Math.abs(centers[i] - centers[i - 1])).toBeLessThanOrEqual(5)
  })

  it('abertos: G D Em C saem todos abertos', async () => {
    const { progressionVoicings } = await import('./chords.js')
    const voicings = progressionVoicings(progressionChords(7, 'major', [0, 4, 5, 3]), 'open')
    expect(voicings.map((v) => v.shape)).toEqual(['open', 'open', 'open', 'open'])
  })
})

describe('treino', () => {
  it('opções: a resposta e mais 3, sem repetir', async () => {
    const { chordChoices } = await import('./chords.js')
    const answer = { root: 9, type: 'min' }
    const choices = chordChoices(answer, ['maj', 'min', 'dom7'], 4)
    expect(choices).toHaveLength(4)
    expect(choices).toContainEqual(answer)
    expect(new Set(choices.map((c) => `${c.root}-${c.type}`)).size).toBe(4)
  })

  it('só abertos: os acordes abertos clássicos estão no sorteio', async () => {
    const { quizPool } = await import('./chords.js')
    const pool = quizPool(['maj', 'min'], 'open').map((c) => `${c.root}-${c.type}`)
    for (const key of ['0-maj', '2-maj', '4-maj', '7-maj', '9-maj', '9-min', '4-min', '2-min']) expect(pool).toContain(key)
    expect(pool).not.toContain('1-maj') // C♯ não tem acorde aberto
  })
})
