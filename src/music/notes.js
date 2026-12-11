// Notas e conversões de frequência. Tudo puro (sem React, sem áudio), com testes em notes.test.js.
// Convenção MIDI: C4 (Dó central) = 60, A4 (Lá 440) = 69. "E2" = Mi da 6ª corda do violão = 40.

export const A4_DEFAULT = 440
export const A4_MIDI = 69

export const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
export const FLAT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']

const LETTERS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
const NOTE_RE = /^([A-G])(#|b)?(-?\d+)?$/

// "Eb3" → { pc: 3, octave: 3 }. pc = classe da nota (0 = C … 11 = B). Sem oitava → octave null.
export function parseNote(text) {
  const match = NOTE_RE.exec(String(text).trim())
  if (!match) return null
  const [, letter, accidental, octave] = match
  const raw = LETTERS[letter] + (accidental === '#' ? 1 : accidental === 'b' ? -1 : 0)
  return { raw, pc: (raw + 12) % 12, octave: octave === undefined ? null : Number(octave) }
}

// "E2" → 40. Usa o valor "cru" para Cb4 = 59 e B#3 = 60 saírem certos.
export function noteToMidi(text) {
  const note = parseNote(text)
  if (!note || note.octave === null) return null
  return (note.octave + 1) * 12 + note.raw
}

// 40 → { name: 'E', octave: 2, pc: 4 }
export function midiToNote(midi, { flats = false } = {}) {
  const pc = ((midi % 12) + 12) % 12
  return { name: (flats ? FLAT_NAMES : SHARP_NAMES)[pc], octave: Math.floor(midi / 12) - 1, pc }
}

// 40 → "E2"
export function midiToName(midi, options) {
  const { name, octave } = midiToNote(midi, options)
  return `${name}${octave}`
}

export function midiToFrequency(midi, a4 = A4_DEFAULT) {
  return a4 * 2 ** ((midi - A4_MIDI) / 12)
}

// Frequência → número MIDI "quebrado" (ex.: 41.2 Hz ≈ 40.0; 42 Hz ≈ 40.33)
export function frequencyToMidi(freq, a4 = A4_DEFAULT) {
  return A4_MIDI + 12 * Math.log2(freq / a4)
}

// Diferença em cents (100 cents = 1 semitom). Positivo = freq está mais aguda que a referência.
export function centsBetween(freq, refFreq) {
  return 1200 * Math.log2(freq / refFreq)
}

// A nota mais próxima de uma frequência e quanto ela está fora (de -50 a +50 cents)
export function nearestNote(freq, a4 = A4_DEFAULT) {
  const exact = frequencyToMidi(freq, a4)
  const midi = Math.round(exact)
  return { midi, cents: (exact - midi) * 100 }
}

// Dó Ré Mi (solfejo fixo): troca só a letra do começo e mantém ♯, ♭ e oitava. "F♯3" → "Fá♯3".
// Em inglês, sem acento (Do Re Mi Fa Sol La Si)
const SOLFEGE = {
  pt: { C: 'Dó', D: 'Ré', E: 'Mi', F: 'Fá', G: 'Sol', A: 'Lá', B: 'Si' },
  en: { C: 'Do', D: 'Re', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' },
}
export function toSolfege(name, language = 'pt') {
  const names = String(language).startsWith('pt') ? SOLFEGE.pt : SOLFEGE.en
  return String(name).replace(/^[A-G]/, (letter) => names[letter])
}
