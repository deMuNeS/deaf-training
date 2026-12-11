import { Link, NavLink } from 'react-router'
import { useAccount } from '../account/AccountContext.jsx'
import { ACCOUNTS, GAME_NAME, SKILLS, UTILITIES, WORKOUT } from '../config.js'
import { useI18n } from '../i18n/I18nContext.jsx'
import Icon from './Icon.jsx'
import LanguageSwitch from './LanguageSwitch.jsx'
import PlayerBadge from './PlayerBadge.jsx'

const activeClass = (base) => ({ isActive }) => (isActive ? `${base} is-active` : base)

// O cabeçalho muda conforme o lugar (state):
// - "hero": topo da página inicial, habilidades, metrônomo, afinador e idioma
// - "scrolled": desceu até o radar, marca (início), metrônomo, afinador e idioma
// - "page": telas das ferramentas, tudo
// Metrônomo e afinador aparecem sempre. Itens escondidos ficam "inert": somem para o mouse, o teclado e o leitor de tela.
export default function Header({ state, onHelp }) {
  const { t } = useI18n()
  const account = useAccount()
  const accountLabel = account.user ? t('account.open') : t('account.signIn')
  const showBrand = state !== 'hero'
  const showSkills = state !== 'scrolled'
  const showUtilities = true
  const slot = (visible, base) => (visible ? `${base} header__slot` : `${base} header__slot is-hidden`)

  return (
    <header className="header" data-state={state}>
      <div className="header__inner">
        <Link to="/" className={slot(showBrand, 'brand')} aria-label={t('brand.home')} inert={!showBrand}>
          <span className="brand__name">{GAME_NAME}</span>
          <span className="brand__suffix">{t('brand.suffix')}</span>
        </Link>

        {/* Habilidades em texto só em telas largas; no celular o radar e a barra de abas fazem esse papel */}
        <nav className={slot(showSkills, 'header__nav')} aria-label={t('a11y.mainNav')} inert={!showSkills}>
          <ul>
            {SKILLS.map((tool) => (
              <li key={tool.id}>
                <NavLink to={tool.path} className={activeClass('header__link')}>
                  {t(`tools.${tool.id}.short`)}
                </NavLink>
              </li>
            ))}
            {/* Meu treino junta as habilidades: fica no fim, separado por um fio */}
            <li className="header__nav-workout">
              <NavLink to={WORKOUT.path} className={activeClass('header__link')}>
                {t('tools.workout.short')}
              </NavLink>
            </li>
          </ul>
        </nav>

        <div className="header__end">
          {/* Metrônomo e afinador em destaque, para a pessoa notar que estão sempre à mão */}
          <nav className={slot(showUtilities, 'utility-nav')} aria-label={t('a11y.utilitiesNav')} inert={!showUtilities}>
            {UTILITIES.map((tool) => (
              <NavLink
                key={tool.id}
                to={tool.path}
                className={activeClass('utility-btn')}
                aria-label={t(`tools.${tool.id}.name`)}
                title={t(`tools.${tool.id}.name`)}
              >
                <Icon name={tool.id} size={22} />
                <span className="utility-btn__label" aria-hidden="true">
                  {t(`tools.${tool.id}.name`)}
                </span>
              </NavLink>
            ))}
          </nav>
          {/* Mostra de novo os balões que explicam a página aberta */}
          <button type="button" className="help-btn" onClick={onHelp} aria-label={t('tour.help')} title={t('tour.help')}>
            <Icon name="help" size={22} />
          </button>
          <PlayerBadge />
          {/* Conta: o pontinho ciano aparece quando a pessoa está logada */}
          {account.available && (
            <NavLink to={ACCOUNTS.path} className={activeClass('help-btn account-btn')} aria-label={accountLabel} title={accountLabel}>
              <Icon name="user" size={22} />
              {account.user && <span className="account-btn__dot" aria-hidden="true" />}
            </NavLink>
          )}
          <LanguageSwitch />
        </div>
      </div>
    </header>
  )
}
