import { noteToMidi } from './notes.js'

// Lógica do braço: que nota fica em cada casa e quais casas perguntar.
// Uma "casa" é { string, fret }: string = índice da corda na afinação (0 = a mais grave), fret = número da casa.

export const STANDARD_GUITAR = ['E2', 'A2', 'D3', 'G3', 'B3', 'E4']
export const NATURAL_PCS = [0, 2, 4, 5, 7, 9, 11] // C D E F G A B (sem sustenido nem bemol)
export const SINGLE_MARKERS = [3, 5, 7, 9, 15, 17, 19, 21] // casas com bolinha no braço
export const DOUBLE_MARKERS = [12, 24] // casas com duas bolinhas
export const FULL_NECK = 12 // o nível da habilidade conta as casas de 0 a 12

export const pcOf = (midi) => ((midi % 12) + 12) % 12
export const midiAt = (openNotes, string, fret) => noteToMidi(openNotes[string]) + fret
export const cellKey = ({ string, fret }) => `${string}-${fret}`

// Todas as casas de 0 a maxFret (só as de notas naturais, se pedido)
export function cellsInRange(openNotes, maxFret, naturalOnly = false) {
  const cells = []
  openNotes.forEach((_, string) => {
    for (let fret = 0; fret <= maxFret; fret++) {
      const midi = midiAt(openNotes, string, fret)
      if (!naturalOnly || NATURAL_PCS.includes(pcOf(midi))) cells.push({ string, fret, midi })
    }
  })
  return cells
}

// Em que casas de uma corda fica uma nota (ex.: G na corda Sol = casas 0 e 12)
export function fretsOf(openNotes, string, pc, maxFret) {
  const frets = []
  for (let fret = 0; fret <= maxFret; fret++) if (pcOf(midiAt(openNotes, string, fret)) === pc) frets.push(fret)
  return frets
}

// Sorteia a próxima casa. weightOf(casa) diz o peso de cada uma (ex.: as menos dominadas pesam mais).
// Nunca repete a última.
export function pickCell(cells, weightOf = () => 1, last = null, rand = Math.random) {
  const options = cells.length > 1 && last ? cells.filter((c) => cellKey(c) !== cellKey(last)) : cells
  const weights = options.map(weightOf)
  let roll = rand() * weights.reduce((a, b) => a + b, 0)
  for (let i = 0; i < options.length; i++) {
    roll -= weights[i]
    if (roll < 0) return options[i]
  }
  return options[options.length - 1]
}
