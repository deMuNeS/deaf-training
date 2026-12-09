import { midiAt, NATURAL_PCS, pcOf } from './fretboard.js'
import { noteToMidi } from './notes.js'

// Mapa das notas no braço e os atalhos para decorar. Funções puras: recebem a afinação
// (lista de cordas soltas, índice 0 = a mais grave) e devolvem casas { string, fret, pc, role }.
// role: 'start' = a nota de partida do atalho; 'target' = onde o atalho leva.

// Todas as casas de 0 a maxFret, só das notas (pcs) e cordas pedidas
export function noteMap(openNotes, maxFret, pcs, strings) {
  const cells = []
  for (const string of strings) {
    for (let fret = 0; fret <= maxFret; fret++) {
      const pc = pcOf(midiAt(openNotes, string, fret))
      if (pcs.includes(pc)) cells.push({ string, fret, pc })
    }
  }
  return cells
}

// Oitava: a mesma nota, 12 semitons acima, duas cordas para o lado agudo.
// Nas cordas 6 e 5 são 2 casas para a frente; nas cordas 4 e 3 são 3, porque a corda Si
// é afinada meio tom mais baixo que as outras (terça maior em vez de quarta).
export function octaveUp(openNotes, string, fret) {
  const to = string + 2
  if (to >= openNotes.length) return null
  const target = midiAt(openNotes, string, fret) + 12 - noteToMidi(openNotes[to])
  return target >= 0 ? { string: to, fret: target } : null
}

// A corda solta seguinte é igual à casa 5 desta (casa 4 na corda Sol, de novo por causa da corda Si)
export function unisonFret(openNotes, string) {
  if (string + 1 >= openNotes.length) return null
  return noteToMidi(openNotes[string + 1]) - noteToMidi(openNotes[string])
}

const cell = (openNotes, string, fret, role) => ({ string, fret, pc: pcOf(midiAt(openNotes, string, fret)), role })

// O desenho de cada dica no braço
export const TIPS = ['octave', 'fifth', 'twelve', 'sameE', 'halfSteps', 'dots']

export function tipCells(openNotes, tip) {
  const last = openNotes.length - 1
  const strings = openNotes.map((_, i) => i)
  switch (tip) {
    case 'octave': {
      // Um exemplo saindo de cada uma das 4 cordas mais graves, na casa 3 ou 2
      const starts = [
        [0, 3],
        [1, 3],
        [2, 2],
        [3, 2],
      ]
      return starts.flatMap(([s, f]) => {
        const to = octaveUp(openNotes, s, f)
        return to ? [cell(openNotes, s, f, 'start'), cell(openNotes, to.string, to.fret, 'target')] : []
      })
    }
    case 'fifth':
      // Casa 5 (ou 4) de cada corda e a corda solta seguinte: a mesma nota, que serve para afinar
      return strings
        .filter((s) => s < last)
        .flatMap((s) => [cell(openNotes, s, unisonFret(openNotes, s), 'start'), cell(openNotes, s + 1, 0, 'target')])
    case 'twelve':
      // Casa 12 = corda solta, uma oitava acima: depois dela, tudo se repete
      return strings.flatMap((s) => [cell(openNotes, s, 0, 'start'), cell(openNotes, s, 12, 'target')])
    case 'sameE':
      // A 6ª e a 1ª corda são as duas Mi: as notas naturais ficam nas mesmas casas
      return [0, last].flatMap((s) => naturalsOn(openNotes, s).map((f) => cell(openNotes, s, f, s === 0 ? 'start' : 'target')))
    case 'halfSteps':
      // Entre duas naturais há uma casa (o sustenido), menos em Mi–Fá e Si–Dó, que ficam coladas
      return naturalsOn(openNotes, 0).map((f) => {
        const pc = pcOf(midiAt(openNotes, 0, f))
        return cell(openNotes, 0, f, pc === 4 || pc === 5 || pc === 11 || pc === 0 ? 'start' : 'target')
      })
    case 'dots':
      // As casas com bolinha nas duas cordas mais graves (onde fica a nota fundamental dos acordes com pestana)
      return [0, 1].flatMap((s) => [3, 5, 7, 9, 12].map((f) => cell(openNotes, s, f, s === 0 ? 'start' : 'target')))
    default:
      return []
  }
}

function naturalsOn(openNotes, string) {
  const frets = []
  for (let fret = 0; fret <= 12; fret++) if (NATURAL_PCS.includes(pcOf(midiAt(openNotes, string, fret)))) frets.push(fret)
  return frets
}
