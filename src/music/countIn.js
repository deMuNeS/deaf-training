// Contagem antes de tocar junto: cliques no andamento escolhido (para sentir o tempo antes de começar),
// mas durando sempre de minSec a maxSec segundos. Num andamento rápido vêm mais cliques; num lento, menos.
// Se der, a contagem fecha compassos inteiros (bar tempos), como a contagem de uma banda.
export function countInBeats(bpm, { minSec = 3, maxSec = 5, bar = 4 } = {}) {
  const beat = 60 / bpm
  const needed = Math.max(2, Math.ceil(minSec / beat - 1e-9)) // o mínimo de cliques para chegar a minSec
  const whole = Math.ceil(needed / bar) * bar
  return whole * beat <= maxSec + 1e-9 ? whole : needed
}

// Quantos segundos faltam para a primeira nota, arredondado para cima (o que a tela mostra: 3, 2, 1),
// sabendo quantos cliques de contagem ainda faltam (contando o que está tocando agora)
export function countInSeconds(beatsLeft, bpm) {
  return Math.max(1, Math.ceil((beatsLeft * 60) / bpm - 0.05))
}
