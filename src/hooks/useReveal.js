import { useLayoutEffect } from 'react'

// Faz os elementos com data-reveal aparecerem suavemente quando entram na tela.
// Com "menos movimento" ligado (ou sem IntersectionObserver), não faz nada e tudo já aparece.
export default function useReveal(rootRef) {
  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root || !('IntersectionObserver' in window)) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.dataset.reveal = 'in'
            observer.unobserve(entry.target)
          }
        }
      },
      { threshold: 0.15, rootMargin: '0px 0px -6% 0px' },
    )

    root.querySelectorAll('[data-reveal]').forEach((el, i) => {
      el.dataset.reveal = 'armed' // esconde antes de pintar (layout effect), sem piscar
      el.style.setProperty('--reveal-delay', `${(i % 3) * 90}ms`)
      observer.observe(el)
    })
    return () => observer.disconnect()
  }, [rootRef])
}
