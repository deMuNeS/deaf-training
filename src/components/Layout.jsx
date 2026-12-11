import { Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, ViewTransition } from 'react'
import { Outlet, useLocation } from 'react-router'
import { PAGE_TOURS, STORAGE_KEYS } from '../config.js'
import { useI18n } from '../i18n/I18nContext.jsx'
import { jumpToTop } from '../scroll/smoothScroll.js'
import Header from './Header.jsx'
import StreakPop from './StreakPop.jsx'
import TabBar from './TabBar.jsx'
import Tour, { visibleSteps } from './Tour.jsx'

// Na página inicial: verdadeiro quando a pessoa já desceu do hero para o radar
function useScrolledPastHero(enabled) {
  const [past, setPast] = useState(false)
  useEffect(() => {
    if (!enabled) {
      setPast(false) // ao voltar para a página inicial, começa pelo topo
      return
    }
    const check = () => setPast(window.scrollY > window.innerHeight * 0.55)
    check()
    window.addEventListener('scroll', check, { passive: true })
    window.addEventListener('resize', check)
    return () => {
      window.removeEventListener('scroll', check)
      window.removeEventListener('resize', check)
    }
  }, [enabled])
  return enabled && past
}

// Páginas cuja apresentação já abriu sozinha (para não abrir de novo)
function readSeenTours() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.tours)) ?? []
  } catch {
    return []
  }
}
function markTourSeen(path) {
  try {
    localStorage.setItem(STORAGE_KEYS.tours, JSON.stringify([...new Set([...readSeenTours(), path])]))
  } catch {
    // sem armazenamento: a apresentação pode abrir de novo, sem problema
  }
}

// Apresentação em balões da página aberta: abre sozinha na primeira visita (menos na inicial,
// que tem o botão Comece por aqui) e pelo botão ? do cabeçalho
function usePageTour(pathname) {
  const [tour, setTour] = useState(null) // { steps, key } enquanto está aberta
  const returnFocus = useRef(null)

  const open = useCallback(() => {
    const steps = visibleSteps(PAGE_TOURS[pathname])
    if (!steps.length) return
    returnFocus.current = document.activeElement
    setTour({ steps, key: Date.now() })
  }, [pathname])

  // Ao fechar, o foco volta para quem abriu (o botão ?, ou Comece por aqui)
  const close = useCallback(() => {
    setTour(null)
    const el = returnFocus.current
    if (el?.isConnected && el !== document.body) el.focus({ preventScroll: true })
  }, [])

  // Trocou de página: fecha. Primeira visita: espera o site carregar e a página aparecer, e abre
  useEffect(() => {
    setTour(null)
    if (pathname === '/' || !PAGE_TOURS[pathname] || readSeenTours().includes(pathname)) return
    let tries = 0
    let timer
    const check = () => {
      const steps = document.documentElement.classList.contains('is-ready') ? visibleSteps(PAGE_TOURS[pathname]) : []
      if (steps.length) {
        markTourSeen(pathname)
        returnFocus.current = null
        setTour({ steps, key: Date.now() })
      } else if (++tries < 60) timer = setTimeout(check, 250)
    }
    timer = setTimeout(check, 800) // depois da animação de troca de página
    return () => clearTimeout(timer)
  }, [pathname])

  // Comece por aqui: a apresentação abre só na primeira vez. Devolve false se ela já foi vista
  const openOnce = useCallback(() => {
    if (readSeenTours().includes(pathname)) return false
    markTourSeen(pathname)
    open()
    return true
  }, [pathname, open])

  return { tour, open, openOnce, close }
}

export default function Layout() {
  const { pathname } = useLocation()
  const { t } = useI18n()
  const mainRef = useRef(null)
  const isHome = pathname === '/'
  const scrolled = useScrolledPastHero(isHome)
  const headerState = !isHome ? 'page' : scrolled ? 'scrolled' : 'hero'
  const { tour, open: openTour, openOnce: openTourOnce, close: closeTour } = usePageTour(pathname)

  // Ao trocar de página, volta ao topo sem animação. Layout effect: acontece antes da "foto"
  // da página nova tirada pela transição, senão ela entraria ainda rolada
  useLayoutEffect(() => {
    jumpToTop()
  }, [pathname])

  // Se o foco estava num link que sumiu junto com a página antiga, leva o foco para o conteúdo novo
  // (quem usa teclado ou leitor de tela não fica perdido)
  // (layout effect: roda logo depois que a página antiga sai do DOM, dentro da transição)
  const firstRender = useRef(true)
  useLayoutEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    const active = document.activeElement
    if (!active || active === document.body || !active.isConnected) mainRef.current?.focus({ preventScroll: true })
  }, [pathname])

  return (
    <div className={isHome ? 'app app--home' : 'app app--tool'}>
      {/* Botão (e não link) porque o roteador usa # na URL */}
      <button type="button" className="skip-link" onClick={() => mainRef.current?.focus()}>
        {t('a11y.skip')}
      </button>
      <Header state={headerState} onHelp={tour ? closeTour : openTour} />
      <main id="main" className="main" tabIndex={-1} ref={mainRef}>
        {/* Troca de página: uma linha de luz corre sob o cabeçalho, como uma corda tocada (ver motion.css) */}
        {!isHome && <div key={`sweep-${pathname}`} className="page-sweep" aria-hidden="true" />}
        {/* Troca de página animada (ver motion.css). O roteador já navega dentro de startTransition,
            e o React usa a View Transitions API do navegador; sem suporte, a troca é instantânea */}
        <ViewTransition key={pathname} default="none" enter="page-enter" exit="page-exit">
          {/* Enquanto o arquivo da ferramenta chega (só na primeira vez), o cabeçalho continua na tela */}
          <Suspense fallback={null}>
            <Outlet context={{ openTour, openTourOnce }} />
          </Suspense>
        </ViewTransition>
      </main>
      {!isHome && <TabBar />}
      <StreakPop />
      {tour && <Tour key={tour.key} steps={tour.steps} onClose={closeTour} />}
    </div>
  )
}
