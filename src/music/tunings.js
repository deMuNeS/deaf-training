import { centsBetween, midiToFrequency, midiToName, noteToMidi } from './notes.js'

// Instrumentos e afinações. As notas vão na ordem física das cordas: da corda mais alta no braço
// (a mais grossa, ex.: 6ª do violão) até a 1ª. Os nomes ficam em src/i18n (tuner.instruments / tuner.tunings).
// pairs: cordas em pares (12 cordas), desenhadas mais juntas.

export const CUSTOM_TUNING = 'custom' // afinação livre: cada corda escolhida pela pessoa

export const INSTRUMENTS = [
  {
    id: 'guitar',
    tunings: [
      { id: 'standard', notes: ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'] },
      { id: 'halfDown', notes: ['Eb2', 'Ab2', 'Db3', 'Gb3', 'Bb3', 'Eb4'] },
      { id: 'wholeDown', notes: ['D2', 'G2', 'C3', 'F3', 'A3', 'D4'] },
      { id: 'dropD', notes: ['D2', 'A2', 'D3', 'G3', 'B3', 'E4'] },
      { id: 'dropCSharp', notes: ['Db2', 'Ab2', 'Db3', 'Gb3', 'Bb3', 'Eb4'] },
      { id: 'dropC', notes: ['C2', 'G2', 'C3', 'F3', 'A3', 'D4'] },
      { id: 'dadgad', notes: ['D2', 'A2', 'D3', 'G3', 'A3', 'D4'] },
      { id: 'openG', notes: ['D2', 'G2', 'D3', 'G3', 'B3', 'D4'] },
      { id: 'openD', notes: ['D2', 'A2', 'D3', 'F#3', 'A3', 'D4'] },
      { id: 'openE', notes: ['E2', 'B2', 'E3', 'G#3', 'B3', 'E4'] },
    ],
  },
  {
    id: 'guitar7',
    tunings: [
      { id: 'lowB', notes: ['B1', 'E2', 'A2', 'D3', 'G3', 'B3', 'E4'] },
      { id: 'lowC', notes: ['C2', 'E2', 'A2', 'D3', 'G3', 'B3', 'E4'] },
      { id: 'dropA', notes: ['A1', 'E2', 'A2', 'D3', 'G3', 'B3', 'E4'] },
    ],
  },
  {
    id: 'guitar12',
    pairs: true,
    // 4 pares graves em oitava, 2 agudos em uníssono
    tunings: [{ id: 'standard', notes: ['E2', 'E3', 'A2', 'A3', 'D3', 'D4', 'G3', 'G4', 'B3', 'B3', 'E4', 'E4'] }],
  },
  {
    id: 'cavaco',
    tunings: [
      { id: 'standard', notes: ['D4', 'G4', 'B4', 'D5'] },
      { id: 'dgbe', notes: ['D4', 'G4', 'B4', 'E5'] },
    ],
  },
  {
    id: 'bass4',
    tunings: [
      { id: 'standard', notes: ['E1', 'A1', 'D2', 'G2'] },
      { id: 'halfDown', notes: ['Eb1', 'Ab1', 'Db2', 'Gb2'] },
      { id: 'dropD', notes: ['D1', 'A1', 'D2', 'G2'] },
    ],
  },
  {
    id: 'bass5',
    tunings: [
      { id: 'standard', notes: ['B0', 'E1', 'A1', 'D2', 'G2'] },
      { id: 'halfDown', notes: ['Bb0', 'Eb1', 'Ab1', 'Db2', 'Gb2'] },
      { id: 'dropA', notes: ['A0', 'E1', 'A1', 'D2', 'G2'] },
    ],
  },
  {
    id: 'ukulele',
    // afinação "reentrante": a 4ª corda (G4) é mais aguda que a 3ª (C4)
    tunings: [{ id: 'standard', notes: ['G4', 'C4', 'E4', 'A4'] }],
  },
]

export function getInstrument(id) {
  return INSTRUMENTS.find((instrument) => instrument.id === id) ?? INSTRUMENTS[0]
}

// A afinação pedida, ou a padrão do instrumento se o id não existir
export function getTuning(instrument, tuningId) {
  return instrument.tunings.find((tuning) => tuning.id === tuningId) ?? instrument.tunings[0]
}

// Sobe ou desce uma nota em semitons, mantendo bemóis se ela já usava bemol ("Eb2" -1 → "D2")
export function shiftNote(note, semitones) {
  const midi = noteToMidi(note)
  if (midi === null) return note
  return midiToName(midi + semitones, { flats: /^[A-G]b/.test(note) })
}

// Qual corda está mais perto da frequência tocada, e quanto ela está fora (em cents)
export function closestString(freq, notes, a4) {
  let best = { index: -1, cents: Infinity }
  notes.forEach((note, index) => {
    const cents = centsBetween(freq, midiToFrequency(noteToMidi(note), a4))
    if (Math.abs(cents) < Math.abs(best.cents)) best = { index, cents }
  })
  return best
}
