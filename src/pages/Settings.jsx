import LanguageSwitch from '../components/LanguageSwitch.jsx'
import { XP } from '../config.js'
import usePlayer from '../hooks/usePlayer.js'
import { useI18n } from '../i18n/I18nContext.jsx'
import { chooseGoal } from '../progress/rewards.js'
import { streakSummary } from '../progress/streak.js'

// Configurações do site: idioma e meta do dia (a mesma escolha que aparece nas estatísticas)
export default function Settings() {
  const { t, language } = useI18n()
  const [profile, refresh] = usePlayer()
  const goal = streakSummary(profile, Date.now()).goal
  const number = new Intl.NumberFormat(language)

  return (
    <section className="container acct">
      <header className="fbt__head">
        <div>
          <h1 className="fbt__title">{t('settings.title')}</h1>
          <p className="fbt__intro">{t('settings.intro')}</p>
        </div>
      </header>

      <div className="scl__panel acct__card set__row">
        <div>
          <h2 className="acct__panel-title" id="set-lang">
            {t('a11y.language')}
          </h2>
          <p className="acct__hint">{t('settings.languageLead')}</p>
        </div>
        <LanguageSwitch />
      </div>

      <div className="scl__panel acct__card set__goals">
        <h2 className="acct__panel-title" id="set-goal">
          {t('streak.goalTitle')}
        </h2>
        <p className="acct__hint">{t('streak.goalLead')}</p>
        <div className="streak__goal-list" role="group" aria-labelledby="set-goal">
          {XP.goals.map((g) => (
            <button
              key={g.id}
              type="button"
              className="streak__goal"
              aria-pressed={g.id === goal.id}
              onClick={() => {
                chooseGoal(g.id)
                refresh()
              }}
            >
              <span className="streak__goal-name">{t(`streak.goals.${g.id}`)}</span>
              <span className="streak__goal-xp">{t('streak.perDay', { xp: number.format(g.xp) })}</span>
              <span className="streak__goal-bonus">{t('streak.bonus', { xp: number.format(g.bonus) })}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}
