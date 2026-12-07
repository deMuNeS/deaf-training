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
