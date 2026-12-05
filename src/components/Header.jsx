import { Link, NavLink } from 'react-router'
import { GAME_NAME, SKILLS, UTILITIES } from '../config.js'
import { useI18n } from '../i18n/I18nContext.jsx'
import Icon from './Icon.jsx'
import LanguageSwitch from './LanguageSwitch.jsx'

const activeClass = (base) => ({ isActive }) => (isActive ? `${base} is-active` : base)

export default function Header({ overlay }) {
  const { t } = useI18n()
  return (
    <header className={overlay ? 'header header--overlay' : 'header'}>
      <div className="header__inner">
        <Link to="/" className="brand" aria-label={t('brand.home')}>
          <span className="brand__name">{GAME_NAME}</span>
          <span className="brand__suffix">{t('brand.suffix')}</span>
        </Link>

        {/* Habilidades em texto só no computador; no celular a barra de abas faz esse papel */}
        <nav className="header__nav" aria-label={t('a11y.mainNav')}>
          <ul>
            {SKILLS.map((tool) => (
              <li key={tool.id}>
                <NavLink to={tool.path} className={activeClass('header__link')}>
                  {t(`tools.${tool.id}.short`)}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="header__actions">
          {/* Metrônomo e afinador: ícones sempre à mão, em qualquer tela */}
          <nav className="utility-nav" aria-label={t('a11y.utilitiesNav')}>
            {UTILITIES.map((tool) => (
              <NavLink
                key={tool.id}
                to={tool.path}
                className={activeClass('utility-nav__link')}
                aria-label={t(`tools.${tool.id}.name`)}
                title={t(`tools.${tool.id}.name`)}
              >
                <Icon name={tool.id} size={22} />
              </NavLink>
            ))}
          </nav>
          <LanguageSwitch />
        </div>
      </div>
    </header>
  )
}
