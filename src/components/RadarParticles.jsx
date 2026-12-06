import { useEffect, useRef } from 'react'
import { COLORS } from '../config.js'
import { CX, CY, R, W } from './radarGeometry.js'
import { sampleRadarPoints, TONE } from './radarPoints.js'

// O radar feito de pontinhos. Cada ponto é preso à sua "casa" por uma mola:
// o mouse empurra os pontos (colisão) e arrasta os vizinhos junto (rastro de fluido),
// e a mola traz tudo de volta com um leve balanço. A física usa as unidades do viewBox do SVG.

const PAD = 24 // px de folga em volta do radar: os pontos empurrados podem sair um pouco da caixa
const STEP = 1000 / 60 // a física anda em passos fixos: igual em telas de 60 Hz ou 144 Hz
const SPRING = 0.045 // força que puxa cada ponto de volta para casa
const DAMPING = 0.82 // quanto da velocidade sobra a cada passo (menos = mais "grosso", como mel)
const MOUSE_RADIUS = 56 // alcance do mouse
const PUSH = 2.2 // empurrão para longe do mouse
const DRAG = 0.3 // quanto do movimento do mouse os pontos acompanham
const SPLASH = 5 // empurrão de um clique ou toque
const MAX_MOUSE_SPEED = 14
const FADE_MS = 350 // cada ponto aparece em 0,35 s na entrada
const TONES = { [TONE.PRIMARY]: COLORS.primary, [TONE.TEXT]: COLORS.text }

const clamp = (v, max) => Math.max(-max, Math.min(max, v))

export default function RadarParticles({ levels }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    const host = canvas.parentElement // .radar: recebe o mouse, inclusive em cima dos rótulos
    const points = sampleRadarPoints(levels).map((p) => ({ ...p, x: p.hx, y: p.hy, vx: 0, vy: 0, delay: 0 }))
    const pointer = { x: 0, y: 0, px: 0, py: 0, active: false }

    let scale = 1 // px de tela por unidade do viewBox
    let dpr = 1
    let seen = false // o radar já entrou na tela
    let introPending = false
    let introAt = null // instante em que os pontos começaram a se juntar
    let introEnd = 0
    let running = false
    let frame = 0
    let last = 0
    let acc = 0

    const isReady = () => document.documentElement.classList.contains('is-ready')

    // Entrada: a grade se condensa como poeira; o progresso cresce do centro para fora
    function startIntro(now) {
      introAt = now
      for (const p of points) {
        const dist = Math.hypot(p.hx - CX, p.hy - CY) / R
        const angle = p.rnd * Math.PI * 2
        if (p.tone === TONE.TEXT || p.alpha < 0.3) {
          const spread = 18 + p.rnd * 32
          p.x = p.hx + Math.cos(angle) * spread
          p.y = p.hy + Math.sin(angle) * spread
          p.delay = p.rnd * 500 + dist * 250
        } else {
          p.x = CX + Math.cos(angle) * 2
          p.y = CY + Math.sin(angle) * 2
          p.delay = 350 + dist * 300 + p.rnd * 100
        }
        p.vx = 0
        p.vy = 0
        introEnd = Math.max(introEnd, now + p.delay + FADE_MS)
      }
    }

    // Um passo da física. Devolve a maior velocidade (para saber quando tudo parou).
    function step(now, mvx, mvy) {
      let fastest = 0
      const r2 = MOUSE_RADIUS * MOUSE_RADIUS
      for (const p of points) {
        if (now < introAt + p.delay) continue // ainda esperando a vez de entrar
        let ax = (p.hx - p.x) * SPRING
        let ay = (p.hy - p.y) * SPRING
        if (pointer.active) {
          const dx = p.x - pointer.x
          const dy = p.y - pointer.y
          const d2 = dx * dx + dy * dy
          if (d2 < r2 && d2 > 0.01) {
            const d = Math.sqrt(d2)
            const f = (1 - d / MOUSE_RADIUS) ** 2 // forte perto do mouse, some na borda do alcance
            ax += (dx / d) * f * PUSH + mvx * f * DRAG
            ay += (dy / d) * f * PUSH + mvy * f * DRAG
          }
        }
        p.vx = (p.vx + ax) * DAMPING
        p.vy = (p.vy + ay) * DAMPING
        p.x += p.vx
        p.y += p.vy
        fastest = Math.max(fastest, Math.abs(p.vx) + Math.abs(p.vy))
      }
      return fastest
    }

    function draw(now) {
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      if (introAt === null) return // ainda não entrou: canvas vazio
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      let tone = -1
      for (const p of points) {
        const vis = Math.min(1, (now - introAt - p.delay) / FADE_MS)
        if (vis <= 0) continue
        if (p.tone !== tone) {
          tone = p.tone
          ctx.fillStyle = TONES[tone]
        }
        // Pontos em movimento brilham mais: o rastro do mouse fica visível
        const speed = Math.abs(p.vx) + Math.abs(p.vy)
        ctx.globalAlpha = Math.min(1, p.alpha * vis + speed * 0.08)
        const s = p.size
        ctx.fillRect(PAD + p.x * scale - s / 2, PAD + p.y * scale - s / 2, s, s)
      }
    }

    function tick(now) {
      if (introPending) {
        introPending = false
        startIntro(now)
        last = now
      }
      acc = Math.min(acc + (now - last), STEP * 4) // aba travada não vira um salto gigante
      last = now
      const steps = Math.floor(acc / STEP)
      acc -= steps * STEP

      // Velocidade do mouse por passo (o rastro), dividida entre os passos deste quadro
      const mvx = steps ? clamp((pointer.x - pointer.px) / steps, MAX_MOUSE_SPEED) : 0
      const mvy = steps ? clamp((pointer.y - pointer.py) / steps, MAX_MOUSE_SPEED) : 0
      if (steps) {
        pointer.px = pointer.x
        pointer.py = pointer.y
      }

      let fastest = 0
      for (let k = 0; k < steps; k++) fastest = Math.max(fastest, step(now, mvx, mvy))

      // Tudo parado? Encaixa os pontos e dorme até o próximo movimento do mouse (economiza bateria)
      if (steps && now > introEnd && fastest < 0.01) {
        if (!pointer.active) for (const p of points) Object.assign(p, { x: p.hx, y: p.hy, vx: 0, vy: 0 })
        draw(now)
        running = false
        return
      }
      draw(now)
      frame = requestAnimationFrame(tick)
    }

    function wake() {
      if (running || (introAt === null && !introPending)) return
      running = true
      last = performance.now()
      acc = 0
      frame = requestAnimationFrame(tick)
    }

    // A entrada só começa quando o radar aparece na tela e a tela de carregamento já saiu
    function tryIntro() {
      if (!seen || !isReady() || introAt !== null || introPending) return
      introPending = true
      io.disconnect()
      mo.disconnect()
      wake()
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          seen = true
          tryIntro()
        }
      },
      { threshold: 0.2 },
    )
    const mo = new MutationObserver(tryIntro)
    io.observe(host)
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })

    // Tamanho: o canvas acompanha o radar (e usa a densidade de pixels da tela, até 2x)
    const ro = new ResizeObserver(() => {
      scale = host.clientWidth / W
      dpr = Math.min(2, window.devicePixelRatio || 1)
      canvas.width = Math.round((host.clientWidth + PAD * 2) * dpr)
      canvas.height = Math.round((host.clientHeight + PAD * 2) * dpr)
      if (!running) draw(performance.now())
    })
    ro.observe(host)

    // Mouse e toque, convertidos para as unidades do viewBox
    const toLocal = (e) => {
      const rect = canvas.getBoundingClientRect()
      return [(e.clientX - rect.left - PAD) / scale, (e.clientY - rect.top - PAD) / scale]
    }
    const onMove = (e) => {
      const [x, y] = toLocal(e)
      if (!pointer.active) {
        pointer.px = x // ao entrar, o mouse começa parado (sem "pancada")
        pointer.py = y
      }
      Object.assign(pointer, { x, y, active: true })
      wake()
    }
    const onLeave = () => {
      pointer.active = false
      wake()
    }
    // Clique ou toque: uma onda que empurra os pontos em volta
    const onDown = (e) => {
      if (introAt === null) return
      const [x, y] = toLocal(e)
      const reach = MOUSE_RADIUS * 2.2
      for (const p of points) {
        const dx = p.x - x
        const dy = p.y - y
        const d = Math.hypot(dx, dy)
        if (d < reach && d > 0.01) {
          const f = (1 - d / reach) * SPLASH
          p.vx += (dx / d) * f
          p.vy += (dy / d) * f
        }
      }
      wake()
    }
    host.addEventListener('pointermove', onMove)
    host.addEventListener('pointerleave', onLeave)
    host.addEventListener('pointercancel', onLeave) // no celular, quando o dedo começa a rolar a página
    host.addEventListener('pointerdown', onDown)

    return () => {
      cancelAnimationFrame(frame)
      io.disconnect()
      mo.disconnect()
      ro.disconnect()
      host.removeEventListener('pointermove', onMove)
      host.removeEventListener('pointerleave', onLeave)
      host.removeEventListener('pointercancel', onLeave)
      host.removeEventListener('pointerdown', onDown)
    }
  }, [levels])

  return (
    <canvas
      ref={canvasRef}
      className="radar__particles"
      aria-hidden="true"
      style={{ top: -PAD, left: -PAD, width: `calc(100% + ${PAD * 2}px)`, height: `calc(100% + ${PAD * 2}px)` }}
    />
  )
}
