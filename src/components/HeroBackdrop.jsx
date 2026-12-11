import { useEffect, useRef } from 'react'
import p1 from '../assets/hero/predio-1.png'
import p2 from '../assets/hero/predio-2.png'
import p3 from '../assets/hero/predio-3.png'
import p4 from '../assets/hero/predio-4.png'
import p5 from '../assets/hero/predio-5.png'

// Prédios em pixel art (344×192, fundo transparente), ampliados sempre em números inteiros (2×, 3×, 4×)
// para os pixels ficarem nítidos. x = centro do prédio em % da largura: no celular e no computador (xd).
// flip = espelhado, para a mesma imagem parecer outro prédio (nunca o predio-5, que tem letreiro).
const FAR = [
  { src: p4, x: 22, xd: 46 },
  { src: p2, x: 52, xd: 64, flip: true },
  { src: p1, x: 84, xd: 84, flip: true },
  { src: p3, x: 118, xd: 103 },
]
const NEAR = [
  { src: p3, x: 6, xd: 60 },
  { src: p5, x: 50, xd: 77 },
  { src: p1, x: 96, xd: 95 },
]

function Building({ b, depth }) {
  return (
    <img
      className={`bldg bldg--${depth}`}
      src={b.src}
      alt=""
      width="344"
      height="192"
      decoding="async"
      draggable="false"
      data-flip={b.flip || undefined}
      style={{ '--x': b.x, '--xd': b.xd }}
    />
  )
}

export default function HeroBackdrop() {
  const rootRef = useRef(null)

  // Parallax: as camadas se mexem um pouco com o mouse e com a rolagem.
  // Só escreve variáveis CSS (--px, --py, --sy); quem move é o CSS. Desligado com "menos movimento".
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const el = rootRef.current
    const target = { x: 0, y: 0 }
    const current = { x: 0, y: 0 }
    let scrollY = 0
    let frame = 0

    const render = () => {
      current.x += (target.x - current.x) * 0.08
      current.y += (target.y - current.y) * 0.08
      el.style.setProperty('--px', current.x.toFixed(3))
      el.style.setProperty('--py', current.y.toFixed(3))
      el.style.setProperty('--sy', scrollY.toFixed(1))
      const moving = Math.abs(target.x - current.x) > 0.002 || Math.abs(target.y - current.y) > 0.002
      frame = moving ? requestAnimationFrame(render) : 0
    }
    const kick = () => {
      if (!frame) frame = requestAnimationFrame(render)
    }
    const onMove = (e) => {
      target.x = (e.clientX / window.innerWidth - 0.5) * 2
      target.y = (e.clientY / window.innerHeight - 0.5) * 2
      kick()
    }
    const onScroll = () => {
      scrollY = Math.min(window.scrollY, window.innerHeight)
      kick()
    }

    if (window.matchMedia('(pointer: fine)').matches) window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(frame)
    }
  }, [])

  return (
    <div className="backdrop" ref={rootRef} aria-hidden="true">
      <div className="backdrop__sky" />
      <div className="layer layer--far">
        {FAR.map((b, i) => (
          <Building key={i} b={b} depth="far" />
        ))}
      </div>
      {/* Névoa entre as duas fileiras: empurra a de trás para longe */}
      <div className="backdrop__haze" />
      <div className="layer layer--near">
        {NEAR.map((b, i) => (
          <Building key={i} b={b} depth="near" />
        ))}
      </div>
    </div>
  )
}
