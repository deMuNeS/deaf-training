import { noteToMidi } from './notes.js'

// Lógica do braço: que nota fica em cada casa, quais casas perguntar e quanto do braço a pessoa já domina.
// Uma "casa" é { string, fret }: string = índice da corda na afinação (0 = a mais grave), fret = número da casa.

export const STANDARD_GUITAR = ['E2', 'A2', 'D3', 'G3', 'B3', 'E4']
export const NATURAL_PCS = [0, 2, 4, 5, 7, 9, 11] // C D E F G A B (sem sustenido nem bemol)
export const SINGLE_MARKERS = [3, 5, 7, 9, 15, 17, 19, 21] // casas com bolinha no braço
export const DOUBLE_MARKERS = [12, 24] // casas com duas bolinhas
export const MASTERED = 3 // acertos seguidos para uma casa contar como dominada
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

// Acertou: a casa ganha um ponto (até MASTERED). Errou: volta para zero e precisa reaprender.
export function recordAnswer(progress, cell, correct) {
  const key = cellKey(cell)
  const score = progress[key] ?? 0
  return { ...progress, [key]: correct ? Math.min(MASTERED, score + 1) : 0 }
}

// Nível da habilidade (0 a 1): quanto das casas 0 a 12 já está dominado
export function masteryLevel(progress, openNotes = STANDARD_GUITAR) {
  const cells = cellsInRange(openNotes, FULL_NECK)
  const total = cells.reduce((sum, cell) => sum + Math.min(MASTERED, progress[cellKey(cell)] ?? 0), 0)
  return total / (cells.length * MASTERED)
}

// Sorteia a próxima casa: as que a pessoa domina menos aparecem mais. Nunca repete a última.
export function pickCell(cells, progress, last = null, rand = Math.random) {
  const options = cells.length > 1 && last ? cells.filter((c) => cellKey(c) !== cellKey(last)) : cells
  const weights = options.map((c) => MASTERED + 1 - Math.min(MASTERED, progress[cellKey(c)] ?? 0))
  let roll = rand() * weights.reduce((a, b) => a + b, 0)
  for (let i = 0; i < options.length; i++) {
    roll -= weights[i]
    if (roll < 0) return options[i]
  }
  return options[options.length - 1]
}
