import { midiAt, STANDARD_GUITAR } from './fretboard.js'

// Exercícios de técnica: listas de casas { string, fret, finger, midi, legato } a partir de uma casa
// de partida, com um dedo por casa (indicador na casa de partida). Cordas: 0 = 6ª (Mi grave) … 5 = 1ª.
// Todos têm 40 a 64 notas (múltiplos de 4), para o clique cair sempre no mesmo lugar ao repetir.

export const EXERCISES = ['chromatic', 'spider', 'skip', 'legato', 'picking']
// Ordens dos dedos (começando pelo indicador); descendo, a ordem vira ao contrário (4321…)
export const FINGER_ORDERS = ['1234', '1324', '1243', '1342', '1423', '1432']
// Pares de dedos dos ligados (martelo e puxada)
export const LEGATO_PAIRS = ['12', '13', '14', '23', '24', '34']
export const START_FRETS = Array.from({ length: 12 }, (_, i) => i + 1) // casa de partida: 1 a 12

const UP = [0, 1, 2, 3, 4, 5]
const DOWN = [5, 4, 3, 2, 1, 0]
const digits = (text) => [...text].map(Number)

function cell(open, string, fret, finger, legato = false) {
  return { string, fret, finger, legato, midi: midiAt(open, string, fret) }
}

// Os 4 dedos em cada corda, um por casa: sobe da 6ª à 1ª e volta com a ordem ao contrário
function chromatic(open, start, order, strings = UP, back = DOWN) {
  const up = digits(order)
  const down = [...up].reverse()
  return [
    ...strings.flatMap((s) => up.map((f) => cell(open, s, start + f - 1, f))),
    ...back.flatMap((s) => down.map((f) => cell(open, s, start + f - 1, f))),
  ]
}

// Aranha: indicador e anelar numa corda, médio e mínimo na de cima, trocando de corda a cada nota
function spider(open, start) {
  const pairs = [0, 1, 2, 3, 4]
  const up = pairs.flatMap((s) => [cell(open, s, start, 1), cell(open, s + 1, start + 1, 2), cell(open, s, start + 2, 3), cell(open, s + 1, start + 3, 4)])
  const down = [...pairs].reverse().flatMap((s) => [cell(open, s + 1, start + 3, 4), cell(open, s, start + 2, 3), cell(open, s + 1, start + 1, 2), cell(open, s, start, 1)])
  return [...up, ...down]
}

// Pular cordas: o cromático saltando uma corda (6ª, 4ª, 5ª, 3ª…)
const SKIP_UP = [0, 2, 1, 3, 2, 4, 3, 5]
const SKIP_DOWN = [5, 3, 4, 2, 3, 1, 2, 0]

// Ligados: dois dedos na mesma corda, alternando; só a primeira nota de cada corda usa a palheta
function legato(open, start, pair) {
  const [a, b] = digits(pair)
  return UP.flatMap((s) => Array.from({ length: 8 }, (_, i) => cell(open, s, start + (i % 2 ? b : a) - 1, i % 2 ? b : a, i > 0)))
}

// Palhetada alternada: cada casa duas vezes (para baixo e para cima), um dedo por casa, da 6ª à 1ª
function picking(open, start) {
  return UP.flatMap((s) => [1, 1, 2, 2, 3, 3, 4, 4].map((f) => cell(open, s, start + f - 1, f)))
}

// As casas de um exercício. options: { start, order, pair }
export function exerciseCells(id, { start = 5, order = '1234', pair = '12' } = {}, open = STANDARD_GUITAR) {
  if (id === 'chromatic') return chromatic(open, start, order)
  if (id === 'spider') return spider(open, start)
  if (id === 'skip') return chromatic(open, start, '1234', SKIP_UP, SKIP_DOWN)
  if (id === 'legato') return legato(open, start, pair)
  if (id === 'picking') return picking(open, start)
  throw new Error(`exercício desconhecido: ${id}`)
}

// Item da medição de cada exercício (a ordem dos dedos e o par dos ligados contam como itens separados)
export function exerciseKey(id, { order = '1234', pair = '12' } = {}) {
  if (id === 'chromatic') return `ex-chromatic-${order}`
  if (id === 'legato') return `ex-legato-${pair}`
  return `ex-${id}`
}

// Todos os itens de exercício da medição de Técnica (15)
export const EXERCISE_DOMAIN = [
  ...FINGER_ORDERS.map((order) => exerciseKey('chromatic', { order })),
  exerciseKey('spider'),
  exerciseKey('skip'),
  ...LEGATO_PAIRS.map((pair) => exerciseKey('legato', { pair })),
  exerciseKey('picking'),
]

// Escada de velocidade (o método mais citado: subir de pouco em pouco só quando sai limpo).
// state: { bpm, clean, misses }. Depois de `cleanPasses` voltas limpas seguidas, sobe `step` BPM;
// depois de 2 voltas ruins seguidas, desce `step`. Devolve o estado novo e o que mudou.
export function nextTempo(state, passClean, { step, cleanPasses, min, max }) {
  if (passClean) {
    const clean = state.clean + 1
    if (clean >= cleanPasses && state.bpm + step <= max) return { bpm: state.bpm + step, clean: 0, misses: 0, change: 'up' }
    return { ...state, clean, misses: 0, change: null }
  }
  const misses = state.misses + 1
  if (misses >= 2 && state.bpm - step >= min) return { bpm: state.bpm - step, clean: 0, misses: 0, change: 'down' }
  return { ...state, clean: 0, misses, change: null }
}

// Recorde limpo de um exercício: guarda o mais rápido em notas por minuto
export const notesPerMinute = ({ bpm, perBeat }) => bpm * perBeat
export function betterRecord(old, attempt) {
  return !old || notesPerMinute(attempt) > notesPerMinute(old) ? attempt : old
}

// Rotina do dia: 6 exercícios curtos (aquecimento de ~12 min). A ordem dos dedos e o par dos ligados
// mudam a cada dia, para variar (variar a prática ajuda a fixar)
export function dailyRoutine(day) {
  const n = Math.abs(Math.trunc(day))
  return [
    { exercise: 'chromatic', order: '1234' },
    { exercise: 'chromatic', order: FINGER_ORDERS[1 + (n % (FINGER_ORDERS.length - 1))] },
    { exercise: 'spider' },
    { exercise: 'skip' },
    { exercise: 'legato', pair: LEGATO_PAIRS[n % LEGATO_PAIRS.length] },
    { exercise: 'picking' },
  ]
}

// Andamento da rotina: 80% do recorde limpo (tocar abaixo do limite, relaxado), nunca abaixo do mínimo
export function routineBpm(record, perBeat, { fallback, min }) {
  if (!record) return fallback
  const bpm = Math.round((0.8 * notesPerMinute(record)) / perBeat)
  return Math.max(min, bpm)
}
