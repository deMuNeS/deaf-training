// Escalas: cada uma é a lista de semitons a partir da tônica. Nomes e textos ficam em src/i18n (scales.*).
import { noteToMidi } from './notes.js'

export const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  naturalMinor: [0, 2, 3, 5, 7, 8, 10],
  harmonicMinor: [0, 2, 3, 5, 7, 8, 11],
  majorPentatonic: [0, 2, 4, 7, 9],
  minorPentatonic: [0, 3, 5, 7, 10],
  blues: [0, 3, 5, 6, 7, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  locrian: [0, 1, 3, 5, 6, 8, 10],
}

// Como as escalas aparecem na lista
export const SCALE_GROUPS = [
  { id: 'basic', scales: ['major', 'naturalMinor', 'harmonicMinor'] },
  { id: 'pentatonic', scales: ['minorPentatonic', 'majorPentatonic', 'blues'] },
  { id: 'modes', scales: ['dorian', 'phrygian', 'lydian', 'mixolydian', 'locrian'] },
]

// A nota que dá a "cor" da escala, comparada com a maior ou a menor natural (semitons a partir da tônica)
export const CHARACTERISTIC = {
  harmonicMinor: 11, // 7 maior
  blues: 6, // b5, a "blue note"
  dorian: 9, // 6 maior
  phrygian: 1, // b2
  lydian: 6, // #4
  mixolydian: 10, // b7
  locrian: 6, // b5
}

// Relativa: a escala com as mesmas notas que começa em outra tônica (Dó maior e Lá menor)
export const RELATIVE = {
  major: { scale: 'naturalMinor', shift: 9 },
  naturalMinor: { scale: 'major', shift: 3 },
  majorPentatonic: { scale: 'minorPentatonic', shift: 9 },
  minorPentatonic: { scale: 'majorPentatonic', shift: 3 },
}

const MAJOR = SCALES.major
// Graus pelo número de semitons (para as escalas que não têm 7 notas)
const DEGREES = ['1', 'b2', '2', 'b3', '3', '4', 'b5', '5', 'b6', '6', 'b7', '7']
const accidental = (diff) => (diff < 0 ? 'b'.repeat(-diff) : '#'.repeat(diff))

// Classes das notas (0 = C … 11 = B) da escala com tônica "rootPc"
export function scalePitchClasses(rootPc, scaleId) {
  return SCALES[scaleId].map((step) => (rootPc + step) % 12)
}

// Graus como os músicos escrevem (1 b3 5…). Nas escalas de 7 notas cada nota é um grau de 1 a 7,
// comparado com a escala maior: por isso a lídia tem #4 (e não b5).
export function scaleDegrees(scaleId) {
  const steps = SCALES[scaleId]
  if (steps.length === 7) return steps.map((step, i) => accidental(step - MAJOR[i]) + (i + 1))
  return steps.map((step) => DEGREES[step])
}

// A nota (MIDI) faz parte da escala?
export function inScale(midi, rootPc, scaleId) {
  return scalePitchClasses(rootPc, scaleId).includes(((midi % 12) + 12) % 12)
}

// ---------- Nomes das notas (grafia) ----------
const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B']
const LETTER_PCS = [0, 2, 4, 5, 7, 9, 11]
const SHARPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const FLATS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']
// Nome padrão de cada tônica; a outra grafia (C# ou Db…) é usada quando dá menos sustenidos e bemóis
export const ROOT_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']
const OTHER_NAME = { 'C#': 'Db', Eb: 'D#', 'F#': 'Gb', Ab: 'G#', Bb: 'A#' }

// Cada grau usa a letra certa: em Fá maior o 4º grau é Bb (letra B), nunca A#
export function spellFrom(rootName, scaleId) {
  const letter = LETTERS.indexOf(rootName[0])
  const flats = rootName.includes('b')
  const rootPc = noteToMidi(`${rootName}4`) % 12
  const steps = SCALES[scaleId]
  return scaleDegrees(scaleId).map((degree, i) => {
    const index = (letter + Number(degree.replace(/[b#]/g, '')) - 1) % 7
    const pc = (rootPc + steps[i]) % 12
    let diff = (pc - LETTER_PCS[index] + 12) % 12
    if (diff > 6) diff -= 12
    // Nas pentatônicas e no blues não há letra obrigatória: nada de dobrado (Bbb vira A)
    if (Math.abs(diff) > 1 && steps.length < 7) return (flats ? FLATS : SHARPS)[pc]
    return LETTERS[index] + accidental(diff)
  })
}

// Quantos sustenidos e bemóis a grafia usa (dobrados contam bem mais)
const accidentalCost = (notes) => notes.reduce((sum, n) => sum + (n.length - 1) * (n.length > 2 ? 3 : 1), 0)

// Nomes das notas da escala, na ordem dos graus, com a grafia mais simples entre C#/Db, D#/Eb…
export function spellScale(rootPc, scaleId) {
  const names = [ROOT_NAMES[rootPc], OTHER_NAME[ROOT_NAMES[rootPc]]].filter(Boolean)
  const options = names.map((name) => spellFrom(name, scaleId))
  return options.reduce((best, notes) => (accidentalCost(notes) < accidentalCost(best) ? notes : best))
}

// Os intervalos entre notas vizinhas, fechando na oitava (maior: 2 2 1 2 2 2 1)
export function scaleSteps(scaleId) {
  const steps = SCALES[scaleId]
  return steps.map((step, i) => (i + 1 < steps.length ? steps[i + 1] : 12) - step)
}

// ---------- No braço ----------
const pcOf = (midi) => ((midi % 12) + 12) % 12

// Todas as casas com notas da escala. step = semitons acima da tônica (0 = tônica).
export function scaleCells(openNotes, rootPc, scaleId, maxFret) {
  const steps = SCALES[scaleId]
  const cells = []
  openNotes.forEach((note, string) => {
    const open = noteToMidi(note)
    for (let fret = 0; fret <= maxFret; fret++) {
      const step = pcOf(open + fret - rootPc)
      if (steps.includes(step)) cells.push({ string, fret, midi: open + fret, step })
    }
  })
  return cells
}

// Desenhos (posições) para decorar a escala num pedaço do braço, da corda mais grave para a mais aguda:
// - pentatônicas: 2 notas por corda (os 5 desenhos clássicos); o blues usa os da pentatônica menor + a b5;
// - escalas de 7 notas: 3 notas por corda (7 desenhos).
// A posição 1 começa na tônica da corda mais grave; cada posição seguinte começa no grau seguinte.
export function scalePositions(openNotes, rootPc, scaleId) {
  const steps = SCALES[scaleId === 'blues' ? 'minorPentatonic' : scaleId]
  const perString = steps.length === 7 ? 3 : 2
  const opens = openNotes.map(noteToMidi)
  return steps.map((first, k) => {
    let midi = opens[0] + pcOf(rootPc + first - opens[0])
    let i = k
    let cells = []
    opens.forEach((open, string) => {
      for (let n = 0; n < perString; n++) {
        cells.push({ string, fret: midi - open, midi, step: pcOf(midi - rootPc) })
        midi += pcOf(steps[(i + 1) % steps.length] - steps[i % steps.length]) // próxima nota da escala
        i++
      }
    })
    // Alguma nota caiu antes da pestana: o desenho inteiro sobe uma oitava (12 casas)
    if (cells.some((cell) => cell.fret < 0)) cells = cells.map((c) => ({ ...c, fret: c.fret + 12, midi: c.midi + 12 }))
    if (scaleId === 'blues') {
      // A b5 entra onde cair dentro do desenho
      const low = Math.min(...cells.map((c) => c.fret))
      const high = Math.max(...cells.map((c) => c.fret))
      opens.forEach((open, string) => {
        for (let fret = low; fret <= high; fret++) {
          if (pcOf(open + fret - rootPc) === 6) cells.push({ string, fret, midi: open + fret, step: 6 })
        }
      })
    }
    return cells.sort((a, b) => a.midi - b.midi)
  })
}

// ---------- Exercícios ----------
// Ordem em que as notas de um desenho (do grave ao agudo) são tocadas:
// - updown: sobe e desce;
// - thirds: em terças (pula uma nota: 1-3, 2-4, 3-5…), subindo e depois descendo;
// - groups3: em grupos de 3 (1-2-3, 2-3-4…), subindo e depois descendo.
export const PATTERNS = ['updown', 'thirds', 'groups3']

export function practiceOrder(count, pattern) {
  const order = []
  if (pattern === 'updown') {
    for (let i = 0; i < count; i++) order.push(i)
    for (let i = count - 2; i >= 0; i--) order.push(i)
  } else {
    const size = pattern === 'thirds' ? [0, 2] : [0, 1, 2]
    for (let i = 0; i + 2 < count; i++) size.forEach((d) => order.push(i + d))
    for (let i = count - 1; i - 2 >= 0; i--) size.forEach((d) => order.push(i - d))
  }
  return order
}
