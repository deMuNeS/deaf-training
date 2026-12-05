import { useEffect, useMemo, useRef, useState } from 'react'
import { COLORS } from '../config.js'
import { BASE_Y, FOCUS_X, SCENE_H, SCENE_W, buildScene } from './heroScene.js'

const FAR = '#0f1b26'
// Primeiro plano na mesma cor do fundo da página: os telhados "viram" a seção de baixo, sem emenda
const NEAR = COLORS.bg

// Enquadramento: mostra a cena inteira em telas largas e, em telas estreitas (celular em pé),
// recorta ao redor da torre principal. Sempre alinhado ao chão.
function viewBoxFor(width, height) {
  const aspect = width / height
  const sceneAspect = SCENE_W / SCENE_H
  const vw = aspect >= sceneAspect ? SCENE_W : SCENE_H * aspect
  const vh = aspect >= sceneAspect ? SCENE_W / aspect : SCENE_H
  const x0 = Math.min(Math.max(FOCUS_X - vw / 2, 0), SCENE_W - vw)
  return `${x0.toFixed(1)} ${(SCENE_H - vh).toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`
}

// Dirigível: silhueta com luz âmbar por baixo e um facho de luz
function Airship({ x, y, scale = 1, flip = false, beam = true, className }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -scale : scale} ${scale})`}>
      <g className={`airship ${className}`}>
        {beam && <path d="M-4 26 L-150 360 L-30 372 Z" fill="url(#hs-beam)" />}
        <path d="M-68 -6 L-98 -32 L-86 0 L-98 30 L-68 8Z" fill="#0a1017" />
        <ellipse rx="74" ry="25" fill="#0a1017" />
        <path d="M-60 12 Q0 38 60 12" fill="none" stroke={COLORS.accentLight} strokeOpacity="0.55" strokeWidth="1.6" />
        <rect x="-15" y="22" width="30" height="10" rx="3" fill="#0a1017" />
        <path d="M-9 27h1M-3 27h1M3 27h1M9 27h1" stroke={COLORS.accentLight} strokeWidth="3" strokeLinecap="round" />
      </g>
    </g>
  )
}

export default function HeroBackdrop() {
  const rootRef = useRef(null)
  const scene = useMemo(buildScene, [])
  const [viewBox, setViewBox] = useState(`0 0 ${SCENE_W} ${SCENE_H}`)

  // O enquadramento acompanha o tamanho da tela
  useEffect(() => {
    const el = rootRef.current
    const update = () => {
      const { width, height } = el.getBoundingClientRect()
      if (width && height) setViewBox(viewBoxFor(width, height))
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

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

  const { stars, farPath, stripCore, stripGlow, midPath, windows, roofs } = scene

  return (
    <div className="backdrop" ref={rootRef} aria-hidden="true">
      <svg viewBox={viewBox} preserveAspectRatio="xMidYMax slice" focusable="false">
        <defs>
          <linearGradient id="hs-sky" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={SCENE_H}>
            <stop offset="0" stopColor="#03050a" />
            <stop offset="0.28" stopColor="#080d16" />
            <stop offset="0.5" stopColor="#10202d" />
            <stop offset="0.68" stopColor="#25444d" />
            <stop offset="0.82" stopColor="#5a4532" />
            <stop offset="1" stopColor="#3a2616" />
          </linearGradient>
          <linearGradient id="hs-far" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#1b3040" />
            <stop offset="1" stopColor="#0f1923" />
          </linearGradient>
          <linearGradient id="hs-mid" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#0c141d" />
            <stop offset="1" stopColor="#070b10" />
          </linearGradient>
          <linearGradient id="hs-beam" gradientUnits="userSpaceOnUse" x1="0" y1="26" x2="0" y2="372">
            <stop offset="0" stopColor={COLORS.accentLight} stopOpacity="0.5" />
            <stop offset="1" stopColor={COLORS.accentLight} stopOpacity="0" />
          </linearGradient>
          <radialGradient id="hs-city-glow">
            <stop offset="0" stopColor={COLORS.accentLight} stopOpacity="0.8" />
            <stop offset="0.45" stopColor={COLORS.accent} stopOpacity="0.38" />
            <stop offset="1" stopColor={COLORS.accent} stopOpacity="0" />
          </radialGradient>
          <radialGradient id="hs-teal-glow">
            <stop offset="0" stopColor={COLORS.primary} stopOpacity="0.38" />
            <stop offset="1" stopColor={COLORS.primary} stopOpacity="0" />
          </radialGradient>
          <radialGradient id="hs-smoke-cool">
            <stop offset="0" stopColor="#6fb4bc" stopOpacity="0.26" />
            <stop offset="1" stopColor="#6fb4bc" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="hs-smoke-warm">
            <stop offset="0" stopColor={COLORS.accentLight} stopOpacity="0.34" />
            <stop offset="1" stopColor={COLORS.accentLight} stopOpacity="0" />
          </radialGradient>
          <radialGradient id="hs-smoke-dark">
            <stop offset="0" stopColor="#05070b" stopOpacity="0.8" />
            <stop offset="1" stopColor="#05070b" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Céu e brilho da cidade */}
        <rect x="-300" y="-500" width="2200" height="1800" fill="url(#hs-sky)" />
        <ellipse cx="780" cy="760" rx="980" ry="400" fill="url(#hs-city-glow)" />
        <ellipse cx={FOCUS_X} cy="430" rx="380" ry="430" fill="url(#hs-teal-glow)" />

        {/* Estrelas */}
        <g className="layer layer--stars">
          {stars.map((s, i) => (
            <rect
              key={i}
              x={s.x}
              y={s.y}
              width={s.size}
              height={s.size}
              fill={COLORS.text}
              opacity={s.opacity}
              className={s.twinkle ? 'twinkle' : undefined}
              style={s.twinkle ? { animationDelay: `${s.delay}s`, animationDuration: `${s.duration}s` } : undefined}
            />
          ))}
          {/* Pássaros ao longe */}
          <g className="birds" fill="none" stroke={COLORS.text} strokeOpacity="0.55" strokeWidth="1.3" strokeLinecap="round">
            <path d="M470 150q4-5 8 0q4-5 8 0" />
            <path d="M505 128q4-5 8 0q4-5 8 0" />
            <path d="M540 160q3-4 6 0q3-4 6 0" />
            <path d="M590 138q3-4 6 0q3-4 6 0" />
          </g>
        </g>

        {/* Fumaça de trás */}
        <g className="layer layer--far">
          <ellipse className="smoke smoke--a" cx="900" cy="470" rx="470" ry="130" fill="url(#hs-smoke-cool)" />
          <ellipse className="smoke smoke--b" cx="260" cy="420" rx="400" ry="110" fill="url(#hs-smoke-cool)" />
          <ellipse className="smoke smoke--c" cx="1450" cy="500" rx="400" ry="120" fill="url(#hs-smoke-cool)" />
        </g>

        {/* Prédios do fundo, torre principal e ponte */}
        <g className="layer layer--far">
          <path d={farPath} fill="url(#hs-far)" />
          <path d={stripGlow} fill={COLORS.primary} opacity="0.16" />
          <path d={stripCore} fill={COLORS.primary} opacity="0.85" />

          {/* Ponte entre a torre da esquerda e a torre principal */}
          <rect x="736" y="556" width="298" height="8" fill={FAR} />
          <path
            d="M736 740Q773 440 810 740M810 740Q847 440 885 740M885 740Q922 440 960 740M960 740Q997 440 1034 740"
            fill="none"
            stroke={FAR}
            strokeWidth="6"
          />
          <path d="M744 552H1030" stroke={COLORS.primary} strokeWidth="3.6" strokeDasharray="0.1 37" strokeLinecap="round" />

          {/* Torre principal, com o anel âmbar no topo */}
          <path d="M1034 780L1050 330L1053 262L1068 262L1071 214L1129 214L1132 262L1147 262L1150 330L1166 780Z" fill={FAR} />
          <ellipse cx={FOCUS_X} cy="182" rx="40" ry="34" fill={FAR} />
          <path d="M1096 152L1100 62L1104 152Z" fill={FAR} />
          <circle cx={FOCUS_X} cy="182" r="56" fill="none" stroke={COLORS.accent} strokeWidth="3" strokeDasharray="150 60" opacity="0.85" />
          <circle
            className="ring"
            cx={FOCUS_X}
            cy="182"
            r="65"
            fill="none"
            stroke={COLORS.accentLight}
            strokeWidth="1.4"
            strokeDasharray="30 18"
            opacity="0.55"
          />
          <rect x="1080" y="232" width="40" height="420" fill={COLORS.primary} opacity="0.07" />
          <rect x="1090" y="232" width="20" height="420" fill={COLORS.primary} opacity="0.16" />
          <rect x="1098" y="232" width="4" height="420" fill={COLORS.primary} opacity="0.9" />
          <path d="M1100 300l5 8-5 8-5-8ZM1100 380l5 8-5 8-5-8ZM1100 460l5 8-5 8-5-8Z" fill={COLORS.primary} />
          <circle cx={FOCUS_X} cy="62" r="11" fill={COLORS.primary} opacity="0.25" />
          <circle className="beacon" cx={FOCUS_X} cy="62" r="3.2" fill={COLORS.primary} />
        </g>

        {/* Dirigíveis */}
        <g className="layer layer--far">
          <Airship x={470} y={300} scale={1.1} className="airship--a" />
          <Airship x={1350} y={215} scale={0.55} flip className="airship--b" />
          <Airship x={880} y={140} scale={0.28} flip beam={false} className="airship--c" />
        </g>

        {/* Fumaça quente do meio, perto do chão */}
        <g className="layer layer--mid">
          <ellipse className="smoke smoke--b" cx="520" cy="710" rx="520" ry="100" fill="url(#hs-smoke-warm)" />
          <ellipse className="smoke smoke--a" cx="1240" cy="730" rx="460" ry="90" fill="url(#hs-smoke-warm)" />
          <ellipse className="smoke smoke--c" cx="820" cy="610" rx="560" ry="90" fill="url(#hs-smoke-cool)" />
        </g>

        {/* Prédios do meio com janelas acesas */}
        <g className="layer layer--mid">
          <path d={midPath} fill="url(#hs-mid)" />
          <path d={windows.dim} fill={COLORS.accent} opacity="0.55" />
          <path d={windows.mid} fill={COLORS.accent} opacity="0.95" />
          <path d={windows.bright} fill={COLORS.accentLight} />
          <path d={windows.flicker} fill={COLORS.accentLight} className="flicker" />
        </g>

        {/* Névoa escura em frente aos prédios */}
        <g className="layer layer--mid">
          <ellipse className="smoke smoke--c" cx="800" cy="800" rx="900" ry="80" fill="url(#hs-smoke-dark)" />
        </g>

        {/* Primeiro plano: telhados, prédios nas bordas e fios */}
        <g className="layer layer--near">
          <path d={roofs} fill={NEAR} />
          {/* Esquerda */}
          <path
            d="M-120 1000V300H20V360H44L60 230L76 360H150V520H230V640H300V1000Z"
            fill={NEAR}
          />
          <path d="M56 232L60 150L64 232Z" fill={NEAR} />
          <path d="M40 410h6v10h-6ZM96 450h6v10h-6ZM70 560h6v10h-6Z" fill={COLORS.accentLight} opacity="0.8" />
          {/* Direita */}
          <path
            d="M1720 1000V320H1620L1566 262L1512 320H1440V560H1390V700H1340V1000Z"
            fill={NEAR}
          />
          <path d="M1624 420h6v10h-6ZM1560 480h6v10h-6ZM1660 600h6v10h-6Z" fill={COLORS.accent} opacity="0.85" />
          {/* Fios entre os prédios */}
          <g fill="none" stroke={NEAR} strokeLinecap="round">
            <path d="M40 330Q560 560 1000 440T1600 340" strokeWidth="1.8" />
            <path d="M150 400Q640 600 1080 500T1620 420" strokeWidth="1.3" />
            <path d="M300 640Q700 700 1000 610T1380 640" strokeWidth="1.2" />
          </g>
        </g>
      </svg>
    </div>
  )
}
