import { scrollToY } from './smoothScroll.js'

// Tocar junto no celular: o braço fica em pé e é mais alto que a tela. Estas funções levam a tela
// até as casas que a pessoa tem que ver (no começo) e seguem a nota acesa (enquanto toca).

const MARGIN = 12

// O pedaço da tela que dá para ver: abaixo do cabeçalho fixo e acima da barra de abas do celular
function visibleArea() {
  const top = (document.querySelector('.header')?.offsetHeight ?? 0) + MARGIN
  const tabbar = document.querySelector('.tabbar')
  const tabTop = tabbar?.getClientRects().length ? tabbar.getBoundingClientRect().top : window.innerHeight
  const bottom = Math.min(window.innerHeight, tabTop) - MARGIN
  return { top, bottom, room: bottom - top }
}

// Retângulo que cobre todos os elementos
function unionRect(els) {
  let top = Infinity
  let bottom = -Infinity
  for (const el of els) {
    const r = el.getBoundingClientRect()
    top = Math.min(top, r.top)
    bottom = Math.max(bottom, r.bottom)
  }
  return { top, bottom, height: bottom - top }
}

// Rola para que o retângulo fique no meio da parte visível (ou, se não couber, comece no topo dela).
// edge: fração da parte visível, perto das bordas, que já conta como "saindo" (para rolar antes de sumir)
function bringIntoView(box, { edge = 0, duration } = {}) {
  const { top, bottom, room } = visibleArea()
  if (box.top >= top + room * edge && box.bottom <= bottom - room * edge) return // já está na tela
  const offset = box.height <= room ? box.top - top - (room - box.height) / 2 : box.top - top
  scrollToY(window.scrollY + offset, { duration })
}

// Ao começar a tocar: as casas do exercício (as apagadas, fora do desenho, não contam)
export function showMarks(board) {
  if (!board) return
  const marks = board.querySelectorAll('.fretboard__mark:not(.fretboard__mark--dim)')
  bringIntoView(marks.length ? unionRect(marks) : board.getBoundingClientRect())
}

// Enquanto toca: se a nota acesa chegou perto da borda, rola (rápido) até ela ficar no meio
export function followMark(board) {
  const mark = board?.querySelector('.fretboard__mark--play, .fretboard__mark--correct')
  if (mark) bringIntoView(unionRect([mark]), { edge: 0.15, duration: 0.35 })
}
