// Treino de ouvido: "que nota é essa?". Funções puras, sem som e sem React.
//
// Baseado em pesquisa com adultos aprendendo a reconhecer notas (Van Hedger e outros, 2019;
// Wong e outros, 2025):
// - poucas notas no começo, e uma nota nova só entra quando as anteriores estão firmes
//   (aqui: 90% de acerto nas últimas 20 respostas, o mesmo critério de 90% do estudo de 2025);
// - a mesma nota aparece em oitavas diferentes, para a pessoa aprender o "jeito" da nota
//   (a classe da nota) e não só se ela é grave ou aguda.

// Ordem em que as notas entram: Dó, Sol e Mi (o acorde de Dó, fáceis de separar), depois as outras
// naturais, depois os sustenidos/bemóis
export const EAR_ORDER = [0, 7, 4, 9, 2, 5, 11, 6, 10, 3, 1, 8]
export const START_COUNT = 3
export const UNLOCK = { window: 20, accuracy: 0.9 }
// Faixa das perguntas: do Mi grave do violão (E2) ao Si da 1ª corda (B4); cada nota aparece em 2 ou 3 oitavas
export const EAR_RANGE = { low: 40, high: 71 }

// As notas em jogo, em ordem cromática (como os botões aparecem)
export function notesInPlay(count) {
  return EAR_ORDER.slice(0, Math.min(12, Math.max(1, count))).sort((a, b) => a - b)
}

// A próxima nota que vai entrar (ou null se já estão todas)
export const nextNote = (count) => (count < 12 ? EAR_ORDER[count] : null)

// Pode entrar uma nota nova? recent = acertos (true/false) desde a última nota nova, do mais antigo ao mais novo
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

// Sorteia a próxima pergunta (um número MIDI).
// weights: peso de cada nota (notas mais fracas saem mais); prev: a pergunta anterior, que não se repete;
// rand: função de 0 a 1 (Math.random, ou uma fixa nos testes)
export function pickQuestion({ pcs, weights = {}, prev = null, rand = Math.random, range = EAR_RANGE }) {
  const options = prev != null && pcs.length > 1 ? pcs.filter((pc) => pc !== prev % 12) : pcs
  const total = options.reduce((sum, pc) => sum + (weights[pc] ?? 1), 0)
  let r = rand() * total
  let pc = options[options.length - 1]
  for (const option of options) {
    r -= weights[option] ?? 1
    if (r < 0) {
      pc = option
      break
    }
  }
  const heights = midisOf(pc, range)
  return heights[Math.min(heights.length - 1, Math.floor(rand() * heights.length))]
}
