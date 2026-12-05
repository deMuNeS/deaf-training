import { useEffect, useRef } from 'react'
import { Outlet, useLocation } from 'react-router'
import { useI18n } from '../i18n/I18nContext.jsx'
import Header from './Header.jsx'
import TabBar from './TabBar.jsx'

export default function Layout() {
  const { pathname } = useLocation()
  const { t } = useI18n()
  const mainRef = useRef(null)
  const isHome = pathname === '/'

  // Ao trocar de página, volta ao topo sem animação
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [pathname])

  return (
    <div className={isHome ? 'app app--home' : 'app app--tool'}>
      {/* Botão (e não link) porque o roteador usa # na URL */}
      <button type="button" className="skip-link" onClick={() => mainRef.current?.focus()}>
        {t('a11y.skip')}
      </button>
      <Header overlay={isHome} />
      <main id="main" className="main" tabIndex={-1} ref={mainRef}>
        <Outlet />
      </main>
      {!isHome && <TabBar />}
    </div>
  )
}
