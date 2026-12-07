// Treino de ouvido: funções puras, sem som e sem React.
//
// Baseado em pesquisa com adultos aprendendo a reconhecer notas (Van Hedger e outros, 2019;
// Wong e outros, 2025):
// - poucos itens no começo, e um item novo só entra quando os anteriores estão firmes
//   (aqui: 90% de acerto nas últimas 20 respostas, o mesmo critério de 90% do estudo de 2025);
// - a mesma nota aparece em oitavas diferentes, para a pessoa aprender o "jeito" da nota
//   (a classe da nota) e não só se ela é grave ou aguda.
// Vale para todos os exercícios: notas, intervalos e acordes (cada um com a sua ordem de entrada).

// Ordem em que as notas entram: Dó, Sol e Mi (o acorde de Dó, fáceis de separar), depois as outras
// naturais, depois os sustenidos/bemóis
export const EAR_ORDER = [0, 7, 4, 9, 2, 5, 11, 6, 10, 3, 1, 8]
export const START_COUNT = 3
export const UNLOCK = { window: 20, accuracy: 0.9 }
// Faixa das perguntas: do Mi grave do violão (E2) ao Si da 1ª corda (B4); cada nota aparece em 2 ou 3 oitavas
export const EAR_RANGE = { low: 40, high: 71 }

// Os itens liberados de uma lista em ordem de entrada (notas, intervalos, acordes…)
export const inPlay = (order, count) => order.slice(0, Math.min(order.length, Math.max(1, count)))
// O próximo item que vai entrar (ou null se já estão todos)
export const nextItem = (order, count) => (count < order.length ? order[count] : null)

// As notas em jogo, em ordem cromática (como os botões aparecem)
export const notesInPlay = (count) => inPlay(EAR_ORDER, count).sort((a, b) => a - b)
export const nextNote = (count) => nextItem(EAR_ORDER, count)

// Pode entrar um item novo? recent = acertos (true/false) desde o último item novo, do mais antigo ao mais novo
export function canUnlock(recent) {
  if (recent.length < UNLOCK.window) return false
  const last = recent.slice(-UNLOCK.window)
  return last.filter(Boolean).length / UNLOCK.window >= UNLOCK.accuracy
}

// Todas as alturas (MIDI) de uma nota dentro da faixa
export function midisOf(pc, range = EAR_RANGE) {
  const out = []
  for (let m = range.low; m <= range.high; m++) if (m % 12 === pc) out.push(m)
  return out
}

// Sorteia um item. weights: peso de cada item (os mais fracos saem mais);
// prev: o item anterior, que não se repete; rand: função de 0 a 1 (Math.random, ou uma fixa nos testes)
export function pickItem({ items, weights = {}, prev = null, rand = Math.random }) {
  const options = prev != null && items.length > 1 ? items.filter((item) => item !== prev) : items
  const total = options.reduce((sum, item) => sum + (weights[item] ?? 1), 0)
  let r = rand() * total
  for (const option of options) {
    r -= weights[option] ?? 1
    if (r < 0) return option
  }
  return options[options.length - 1]
}

// Sorteia a altura (MIDI) de uma nota, numa oitava qualquer da faixa
export function pickHeight(pc, rand = Math.random, range = EAR_RANGE) {
  const heights = midisOf(pc, range)
  return heights[Math.min(heights.length - 1, Math.floor(rand() * heights.length))]
}

// Sorteia a próxima pergunta do "que nota é essa?" (um número MIDI); prev é o MIDI anterior
export function pickQuestion({ pcs, weights = {}, prev = null, rand = Math.random, range = EAR_RANGE }) {
  const pc = pickItem({ items: pcs, weights, prev: prev != null ? prev % 12 : null, rand })
  return pickHeight(pc, rand, range)
}

// ---------- Intervalos ----------
// Um intervalo é a distância entre duas notas, em semitons (= casas no violão: 7 casas = 5ª justa).
export const INTERVALS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
// Ordem de entrada: 5ª justa, 3ª maior e oitava (bem diferentes entre si), depois os outros
export const INTERVAL_ORDER = [7, 4, 12, 3, 5, 2, 9, 1, 8, 10, 11, 6]
export const INTERVAL_DIRECTIONS = ['up', 'down', 'together', 'mixed']
// Nota de baixo entre A2 e E4, para a de cima (até uma oitava acima) caber nas gravações do violão
export const INTERVAL_RANGE = { low: 45, high: 76 }

// As notas de um intervalo: { dir, notes } para o playNotes. dir 'together' = as duas juntas;
// 'mixed' sorteia subindo, descendo ou juntas. low: a nota de baixo (sorteada se não vier)
export function intervalNotes(semitones, direction, rand = Math.random, low = null) {
  const span = INTERVAL_RANGE.high - 12 - INTERVAL_RANGE.low + 1
  const bottom = low ?? INTERVAL_RANGE.low + Math.floor(rand() * span)
  const dir = direction === 'mixed' ? ['up', 'down', 'together'][Math.floor(rand() * 3)] : direction
  const top = bottom + semitones
  const notes = dir === 'up' ? [bottom, top] : dir === 'down' ? [top, bottom] : [[bottom, top]]
  return { dir, low: bottom, notes }
}

// ---------- Acordes ----------
// Cada tipo de acorde: as distâncias de cada nota até a tônica, em semitons
export const CHORDS = {
  maj: [0, 4, 7],
  min: [0, 3, 7],
  dim: [0, 3, 6],
  aug: [0, 4, 8],
  sus4: [0, 5, 7],
  sus2: [0, 2, 7],
  dom7: [0, 4, 7, 10],
  maj7: [0, 4, 7, 11],
  min7: [0, 3, 7, 10],
}
// Ordem de entrada: maior e menor primeiro (a diferença mais importante), depois os outros
export const CHORD_ORDER = ['maj', 'min', 'dim', 'aug', 'sus4', 'sus2', 'dom7', 'maj7', 'min7']
export const CHORD_START = 2
// Tônica entre A2 e A3: o acorde soa cheio, sem ficar embolado no grave
export const CHORD_ROOTS = { low: 45, high: 57 }

export const chordNotes = (id, root) => CHORDS[id].map((i) => root + i)
export const pickRoot = (rand = Math.random) =>
  CHORD_ROOTS.low + Math.floor(rand() * (CHORD_ROOTS.high - CHORD_ROOTS.low + 1))

// ---------- Melodia ----------
// Frases curtas em Dó maior para a pessoa repetir. Sempre começam num Dó (C3 ou C4)
// e andam por graus vizinhos (1 ou 2 notas da escala), como as melodias simples costumam andar.
export const MELODY_SCALE = [0, 2, 4, 5, 7, 9, 11] // Dó maior
export const MELODY_LENGTHS = [2, 3, 4, 5]
const MELODY_LOW = 48 // C3 (grau 0); o grau 11 é o G4
const MELODY_TOP_DEGREE = 11

const degreeToMidi = (d) => MELODY_LOW + 12 * Math.floor(d / 7) + MELODY_SCALE[d % 7]

export function makeMelody(length, rand = Math.random) {
  let degree = rand() < 0.5 ? 0 : 7
  const degrees = [degree]
  while (degrees.length < length) {
    const steps = [-2, -1, 1, 2].filter((s) => degree + s >= 0 && degree + s <= MELODY_TOP_DEGREE)
    degree += steps[Math.floor(rand() * steps.length)]
    degrees.push(degree)
  }
  return degrees.map(degreeToMidi)
}
