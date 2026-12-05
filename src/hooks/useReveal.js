import { useLayoutEffect } from 'react'

// Faz os elementos com data-reveal (dentro de rootRef) aparecerem quando entram na tela.
// data-reveal="armed" = escondido esperando; "in" = já apareceu (as animações estão em motion.css).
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
      { threshold: 0.2, rootMargin: '0px 0px -8% 0px' },
    )

    root.querySelectorAll('[data-reveal]').forEach((el) => {
      if (el.dataset.reveal === 'in') return // já apareceu antes
      el.dataset.reveal = 'armed' // esconde antes de pintar (layout effect), sem piscar
      observer.observe(el)
    })
    return () => observer.disconnect()
  }, [rootRef])
}
