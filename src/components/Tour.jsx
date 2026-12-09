import { useEffect, useRef, useState } from 'react'
import { useI18n } from '../i18n/I18nContext.jsx'
import { scrollToElement } from '../scroll/smoothScroll.js'

// Apresentação da página em balões (ver PAGE_TOURS em config.js): um passo de cada vez,
// com um contorno no que está sendo apresentado e o resto da página escurecido.
// Não trava a página: dá para clicar em tudo durante a apresentação. Esc fecha.
const PAD = 8 // folga do contorno em volta do elemento
const GAP = 16 // distância entre o contorno e o balão
const EDGE = 12 // margem mínima até a borda da tela
const STILL_FRAMES = 6 // quadros parados antes de mostrar o balão (espera a rolagem terminar)

// Só os passos cujo elemento está na tela agora (ex.: o menu de texto não existe no celular,
// e cada parte de uma página mostra coisas diferentes)
export function visibleSteps(steps = []) {
  return steps.filter((step) => {
    const el = document.querySelector(step.target)
    return el && el.getClientRects().length > 0 && !el.closest('[inert]')
  })
}

export default function Tour({ steps, onClose }) {
  const { t } = useI18n()
  const [index, setIndex] = useState(0)
  const [box, setBox] = useState(null) // contorno e balão, em px da tela
  const [ready, setReady] = useState(false) // balão aparece só depois que a rolagem para
  const balloonRef = useRef(null)
  const step = steps[index]
  const last = index === steps.length - 1

  // Passo novo: rola até o elemento (descontando o cabeçalho) e leva o foco para o balão
  useEffect(() => {
    setReady(false)
    scrollToStep(step)
    balloonRef.current?.focus({ preventScroll: true })
  }, [step])

  // Acompanha o elemento a cada quadro (rolagem suave, textos que aparecem, mudança de tamanho)
  useEffect(() => {
    let frame
    let still = 0
    let lastKey = ''
    let corrected = false
    const follow = () => {
      const el = document.querySelector(step.target)
      const balloon = balloonRef.current
      if (el && balloon) {
        const rect = el.getBoundingClientRect()
        const next = place(rect, balloon)
        const key = Object.values(next).join()
        still = key === lastKey ? still + 1 : 0
        if (key !== lastKey) setBox(next)
        if (still === STILL_FRAMES) {
          // Se a página mudou de tamanho durante a rolagem e o elemento parou fora do lugar, rola de novo (uma vez)
          if (!corrected && missed(step, rect)) {
            corrected = true
            still = 0
            scrollToStep(step)
          } else setReady(true)
        }
        lastKey = key
      }
      frame = requestAnimationFrame(follow)
    }
    follow()
    return () => cancelAnimationFrame(frame)
  }, [step])

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const next = () => (last ? onClose() : setIndex((i) => i + 1))

  return (
    <>
      <div
        className="tour__spot"
        aria-hidden="true"
        style={box ? { top: box.top, left: box.left, width: box.width, height: box.height } : { opacity: 0 }}
      />
      <div
        ref={balloonRef}
        className="tour__balloon"
        role="dialog"
        aria-labelledby="tour-title"
        aria-describedby="tour-text"
        tabIndex={-1}
        data-ready={ready || undefined}
        data-side={box?.side}
        style={box?.side === 'docked' ? undefined : { top: box?.y ?? 0, left: box?.x ?? 0, '--arrow': `${box?.arrow ?? 0}px` }}
      >
        <h2 className="tour__title" id="tour-title">
          {t(`tour.steps.${step.id}.title`)}
        </h2>
        <p className="tour__text" id="tour-text">
          {t(`tour.steps.${step.id}.text`)}
        </p>
        <div className="tour__foot">
          <p className="tour__count">{t('tour.count', { n: index + 1, total: steps.length })}</p>
          <div className="tour__actions">
            {!last && (
              <button type="button" className="btn btn--ghost tour__btn" onClick={onClose}>
                {t('tour.skip')}
              </button>
            )}
            <button type="button" className="btn btn--primary tour__btn" onClick={next}>
              {t(last ? 'tour.done' : 'tour.next')}
            </button>
          </div>
        </div>
      </div>
    </>
  )
}

// Rola até o elemento do passo, deixando-o logo abaixo do cabeçalho
const topOf = () => (document.querySelector('.header')?.offsetHeight ?? 0) + 24
function scrollToStep(step) {
  const el = document.querySelector(step.target)
  if (el && step.scroll !== false) scrollToElement(el, -topOf())
}

// O elemento ficou longe de onde devia, e a página ainda tinha para onde rolar?
function missed(step, rect) {
  if (step.scroll === false) return false
  const diff = rect.top - topOf()
  const page = document.documentElement
  if (diff > 40) return window.scrollY < page.scrollHeight - window.innerHeight - 2
  if (diff < -40) return window.scrollY > 2
  return false
}

// Onde ficam o contorno e o balão: embaixo do elemento, em cima, à direita ou à esquerda,
// no primeiro lado em que o balão couber. No celular (ou se não couber), o balão fica preso embaixo da tela.
function place(rect, balloon) {
  const vw = window.innerWidth
  const vh = window.innerHeight
  const spot = {
    top: Math.round(rect.top - PAD),
    left: Math.round(rect.left - PAD),
    width: Math.round(rect.width + PAD * 2),
    height: Math.round(rect.height + PAD * 2),
  }
  if (vw < 600) return { ...spot, side: 'docked' }

  const bw = balloon.offsetWidth
  const bh = balloon.offsetHeight
  const clamp = (v, min, max) => Math.round(Math.min(Math.max(v, min), max))
  const centerX = rect.left + rect.width / 2
  const centerY = rect.top + rect.height / 2
  // a ponta do balão aponta para o meio do elemento, sem sair das curvas do balão
  const arrowX = (x) => clamp(centerX - x, 24, bw - 24)
  const arrowY = (y) => clamp(centerY - y, 24, bh - 24)

  const below = spot.top + spot.height + GAP
  if (below + bh <= vh - EDGE) {
    const x = clamp(centerX - bw / 2, EDGE, vw - bw - EDGE)
    return { ...spot, side: 'below', x, y: below, arrow: arrowX(x) }
  }
  const above = spot.top - GAP - bh
  if (above >= EDGE) {
    const x = clamp(centerX - bw / 2, EDGE, vw - bw - EDGE)
    return { ...spot, side: 'above', x, y: above, arrow: arrowX(x) }
  }
  const right = spot.left + spot.width + GAP
  if (right + bw <= vw - EDGE) {
    const y = clamp(centerY - bh / 2, EDGE, vh - bh - EDGE)
    return { ...spot, side: 'right', x: right, y, arrow: arrowY(y) }
  }
  const left = spot.left - GAP - bw
  if (left >= EDGE) {
    const y = clamp(centerY - bh / 2, EDGE, vh - bh - EDGE)
    return { ...spot, side: 'left', x: left, y, arrow: arrowY(y) }
  }
  return { ...spot, side: 'docked' }
}
