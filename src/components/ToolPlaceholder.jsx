import { Link } from 'react-router'
import { useI18n } from '../i18n/I18nContext.jsx'
import Icon from './Icon.jsx'

// Tela provisória das ferramentas que ainda não foram construídas
export default function ToolPlaceholder({ toolId }) {
  const { t } = useI18n()
  return (
    <section className="container tool-page">
      {/* placeholder--{id}: cada habilidade tem seu gesto animado no ícone (ver motion.css) */}
      <div className={`placeholder placeholder--${toolId}`}>
        <span className="placeholder__icon">
          <Icon name={toolId} size={36} />
        </span>
        <h1 className="placeholder__title">{t(`tools.${toolId}.name`)}</h1>
        <p className="placeholder__desc">{t(`tools.${toolId}.desc`)}</p>
        <p className="badge">{t('placeholder.soon')}</p>
        <p>{t('placeholder.text')}</p>
        <Link to="/" className="btn btn--ghost">
          {t('placeholder.back')}
        </Link>
      </div>
    </section>
  )
}
