import { useEffect, useState } from 'react'
import { PROFICIENCY } from '../config.js'
import { useI18n } from '../i18n/I18nContext.jsx'
import { readSkillRecord, testStatus } from '../progress/proficiency.js'
import { PRACTICE_EVENT } from '../progress/rewards.js'
import Icon from './Icon.jsx'

// Cartão do teste de nível, no topo de cada habilidade: o domínio medido (o que o radar mostra)
// e o botão do teste, ou quanto treino falta para liberar o próximo.
export default function ProficiencyCard({ skill, onStart }) {
  const { t } = useI18n()
  const [record, setRecord] = useState(() => readSkillRecord(skill))
  const unlockAfter = PROFICIENCY.skills[skill].unlockAfter
  const status = testStatus(record, unlockAfter)

  // O treino conta respostas: o cartão acompanha (e o botão libera sozinho)
  useEffect(() => {
    const onPractice = (e) => e.detail.skill === skill && setRecord(readSkillRecord(skill))
    window.addEventListener(PRACTICE_EVENT, onPractice)
    return () => window.removeEventListener(PRACTICE_EVENT, onPractice)
  }, [skill])

  const score = Math.round(record.score * 100)
  return (
    <aside className="pfc" aria-label={t('test.cardLabel')} data-ready={status.available || undefined}>
      <div className="pfc__score">
        <span className="pfc__value">{record.tests ? `${score}%` : '—'}</span>
        <span className="pfc__label">{record.tests ? t('test.cardMeasured') : t('test.cardNone')}</span>
      </div>
      {status.available ? (
        <button type="button" className="btn btn--primary pfc__btn" onClick={onStart}>
          <Icon name="target" size={20} />
          {status.first ? t('test.cardFirst') : t('test.cardAgain')}
        </button>
      ) : (
        <div className="pfc__wait">
          <p>{t('test.cardRemaining', { n: status.remaining })}</p>
          <div className="pfc__meter" aria-hidden="true">
            <span style={{ '--done': 1 - status.remaining / unlockAfter }} />
          </div>
        </div>
      )}
    </aside>
  )
}
