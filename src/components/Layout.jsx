import { Suspense, useEffect, useLayoutEffect, useRef, useState, ViewTransition } from 'react'
import { Outlet, useLocation } from 'react-router'
import { useI18n } from '../i18n/I18nContext.jsx'
import { jumpToTop } from '../scroll/smoothScroll.js'
import Header from './Header.jsx'
import TabBar from './TabBar.jsx'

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

export default function Layout() {
  const { pathname } = useLocation()
  const { t } = useI18n()
  const mainRef = useRef(null)
  const isHome = pathname === '/'
  const scrolled = useScrolledPastHero(isHome)
  const headerState = !isHome ? 'page' : scrolled ? 'scrolled' : 'hero'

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
      <Header state={headerState} />
      <main id="main" className="main" tabIndex={-1} ref={mainRef}>
        {/* Troca de página: uma linha de luz corre sob o cabeçalho, como uma corda tocada (ver motion.css) */}
        {!isHome && <div key={`sweep-${pathname}`} className="page-sweep" aria-hidden="true" />}
        {/* Troca de página animada (ver motion.css). O roteador já navega dentro de startTransition,
            e o React usa a View Transitions API do navegador; sem suporte, a troca é instantânea */}
        <ViewTransition key={pathname} default="none" enter="page-enter" exit="page-exit">
          {/* Enquanto o arquivo da ferramenta chega (só na primeira vez), o cabeçalho continua na tela */}
          <Suspense fallback={null}>
            <Outlet />
          </Suspense>
        </ViewTransition>
      </main>
      {!isHome && <TabBar />}
    </div>
  )
}
