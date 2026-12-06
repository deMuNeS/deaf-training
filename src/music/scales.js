// Escalas: cada uma é a lista de semitons a partir da tônica. Os nomes ficam em src/i18n (music.scales.<id>).

export const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  naturalMinor: [0, 2, 3, 5, 7, 8, 10],
  majorPentatonic: [0, 2, 4, 7, 9],
  minorPentatonic: [0, 3, 5, 7, 10],
  blues: [0, 3, 5, 6, 7, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  locrian: [0, 1, 3, 5, 6, 8, 10],
}

// Graus como os músicos escrevem (1 b3 5…), um para cada semitom a partir da tônica
const DEGREES = ['1', 'b2', '2', 'b3', '3', '4', 'b5', '5', 'b6', '6', 'b7', '7']

// Classes das notas (0 = C … 11 = B) da escala com tônica "rootPc"
export function scalePitchClasses(rootPc, scaleId) {
  return SCALES[scaleId].map((step) => (rootPc + step) % 12)
}

export function scaleDegrees(scaleId) {
  return SCALES[scaleId].map((step) => DEGREES[step])
}

// A nota (MIDI) faz parte da escala?
export function inScale(midi, rootPc, scaleId) {
  return scalePitchClasses(rootPc, scaleId).includes(((midi % 12) + 12) % 12)
}
