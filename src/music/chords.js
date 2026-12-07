// Acordes: tipos, grafia, desenhos no braço do violão, campo harmônico e progressões.
// Funções puras, sem React e sem som. Os nomes e textos ficam em src/i18n (chords.*).
import { STANDARD_GUITAR } from './fretboard.js'
import { noteToMidi } from './notes.js'
import { SCALES } from './scales.js'

// ---------- Tipos de acorde ----------
// steps: semitons a partir da tônica; degrees: os graus como os músicos escrevem
export const CHORD_TYPES = {
  maj: { steps: [0, 4, 7], degrees: ['1', '3', '5'] },
  min: { steps: [0, 3, 7], degrees: ['1', 'b3', '5'] },
  power: { steps: [0, 7], degrees: ['1', '5'] },
  dom7: { steps: [0, 4, 7, 10], degrees: ['1', '3', '5', 'b7'] },
  maj7: { steps: [0, 4, 7, 11], degrees: ['1', '3', '5', '7'] },
  min7: { steps: [0, 3, 7, 10], degrees: ['1', 'b3', '5', 'b7'] },
  m7b5: { steps: [0, 3, 6, 10], degrees: ['1', 'b3', 'b5', 'b7'] },
  dim7: { steps: [0, 3, 6, 9], degrees: ['1', 'b3', 'b5', 'bb7'] },
  sus2: { steps: [0, 2, 7], degrees: ['1', '2', '5'] },
  sus4: { steps: [0, 5, 7], degrees: ['1', '4', '5'] },
  dom7sus4: { steps: [0, 5, 7, 10], degrees: ['1', '4', '5', 'b7'] },
  dim: { steps: [0, 3, 6], degrees: ['1', 'b3', 'b5'] },
  aug: { steps: [0, 4, 8], degrees: ['1', '3', '#5'] },
  maj6: { steps: [0, 4, 7, 9], degrees: ['1', '3', '5', '6'] },
  min6: { steps: [0, 3, 7, 9], degrees: ['1', 'b3', '5', '6'] },
  add9: { steps: [0, 4, 7, 2], degrees: ['1', '3', '5', '9'] },
  dom9: { steps: [0, 4, 7, 10, 2], degrees: ['1', '3', '5', 'b7', '9'] },
  min9: { steps: [0, 3, 7, 10, 2], degrees: ['1', 'b3', '5', 'b7', '9'] },
  maj9: { steps: [0, 4, 7, 11, 2], degrees: ['1', '3', '5', '7', '9'] },
}

// Como os tipos aparecem na lista
export const CHORD_GROUPS = [
  { id: 'basic', types: ['maj', 'min', 'power'] },
  { id: 'sevenths', types: ['dom7', 'maj7', 'min7', 'm7b5', 'dim7'] },
  { id: 'suspended', types: ['sus2', 'sus4', 'dom7sus4'] },
  { id: 'more', types: ['dim', 'aug', 'maj6', 'min6', 'add9', 'dom9', 'min9', 'maj9'] },
]

export const chordPitchClasses = (rootPc, typeId) => CHORD_TYPES[typeId].steps.map((s) => (rootPc + s) % 12)

// Notas que o desenho pode deixar de fora: a 5ª justa nos acordes de 4 ou mais notas (o violão só tem 6 cordas,
// e a 5ª é a nota que menos muda o som do acorde)
export function requiredPitchClasses(rootPc, typeId) {
  const { steps, degrees } = CHORD_TYPES[typeId]
  return steps.filter((_, i) => !(steps.length >= 4 && degrees[i] === '5')).map((s) => (rootPc + s) % 12)
}

// ---------- Grafia ----------
const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B']
const LETTER_PCS = [0, 2, 4, 5, 7, 9, 11]
const accidental = (diff) => (diff > 0 ? '#'.repeat(diff) : 'b'.repeat(-diff))

// Nomes das notas do acorde, com a letra certa de cada grau (Fá menor: F Ab C, nunca F G# C)
export function spellChord(rootName, typeId) {
  const letter = LETTERS.indexOf(rootName[0])
  const rootPc = noteToMidi(`${rootName}4`) % 12
  const { steps, degrees } = CHORD_TYPES[typeId]
  return degrees.map((degree, i) => {
    const index = (letter + Number(degree.replace(/[b#]/g, '')) - 1) % 7
    let diff = (((rootPc + steps[i] - LETTER_PCS[index]) % 12) + 12) % 12
    if (diff > 6) diff -= 12
    return LETTERS[index] + accidental(diff)
  })
}

// ---------- Desenhos no braço ----------
// Um desenho: frets = casa de cada corda, da mais grave (6ª) para a mais aguda (1ª); null = corda abafada.
// fingers: dedo de cada corda (1 indicador … 4 mindinho, 0 = solta). barres: pestanas { fret, from, to, finger }.
// shape: 'open' (acorde aberto), 'E', 'A' ou 'D' (desenhos móveis com a tônica na 6ª, 5ª ou 4ª corda).
//
// Os móveis são moldes relativos à casa da tônica (r). Pestana = [deslocamento, da corda, até a corda, dedo].
// Com r = 0 o molde vira o acorde aberto da mesma família (E, A, D): a pestana some e os dedos descem um número.
const T = (frets, fingers, barres = []) => ({ frets, fingers, barres })
const n = null
const MOVABLE = {
  E: {
    maj: [T([0, 2, 2, 1, 0, 0], [1, 3, 4, 2, 1, 1], [[0, 0, 5, 1]])],
    min: [T([0, 2, 2, 0, 0, 0], [1, 3, 4, 1, 1, 1], [[0, 0, 5, 1]])],
    power: [T([0, 2, 2, n, n, n], [1, 3, 4, n, n, n])],
    dom7: [T([0, 2, 0, 1, 0, 0], [1, 3, 1, 2, 1, 1], [[0, 0, 5, 1]])],
    maj7: [T([0, n, 1, 1, 0, n], [2, n, 3, 4, 1, n])],
    min7: [T([0, 2, 0, 0, 0, 0], [1, 3, 1, 1, 1, 1], [[0, 0, 5, 1]])],
    m7b5: [T([0, n, 0, 0, -1, n], [2, n, 3, 4, 1, n])],
    dim7: [T([0, n, -1, 0, -1, n], [2, n, 1, 3, 1, n])],
    sus4: [T([0, 2, 2, 2, 0, 0], [1, 2, 3, 4, 1, 1], [[0, 0, 5, 1]])],
    dom7sus4: [T([0, 2, 0, 2, 0, 0], [1, 3, 1, 4, 1, 1], [[0, 0, 5, 1]])],
    aug: [T([0, n, 2, 1, 1, n], [1, n, 4, 2, 3, n])],
    dim: [T([0, 1, 2, 0, n, n], [2, 3, 4, 1, n, n])],
    add9: [T([0, 2, 4, 1, 0, 0], [1, 3, 4, 2, 1, 1], [[0, 0, 5, 1]])],
    dom9: [T([0, 2, 0, 1, 0, 2], [1, 3, 1, 2, 1, 4], [[0, 0, 4, 1]])],
    min9: [T([0, 2, 0, 0, 0, 2], [1, 3, 1, 1, 1, 4], [[0, 0, 4, 1]])],
    maj9: [T([0, n, 1, 1, 0, 2], [1, n, 2, 3, 1, 4], [[0, 0, 4, 1]])],
  },
  A: {
    maj: [T([n, 0, 2, 2, 2, 0], [n, 1, 3, 3, 3, 1], [[0, 1, 5, 1], [2, 2, 4, 3]])],
    min: [T([n, 0, 2, 2, 1, 0], [n, 1, 3, 4, 2, 1], [[0, 1, 5, 1]])],
    power: [T([n, 0, 2, 2, n, n], [n, 1, 3, 4, n, n])],
    dom7: [T([n, 0, 2, 0, 2, 0], [n, 1, 3, 1, 4, 1], [[0, 1, 5, 1]])],
    maj7: [T([n, 0, 2, 1, 2, 0], [n, 1, 3, 2, 4, 1], [[0, 1, 5, 1]])],
    min7: [T([n, 0, 2, 0, 1, 0], [n, 1, 3, 1, 2, 1], [[0, 1, 5, 1]])],
    m7b5: [T([n, 0, 1, 0, 1, n], [n, 1, 3, 2, 4, n])],
    dim7: [T([n, 0, 1, -1, 1, n], [n, 2, 3, 1, 4, n])],
    sus2: [T([n, 0, 2, 2, 0, 0], [n, 1, 3, 4, 1, 1], [[0, 1, 5, 1]])],
    sus4: [T([n, 0, 2, 2, 3, 0], [n, 1, 2, 3, 4, 1], [[0, 1, 5, 1]])],
    dom7sus4: [T([n, 0, 2, 0, 3, 0], [n, 1, 3, 1, 4, 1], [[0, 1, 5, 1]])],
    dim: [T([n, 0, 1, 2, 1, n], [n, 1, 2, 4, 3, n])],
    aug: [T([n, 0, -1, -2, -2, n], [n, 3, 2, 1, 1, n], [[-2, 3, 4, 1]])],
    maj6: [T([n, 0, 2, 2, 2, 2], [n, 1, 3, 3, 3, 3], [[2, 2, 5, 3]])],
    min6: [T([n, 0, 2, 2, 1, 2], [n, 1, 3, 3, 2, 4], [[2, 2, 3, 3]])],
    add9: [T([n, 0, 2, 4, 2, n], [n, 1, 2, 4, 3, n])],
    dom9: [T([n, 0, -1, 0, 0, 0], [n, 2, 1, 3, 3, 3], [[0, 3, 5, 3]])],
    min9: [T([n, 0, -2, 0, 0, 0], [n, 2, 1, 3, 3, 3], [[0, 3, 5, 3]])],
    maj9: [T([n, 0, -1, 1, 0, 0], [n, 2, 1, 4, 3, 3], [[0, 4, 5, 3]])],
  },
  D: {
    maj: [T([n, n, 0, 2, 3, 2], [n, n, 1, 2, 4, 3])],
    min: [T([n, n, 0, 2, 3, 1], [n, n, 1, 3, 4, 2])],
    power: [T([n, n, 0, 2, 3, n], [n, n, 1, 3, 4, n])],
    dom7: [T([n, n, 0, 2, 1, 2], [n, n, 1, 3, 2, 4])],
    maj7: [T([n, n, 0, 2, 2, 2], [n, n, 1, 3, 3, 3], [[2, 3, 5, 3]])],
    min7: [T([n, n, 0, 2, 1, 1], [n, n, 1, 3, 2, 2], [[1, 4, 5, 2]])],
    m7b5: [T([n, n, 0, 1, 1, 1], [n, n, 1, 2, 2, 2], [[1, 3, 5, 2]])],
    dim7: [T([n, n, 0, 1, 0, 1], [n, n, 1, 2, 1, 3], [[0, 2, 4, 1]])],
    sus2: [T([n, n, 0, 2, 3, 0], [n, n, 1, 3, 4, 1], [[0, 2, 5, 1]])],
    sus4: [T([n, n, 0, 2, 3, 3], [n, n, 1, 2, 3, 4])],
    dom7sus4: [T([n, n, 0, 2, 1, 3], [n, n, 1, 3, 2, 4])],
    aug: [T([n, n, 0, 3, 3, 2], [n, n, 1, 3, 4, 2])],
    dim: [T([n, n, 0, 1, 3, 1], [n, n, 1, 2, 4, 3])],
    maj6: [T([n, n, 0, 2, 0, 2], [n, n, 1, 3, 1, 4], [[0, 2, 4, 1]])],
    min6: [T([n, n, 0, 2, 0, 1], [n, n, 1, 3, 1, 2], [[0, 2, 4, 1]])],
  },
}
const ROOT_STRING = { E: 0, A: 1, D: 2 }

// Acordes abertos que não saem dos moldes acima (família do Dó, do Sol e outros clássicos)
const OPEN = [
  { root: 0, type: 'maj', ...T([n, 3, 2, 0, 1, 0], [n, 3, 2, 0, 1, 0]) },
  { root: 0, type: 'dom7', ...T([n, 3, 2, 3, 1, 0], [n, 3, 2, 4, 1, 0]) },
  { root: 0, type: 'maj7', ...T([n, 3, 2, 0, 0, 0], [n, 3, 2, 0, 0, 0]) },
  { root: 0, type: 'add9', ...T([n, 3, 2, 0, 3, 0], [n, 2, 1, 0, 3, 0]) },
  { root: 0, type: 'sus2', ...T([n, 3, 0, 0, 1, 3], [n, 3, 0, 0, 1, 4]) },
  { root: 0, type: 'sus4', ...T([n, 3, 3, 0, 1, 1], [n, 3, 4, 0, 1, 1], [[1, 4, 5, 1]]) },
  { root: 0, type: 'maj6', ...T([n, 3, 2, 2, 1, 0], [n, 4, 2, 3, 1, 0]) },
  { root: 7, type: 'maj', ...T([3, 2, 0, 0, 0, 3], [2, 1, 0, 0, 0, 3]) },
  { root: 7, type: 'maj', ...T([3, 2, 0, 0, 3, 3], [2, 1, 0, 0, 3, 4]) },
  { root: 7, type: 'dom7', ...T([3, 2, 0, 0, 0, 1], [3, 2, 0, 0, 0, 1]) },
  { root: 7, type: 'maj7', ...T([3, 2, 0, 0, 0, 2], [3, 2, 0, 0, 0, 1]) },
  { root: 7, type: 'maj6', ...T([3, 2, 0, 0, 0, 0], [2, 1, 0, 0, 0, 0]) },
  { root: 7, type: 'add9', ...T([3, 0, 0, 2, 0, 3], [2, 0, 0, 1, 0, 3]) },
  { root: 7, type: 'sus4', ...T([3, 3, 0, 0, 1, 3], [2, 3, 0, 0, 1, 4]) },
  { root: 11, type: 'dom7', ...T([n, 2, 1, 2, 0, 2], [n, 2, 1, 3, 0, 4]) },
  { root: 5, type: 'maj7', ...T([n, n, 3, 2, 1, 0], [n, n, 3, 2, 1, 0]) },
  { root: 5, type: 'maj', ...T([n, n, 3, 2, 1, 1], [n, n, 3, 2, 1, 1], [[1, 4, 5, 1]]) },
  { root: 4, type: 'maj7', ...T([0, 2, 1, 1, 0, 0], [0, 3, 1, 2, 0, 0]) },
  { root: 4, type: 'dom9', ...T([0, 2, 0, 1, 0, 2], [0, 2, 0, 1, 0, 3]) },
  { root: 9, type: 'maj6', ...T([n, 0, 2, 2, 2, 2], [n, 0, 1, 1, 1, 1], [[2, 2, 5, 1]]) },
]

const MAX_FRET = 15
const OPEN_MIDIS = STANDARD_GUITAR.map(noteToMidi)

// As notas (MIDI) que o desenho toca, da corda mais grave para a mais aguda
export const voicingMidis = (voicing) =>
  voicing.frets.flatMap((fret, string) => (fret === null ? [] : [OPEN_MIDIS[string] + fret]))

// A casa mais baixa apertada (0 se só tem cordas soltas): a "posição" do desenho
export const voicingPosition = (voicing) => {
  const pressed = voicing.frets.filter((f) => f !== null && f > 0)
  return pressed.length ? Math.min(...pressed) : 0
}

// O desenho toca exatamente o acorde? Só notas do acorde, a tônica no baixo, e todas as notas obrigatórias
export function isValidVoicing(voicing, rootPc, typeId) {
  const pcs = voicingMidis(voicing).map((m) => m % 12)
  if (!pcs.length || pcs[0] !== rootPc) return false
  const chord = chordPitchClasses(rootPc, typeId)
  return pcs.every((pc) => chord.includes(pc)) && requiredPitchClasses(rootPc, typeId).every((pc) => pcs.includes(pc))
}

// Molde móvel posto na casa r
function place(template, r, shape) {
  if (template.frets.some((f) => f !== null && (f + r < 0 || f + r > MAX_FRET))) return null
  const frets = template.frets.map((f) => (f === null ? null : f + r))
  // Perto da pestana (ex.: casa 0) algumas cordas ficam soltas: ali não vai dedo, e a pestana some
  let fingers = template.fingers.map((finger, i) => (frets[i] === null ? null : frets[i] === 0 ? 0 : finger))
  let barres = template.barres
    .filter(([offset]) => offset + r > 0)
    .map(([offset, from, to, finger]) => ({ fret: offset + r, from, to, finger }))
  // Se o indicador ficou sem trabalho, os outros dedos descem um número (o 2 vira 1, e assim por diante)
  const used = fingers.filter((f) => f > 0)
  const shift = used.length ? Math.min(...used) - 1 : 0
  if (shift > 0) {
    fingers = fingers.map((f) => (f > 0 ? f - shift : f))
    barres = barres.map((b) => ({ ...b, finger: b.finger - shift }))
  }
  return { frets, fingers, barres, shape }
}

// Todos os desenhos de um acorde: abertos primeiro, depois do grave para o agudo
export function chordVoicings(rootPc, typeId) {
  const found = []
  for (const open of OPEN) {
    if (open.root === rootPc && open.type === typeId) found.push({ frets: open.frets, fingers: open.fingers, barres: open.barres.map(([fret, from, to, finger]) => ({ fret, from, to, finger })), shape: 'open' })
  }
  for (const [shape, byType] of Object.entries(MOVABLE)) {
    const string = ROOT_STRING[shape]
    const base = (((rootPc - OPEN_MIDIS[string]) % 12) + 12) % 12
    for (const template of byType[typeId] ?? []) {
      for (const r of [base, base + 12]) {
        const v = place(template, r, r === 0 ? 'open' : shape)
        if (v) found.push(v)
      }
    }
  }
  const seen = new Set()
  return found
    .filter((v) => isValidVoicing(v, rootPc, typeId))
    .filter((v) => {
      const key = v.frets.join(',')
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    .sort((a, b) => (a.shape === 'open') - (b.shape === 'open') || voicingPosition(a) - voicingPosition(b))
    .sort((a, b) => (b.shape === 'open') - (a.shape === 'open'))
}

// Escolhe um desenho conforme a preferência:
// 'open' = aberto se tiver; 'E'/'A'/'D' = esse desenho se tiver; 'near' = o mais perto do anterior (troca fácil)
export function pickVoicing(voicings, preference = 'open', previous = null) {
  if (!voicings.length) return null
  const center = (v) => {
    const pressed = v.frets.filter((f) => f !== null && f > 0)
    return pressed.length ? pressed.reduce((a, b) => a + b, 0) / pressed.length : 0
  }
  if (preference === 'near' && previous) {
    const target = center(previous)
    return voicings.reduce((best, v) => (Math.abs(center(v) - target) < Math.abs(center(best) - target) ? v : best))
  }
  if (preference === 'near') return voicings.find((v) => v.shape === 'open') ?? voicings[0]
  return voicings.find((v) => v.shape === preference) ?? voicings.find((v) => v.shape === 'open') ?? voicings[0]
}

// ---------- Campo harmônico ----------
// Os acordes que nascem de cada grau da escala (empilhando terças): o "campo harmônico" do tom
export const KEY_MODES = { major: 'major', minor: 'naturalMinor' }
const TRIADS = { '4,7': 'maj', '3,7': 'min', '3,6': 'dim', '4,8': 'aug' }
const SEVENTHS = { '4,7,11': 'maj7', '4,7,10': 'dom7', '3,7,10': 'min7', '3,6,10': 'm7b5', '3,6,9': 'dim7' }
const NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII']

export function chordQuality(steps, sevenths = false) {
  const key = steps.slice(1, sevenths ? 4 : 3).join(',')
  return (sevenths ? SEVENTHS : TRIADS)[key] ?? null
}

// Número romano do grau: maiúsculo para acorde maior, minúsculo para menor e diminuto
export function romanNumeral(degree, typeId) {
  const numeral = NUMERALS[degree]
  const minor = ['min', 'dim', 'min7', 'm7b5', 'dim7', 'min6', 'min9'].includes(typeId)
  return minor ? numeral.toLowerCase() : numeral
}

// Os 7 acordes do tom. mode: 'major' ou 'minor'; sevenths: tétrades (com sétima) no lugar das tríades
export function diatonicChords(rootPc, mode = 'major', sevenths = false) {
  const scale = SCALES[KEY_MODES[mode]]
  return scale.map((_, degree) => {
    const stack = [0, 2, 4, 6].map((k) => scale[(degree + k) % 7] + (degree + k >= 7 ? 12 : 0) - scale[degree])
    const type = chordQuality(stack, sevenths)
    return { degree, root: (rootPc + scale[degree]) % 12, type, roman: romanNumeral(degree, type) }
  })
}

// ---------- Progressões ----------
// Cada passo é um grau (0 = I) ou { d: grau, type: tipo }, para quando o acorde foge do campo harmônico
// (ex.: o V maior no tom menor, que vem da menor harmônica). dominant: todos os acordes com sétima (blues).
export const PROGRESSIONS = [
  { id: 'pop', mode: 'major', steps: [0, 4, 5, 3] },
  { id: 'fifties', mode: 'major', steps: [0, 5, 3, 4] },
  { id: 'threeChords', mode: 'major', steps: [0, 3, 4, 0] },
  { id: 'sad', mode: 'major', steps: [5, 3, 0, 4] },
  { id: 'twoFiveOne', mode: 'major', steps: [1, 4, 0], sevenths: true },
  { id: 'turnaround', mode: 'major', steps: [0, 5, 1, 4] },
  { id: 'canon', mode: 'major', steps: [0, 4, 5, 2, 3, 0, 3, 4] },
  { id: 'blues', mode: 'major', steps: [0, 0, 0, 0, 3, 3, 0, 0, 4, 3, 0, 4], dominant: true },
  { id: 'minorPop', mode: 'minor', steps: [0, 5, 2, 6] },
  { id: 'minorThree', mode: 'minor', steps: [0, 3, { d: 4, type: 'maj' }, 0] },
  { id: 'andalusian', mode: 'minor', steps: [0, 6, 5, { d: 4, type: 'maj' }] },
  { id: 'minorTwoFiveOne', mode: 'minor', steps: [1, { d: 4, type: 'dom7' }, 0], sevenths: true },
]

// Os acordes de uma progressão no tom: [{ degree, root, type, roman }]
export function progressionChords(rootPc, mode, steps, { sevenths = false, dominant = false } = {}) {
  const field = diatonicChords(rootPc, mode, sevenths)
  return steps.map((step) => {
    const d = typeof step === 'number' ? step : step.d
    const chord = field[d]
    let type = typeof step === 'object' && step.type ? step.type : chord.type
    if (dominant) type = 'dom7'
    else if (sevenths && type === 'maj' && typeof step === 'object') type = 'dom7' // V maior emprestado vira V7
    return { degree: d, root: chord.root, type, roman: romanNumeral(d, type) }
  })
}

// Um desenho para cada acorde da progressão. 'near' escolhe cada um perto do anterior (trocas curtas);
// o primeiro sai aberto se der.
export function progressionVoicings(chords, preference = 'open') {
  let previous = null
  return chords.map(({ root, type }) => {
    const voicing = pickVoicing(chordVoicings(root, type), preference, previous)
    previous = voicing
    return voicing
  })
}

// ---------- Treino ----------
// Opções do "que acorde é esse?": a resposta e outras parecidas (mesma tônica com outro tipo, mesmo tipo
// com outra tônica). Nunca a mesma tônica a 3 casas num diminuto com sétima (seria o mesmo acorde).
export function chordChoices(answer, types, count = 4, rand = Math.random) {
  const shuffle = (list) => {
    const out = [...list]
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1))
      ;[out[i], out[j]] = [out[j], out[i]]
    }
    return out
  }
  const sameRoot = types.filter((type) => type !== answer.type).map((type) => ({ root: answer.root, type }))
  const sameType = [-2, -1, 1, 2, 5, 7].map((d) => ({ root: (answer.root + d + 12) % 12, type: answer.type }))
  // Metade de cada lado, quando der: assim a pessoa precisa olhar a tônica e o desenho
  const picked = [...shuffle(sameRoot).slice(0, Math.ceil((count - 1) / 2)), ...shuffle(sameType)]
  const seen = new Set([`${answer.root}-${answer.type}`])
  const others = []
  for (const c of [...picked, ...shuffle(sameRoot)]) {
    const key = `${c.root}-${c.type}`
    if (others.length < count - 1 && !seen.has(key)) {
      seen.add(key)
      others.push(c)
    }
  }
  return shuffle([answer, ...others])
}

// Os acordes que o "que acorde é esse?" pode mostrar: cada tônica de cada tipo escolhido que tenha
// um desenho do jeito pedido ('open' = só abertos, 'movable' = só com pestana/móveis, 'all' = todos)
export function quizPool(types, shapes = 'open') {
  const pool = []
  for (const type of types) {
    for (let root = 0; root < 12; root++) {
      const voicings = chordVoicings(root, type).filter((v) =>
        shapes === 'open' ? v.shape === 'open' : shapes === 'movable' ? v.shape !== 'open' : true,
      )
      if (voicings.length) pool.push({ root, type, voicings })
    }
  }
  return pool
}
