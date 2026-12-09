import Lenis from 'lenis'
import 'lenis/dist/lenis.css'

// Rolagem suave (Lenis), igual ao teaser. Só no mouse/trackpad: no toque o celular usa a rolagem nativa.
// Quem pediu "menos movimento" fica com a rolagem normal.
let lenis = null

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function startSmoothScroll() {
  if (lenis || reducedMotion()) return () => {}
  lenis = new Lenis({ autoRaf: true })
  return () => {
    lenis?.destroy()
    lenis = null
  }
}

// Rola até um elemento (offset negativo = para um pouco antes, ex.: altura do cabeçalho fixo)
export function scrollToElement(el, offset = 0) {
  if (lenis) {
    lenis.scrollTo(el, { offset })
    return
  }
  const top = el.getBoundingClientRect().top + window.scrollY + offset
  window.scrollTo({ top, behavior: reducedMotion() ? 'auto' : 'smooth' })
}

// Rola até uma altura da página (em px). duration (segundos): mais curto para acompanhar algo que se move
export function scrollToY(y, { duration } = {}) {
  const top = Math.max(0, y)
  if (lenis) {
    lenis.scrollTo(top, duration ? { duration } : undefined)
    return
  }
  window.scrollTo({ top, behavior: reducedMotion() ? 'auto' : 'smooth' })
}

// Volta ao topo na hora, sem animação (ao trocar de página)
export function jumpToTop() {
  if (lenis) lenis.scrollTo(0, { immediate: true, force: true })
  else window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
}
