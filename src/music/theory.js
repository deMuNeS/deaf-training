import { diatonicChords } from './chords.js'
import { noteToMidi } from './notes.js'
import { spellFrom } from './scales.js'

// Teoria "no papel": grafia de intervalos, armaduras de clave, círculo das quintas e campo harmônico
// com os nomes certos de cada tom. Funções puras; os textos ficam em src/i18n (theory.*).

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B']
const LETTER_PCS = [0, 2, 4, 5, 7, 9, 11]
const accidental = (diff) => (diff > 0 ? '#'.repeat(diff) : 'b'.repeat(-diff))
export const pcOfName = (name) => noteToMidi(`${name}4`) % 12

// ---------- Intervalos ----------
// Quantas letras o intervalo anda (2ª = 1 letra, 3ª = 2…). O trítono é escrito como 4ª aumentada
const INTERVAL_LETTERS = [0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6, 7]
// Graus de cada intervalo (para a explicação: 3ª, 5ª…)
export const INTERVAL_NUMBERS = [1, 2, 2, 3, 3, 4, 4, 5, 6, 6, 7, 7, 8]

// A nota que fica a "semitones" acima de rootName, com a letra certa (Ré + 3ª maior = F#, nunca Gb)
export function spellInterval(rootName, semitones) {
  const letter = LETTERS.indexOf(rootName[0])
  const index = (letter + INTERVAL_LETTERS[semitones]) % 7
  let diff = (((pcOfName(rootName) + semitones - LETTER_PCS[index]) % 12) + 12) % 12
  if (diff > 6) diff -= 12
  return LETTERS[index] + accidental(diff)
}

// Nome "comum": sem dobrados e sem as grafias raras (Cb, Fb, E#, B#), que confundem quem está começando
export const isPlainName = (name) => name.length <= 2 && !['Cb', 'Fb', 'E#', 'B#'].includes(name)

// ---------- Tons e círculo das quintas ----------
// Cada passo no sentido horário sobe uma 5ª justa (7 semitons): C G D A E B F# Db Ab Eb Bb F
export const CIRCLE = [0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5]
// Nome de cada tom como aparece no círculo (a grafia com menos acidentes; F# e D#m no lugar de Gb e Ebm)
export const MAJOR_KEY_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']
export const MINOR_KEY_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B']
// A ordem em que os sustenidos e os bemóis entram na armadura
export const SHARP_ORDER = ['F#', 'C#', 'G#', 'D#', 'A#', 'E#', 'B#']
export const FLAT_ORDER = ['Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Cb', 'Fb']

export const keyName = (pc, mode = 'major') => (mode === 'minor' ? MINOR_KEY_NAMES : MAJOR_KEY_NAMES)[pc]
export const relativeMinor = (pc) => (pc + 9) % 12
export const relativeMajor = (pc) => (pc + 3) % 12

// Armadura do tom: quantos sustenidos (positivo) ou bemóis (negativo). Lá menor = Dó maior = 0
export function keySignature(pc, mode = 'major') {
  const steps = CIRCLE.indexOf(mode === 'minor' ? relativeMajor(pc) : pc)
  return steps <= 6 ? steps : steps - 12
}

// Os acidentes da armadura, na ordem: 3 → F# C# G#; -2 → Bb Eb
export const signatureNotes = (count) => (count >= 0 ? SHARP_ORDER.slice(0, count) : FLAT_ORDER.slice(0, -count))

// O tom maior (ou menor) que tem essa armadura
export function keyWithSignature(count, mode = 'major') {
  const major = CIRCLE[(count + 12) % 12]
  return mode === 'minor' ? relativeMinor(major) : major
}

// As notas do tom, com a grafia do nome do círculo
export const keyScale = (pc, mode = 'major') => spellFrom(keyName(pc, mode), mode === 'minor' ? 'naturalMinor' : 'major')

// Campo harmônico com os nomes certos: [{ degree, root, name, type, roman }]
export function spelledField(pc, mode = 'major', sevenths = false) {
  const notes = keyScale(pc, mode)
  return diatonicChords(pc, mode, sevenths).map((chord) => ({ ...chord, name: notes[chord.degree] }))
}

// ---------- Capotraste ----------
// Desenho de um tom com o capotraste na casa "fret": soa meio tom mais agudo por casa
export const capoKey = (shapePc, fret) => (shapePc + fret) % 12
