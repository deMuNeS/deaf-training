import { useEffect, useRef, useState } from 'react'
import { useI18n } from '../i18n/I18nContext.jsx'

// Tela de carregamento igual à do teaser: "afinando…" e uma corda que vibra.
// A parte ciano da corda mostra o progresso real (o app montou e as fontes chegaram).
// Quando tudo está pronto a corda "afina" (para de vibrar), o site é liberado e a tela some.

const WIDTH = 400 // medidas do desenho da corda (SVG)
const HEIGHT = 60
const POINTS = 90
const AMPLITUDE = 14
const MIN_TIME = 1.2 // s: a corda aparece pelo menos esse tempo, para não piscar
const MAX_TIME = 10 // s: se algo travar, libera o site mesmo assim
const TUNE_TIME = 0.7 // s: a corda parando de vibrar
const FADE_TIME = 1 // s: a tela sumindo (igual à transição em loader.css)

// Caminho da corda no instante "sec": vibra e vai sendo "puxada" de tempos em tempos.
// amp 1 = vibrando solta; amp 0 = esticada e afinada.
function stringPath(sec, amp) {
  const pluck = 0.35 + 0.65 * Math.exp(-2.2 * (sec % 2.2)) // cada puxão começa forte e vai morrendo
  let d = ''
  for (let i = 0; i <= POINTS; i++) {
    const x = i / POINTS
    const wave = Math.sin(Math.PI * x) * Math.cos(sec * 19) + 0.45 * Math.sin(2 * Math.PI * x) * Math.cos(sec * 34 + 1)
    const y = HEIGHT / 2 + wave * AMPLITUDE * pluck * amp
    d += `${i === 0 ? 'M' : 'L'}${(x * WIDTH).toFixed(1)},${y.toFixed(2)} `
  }
  return d
}

const easeInOut = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2)

export default function TuningLoader({ onReady }) {
  const { t } = useI18n()
  const rootRef = useRef(null)
  const baseRef = useRef(null)
  const fillRef = useRef(null)
  const onReadyRef = useRef(onReady)
  const [gone, setGone] = useState(false)

  useEffect(() => {
    onReadyRef.current = onReady
  })

  // A animação roda fora do React (não re-renderiza nada a cada quadro)
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let fontsReady = !document.fonts
    document.fonts?.ready.then(() => {
      fontsReady = true
    })

    const start = performance.now()
    let last = start
    let shown = 0 // progresso mostrado na corda (0 a 1)
    let amp = reduce ? 0 : 1
    let exitAt = null
    let released = false
    let frame = 0
    const timers = []

    const tick = (now) => {
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      const sec = (now - start) / 1000

      if (exitAt === null) {
        // 30% = o app já montou; 70% = fontes. Sem resposta das fontes, anda devagar até ~85%.
        const fonts = fontsReady ? 1 : 0.85 * (1 - Math.exp(-sec / 1.5))
        const target = 0.3 + 0.7 * fonts
        shown += (target - shown) * (1 - Math.exp(-6 * dt))
        if ((fontsReady && shown > 0.99 && sec > MIN_TIME) || sec > MAX_TIME) exitAt = sec
      } else {
        shown = 1
        const k = Math.min(1, (sec - exitAt) / TUNE_TIME)
        if (!reduce) amp = 1 - easeInOut(k) // a corda afina
        if (k >= 1 && !released) {
          released = true
          timers.push(
            setTimeout(() => {
              onReadyRef.current?.() // o site começa a entrar...
              rootRef.current?.classList.add('is-leaving') // ...enquanto esta tela some
              timers.push(setTimeout(() => setGone(true), (reduce ? 0.2 : FADE_TIME) * 1000))
            }, 250),
          )
        }
      }

      const d = stringPath(sec, amp)
      baseRef.current?.setAttribute('d', d)
      if (fillRef.current) {
        fillRef.current.setAttribute('d', d)
        fillRef.current.style.strokeDasharray = `${Math.min(shown, 1)} 1`
      }
      frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)

    // Aba em segundo plano: o navegador congela a animação (requestAnimationFrame).
    // Como ninguém está vendo, libera o site assim que as fontes chegarem, sem esperar a corda.
    const hiddenCheck = setInterval(() => {
      if (!document.hidden || released || !fontsReady) return
      released = true
      onReadyRef.current?.()
      setGone(true)
    }, 300)

    return () => {
      cancelAnimationFrame(frame)
      clearInterval(hiddenCheck)
      timers.forEach(clearTimeout)
    }
  }, [])

  if (gone) return null
  return (
    <div className="loader" ref={rootRef} role="status" aria-live="polite">
      <p className="loader__text">{t('loading')}</p>
      <svg className="loader__line" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
        <path ref={baseRef} className="loader__base" />
        <path ref={fillRef} className="loader__fill" pathLength="1" />
      </svg>
    </div>
  )
}
