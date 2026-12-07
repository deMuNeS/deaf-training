import { LANGUAGES } from '../config.js'
import { useI18n } from '../i18n/I18nContext.jsx'

export default function LanguageSwitch() {
  const { language, setLanguage, t } = useI18n()
  return (
    <div className="lang seg" role="group" aria-label={t('a11y.language')}>
      {LANGUAGES.map((lang) => (
        <button
          key={lang.code}
          type="button"
          lang={lang.code}
          aria-label={lang.label}
          aria-pressed={language === lang.code}
          onClick={() => setLanguage(lang.code)}
        >
          {lang.short}
        </button>
      ))}
    </div>
  )
}
