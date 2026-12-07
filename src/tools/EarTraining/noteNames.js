import { FLAT_NAMES, SHARP_NAMES } from '../../music/notes.js'

// Nomes das notas nos botões do treino de ouvido (com ♯ e ♭ de verdade)
export const PCS = Array.from({ length: 12 }, (_, pc) => pc)
const pretty = (name) => name.replace('#', '♯').replace(/^([A-G])b$/, '$1♭')
export const noteName = (pc) => pretty(SHARP_NAMES[pc])
const flatName = (pc) => (FLAT_NAMES[pc] !== SHARP_NAMES[pc] ? pretty(FLAT_NAMES[pc]) : null)

export function noteLabel(pc) {
  const alt = flatName(pc)
  return { name: noteName(pc), alt, full: alt ? `${noteName(pc)} / ${alt}` : noteName(pc) }
}

// Atalhos da escolha de notas
export const NOTE_PRESETS = [
  { id: 'natural', items: [0, 2, 4, 5, 7, 9, 11] },
  { id: 'all', items: PCS },
]

// Teclado: as letras de A a G viram a nota; com Shift, o sustenido
export function letterToPc(e) {
  const letter = e.key.toUpperCase()
  if (letter.length !== 1 || !'CDEFGAB'.includes(letter)) return undefined
  return (SHARP_NAMES.indexOf(letter) + (e.shiftKey ? 1 : 0)) % 12
}

// Teclado nos outros exercícios: os números escolhem os botões na ordem em que aparecem (0 = o 10º)
export function numberKey(e, items) {
  const i = '1234567890'.indexOf(e.key)
  return i >= 0 ? items[i] : undefined
}
