import { useEffect, useRef, useState } from 'react'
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

  // Ao trocar de página, volta ao topo sem animação
  useEffect(() => {
    jumpToTop()
  }, [pathname])

  return (
    <div className={isHome ? 'app app--home' : 'app app--tool'}>
      {/* Botão (e não link) porque o roteador usa # na URL */}
      <button type="button" className="skip-link" onClick={() => mainRef.current?.focus()}>
        {t('a11y.skip')}
      </button>
      <Header state={headerState} />
      <main id="main" className="main" tabIndex={-1} ref={mainRef}>
        <Outlet />
      </main>
      {!isHome && <TabBar />}
    </div>
  )
}
