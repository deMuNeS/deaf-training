import { Link, NavLink } from 'react-router'
import { GAME_NAME, TOOLS } from '../config.js'
import { useI18n } from '../i18n/I18nContext.jsx'
import LanguageSwitch from './LanguageSwitch.jsx'

export default function Header({ overlay }) {
  const { t } = useI18n()
  return (
    <header className={overlay ? 'header header--overlay' : 'header'}>
      <div className="header__inner">
        <Link to="/" className="brand" aria-label={t('brand.home')}>
          <span className="brand__name">{GAME_NAME}</span>
          <span className="brand__suffix">{t('brand.suffix')}</span>
        </Link>

        {/* Links de texto só no computador; no celular a barra de abas faz esse papel */}
        <nav className="header__nav" aria-label={t('a11y.mainNav')}>
          <ul>
            {TOOLS.map((tool) => (
              <li key={tool.id}>
                <NavLink to={tool.path} className={({ isActive }) => (isActive ? 'is-active' : undefined)}>
                  {t(`tools.${tool.id}.name`)}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <LanguageSwitch />
      </div>
    </header>
  )
}
