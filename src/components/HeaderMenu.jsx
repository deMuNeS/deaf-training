import { useRef } from 'react'
import { Link } from 'react-router'
import { useAccount } from '../account/AccountContext.jsx'
import { ACCOUNTS, CHALLENGE } from '../config.js'
import { useI18n } from '../i18n/I18nContext.jsx'
import Icon from './Icon.jsx'
import LanguageSwitch from './LanguageSwitch.jsx'

// Menu do topo: conta, estatísticas, configurações, ajuda da página e idioma.
// Usa o "popover" do navegador: fecha com Esc ou clicando fora, e fica por cima de tudo.
export default function HeaderMenu({ onHelp }) {
  const { t } = useI18n()
  const account = useAccount()
  const menuRef = useRef(null)
  const close = () => menuRef.current?.hidePopover()

  const user = account.user
  const name = user ? (account.username ? `@${account.username}` : user.email) : null

  return (
    <>
      <button type="button" className="help-btn menu-btn" popoverTarget="site-menu" aria-label={t('menu.open')} title={t('menu.open')}>
        <Icon name="menu" size={22} />
      </button>

      <div id="site-menu" className="site-menu" popover="auto" ref={menuRef} aria-label={t('menu.open')}>
        {account.available && (
          <Link className="site-menu__who" to={ACCOUNTS.path} onClick={close}>
            <span className="site-menu__avatar" aria-hidden="true">
              <Icon name="user" size={20} />
            </span>
            <span className="site-menu__who-text">
              <span className="site-menu__name">{name ?? t('account.signIn')}</span>
              <span className="site-menu__sub">{user ? t('menu.seeAccount') : t('menu.guest')}</span>
            </span>
          </Link>
        )}

        <ul className="site-menu__list">
          <li>
            <Link to={CHALLENGE.path} onClick={close} data-icon="star">
              <Icon name="star" size={20} />
              {t('challenge.title')}
            </Link>
          </li>
          <li>
            <Link to="/stats" onClick={close} data-icon="chart">
              <Icon name="chart" size={20} />
              {t('stats.title')}
            </Link>
          </li>
          <li>
            <Link to={ACCOUNTS.settingsPath} onClick={close} data-icon="settings">
              <Icon name="settings" size={20} />
              {t('settings.title')}
            </Link>
          </li>
          <li>
            <button
              type="button"
              data-icon="help"
              onClick={() => {
                close()
                onHelp()
              }}
            >
              <Icon name="help" size={20} />
              {t('tour.help')}
            </button>
          </li>
        </ul>

        <div className="site-menu__lang">
          <span>{t('a11y.language')}</span>
          <LanguageSwitch />
        </div>
      </div>
    </>
  )
}
