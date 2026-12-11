import { useEffect, useRef } from 'react'

// Fundo do hero: manchas de cor (âmbar e ciano, como na seção de baixo) que flutuam devagar,
// e uma luz que segue o mouse com um pouco de atraso. Parado se a pessoa pediu menos movimento.
export default function HeroGlow() {
  const ref = useRef(null)

  useEffect(() => {
    const glow = ref.current
    const hero = glow?.parentElement
    if (!glow || !hero) return
    const still = () =>
      window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'reduce'

    // Posição da luz em 0..1 do hero; a luz anda um pedaço do caminho por quadro (fica "atrasada")
    let x = 0.5
    let y = 0.45
    let targetX = x
    let targetY = y
    let frame = 0
    const step = () => {
      x += (targetX - x) * 0.07
      y += (targetY - y) * 0.07
      glow.style.setProperty('--mx', x.toFixed(4))
      glow.style.setProperty('--my', y.toFixed(4))
      frame = Math.abs(targetX - x) + Math.abs(targetY - y) > 0.0005 ? requestAnimationFrame(step) : 0
    }
    const onMove = (e) => {
      if (e.pointerType !== 'mouse' || still()) return
      const box = hero.getBoundingClientRect()
      targetX = (e.clientX - box.left) / box.width
      targetY = (e.clientY - box.top) / box.height
      glow.dataset.follow = ''
      if (!frame) frame = requestAnimationFrame(step)
    }
    const onLeave = () => delete glow.dataset.follow

    hero.addEventListener('pointermove', onMove)
    hero.addEventListener('pointerleave', onLeave)
    return () => {
      hero.removeEventListener('pointermove', onMove)
      hero.removeEventListener('pointerleave', onLeave)
      cancelAnimationFrame(frame)
    }
  }, [])

  return (
    <div className="hero__glow" ref={ref} aria-hidden="true">
      <span className="hero__blob hero__blob--warm" />
      <span className="hero__blob hero__blob--cool" />
      <span className="hero__blob hero__blob--low" />
      <span className="hero__blob hero__blob--mouse" />
    </div>
  )
}
