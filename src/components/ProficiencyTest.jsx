import { useEffect, useRef, useState } from 'react'
import { playCorrect, playWrong } from '../audio/feedbackSounds.js'
import { PROFICIENCY } from '../config.js'
import { useI18n } from '../i18n/I18nContext.jsx'
import { gainXp, testXp } from '../progress/player.js'
import { readSkillRecord, recordTest, saveSkillRecord } from '../progress/proficiency.js'
import Icon from './Icon.jsx'

// Tela do teste de nível, igual para todas as habilidades: apresentação, perguntas e resultado.
// Cada habilidade entrega as perguntas e o "palco" (o braço, o botão de ouvir…):
// - questions: [{ key, answer, choices: [{ id, label, alt }], prompt }], já embaralhadas, cada item uma vez
// - renderStage({ question, answered, waiting, replay }): o que aparece acima das respostas
// - present(question): toca o som da pergunta (opcional); devolve quando o tempo começa a contar, ou null se falhou
// - keyFor(event, question): tecla → id da resposta (opcional)
// - itemLabel(key): nome de um item, para as listas do resultado
// - renderSummary(items): extra no resultado (ex.: o braço pintado), opcional
// - choiceWidth: largura mínima de cada botão de resposta (uma pergunta pode trocar com question.choiceWidth)

export default function ProficiencyTest({
  skill,
  questions,
  renderStage,
  present,
  keyFor,
  itemLabel,
  renderSummary,
  choiceWidth = '3.6rem',
  onExit,
}) {
  const { t, language } = useI18n()
  const [phase, setPhase] = useState('intro') // intro | run | done
  const [index, setIndex] = useState(0)
  const [picked, setPicked] = useState(null) // { id, correct, skipped }
  const [waiting, setWaiting] = useState(false) // o som da pergunta ainda não começou
  const [loadError, setLoadError] = useState(false)
  const [outcome, setOutcome] = useState(null) // { result, xp, unlockAfter }
  const [record] = useState(() => readSkillRecord(skill))
  const answersRef = useRef([])
  const askedAtRef = useRef(0)
  const timerRef = useRef(0)
  const savedRef = useRef(false)
  const live = useRef({})
  const question = questions[index]
  const unlockAfter = PROFICIENCY.skills[skill].unlockAfter

  useEffect(() => () => clearTimeout(timerRef.current), [])

  // Cada pergunta: toca o som (se tiver) e começa a contar o tempo
  useEffect(() => {
    if (phase !== 'run') return
    askedAtRef.current = performance.now()
    if (!present) return
    let gone = false
    setWaiting(true)
    present(question).then((at) => {
      if (gone) return
      if (at === null) {
        setLoadError(true)
        setWaiting(false)
        return
      }
      setLoadError(false)
      askedAtRef.current = at
      timerRef.current = setTimeout(() => setWaiting(false), Math.max(0, at - performance.now()))
    })
    return () => {
      gone = true
    }
  }, [phase, index]) // de propósito: só uma pergunta nova toca o som

  function start() {
    answersRef.current = []
    savedRef.current = false
    setIndex(0)
    setPicked(null)
    setPhase('run')
  }

  function choose(id, skipped = false) {
    if (phase !== 'run' || picked || (waiting && !skipped)) return
    const correct = !skipped && id === question.answer
    const ms = Math.max(0, performance.now() - askedAtRef.current)
    answersRef.current.push({ key: question.key, correct, skipped, ms, choices: question.choices.length })
    setPicked({ id, correct, skipped })
    if (!skipped) (correct ? playCorrect : playWrong)()
    timerRef.current = setTimeout(advance, skipped ? 150 : PROFICIENCY.feedbackMs)
  }

  function advance() {
    if (index + 1 < questions.length) {
      setIndex((i) => i + 1)
      setPicked(null)
    } else finish()
  }

  // Fim: guarda a nota, dá o XP e mostra o resultado (uma vez só)
  function finish() {
    if (savedRef.current) return
    savedRef.current = true
    const { record: next, result } = recordTest(record, answersRef.current, Date.now())
    saveSkillRecord(skill, next)
    // O bônus de recorde só vale do segundo teste em diante (o primeiro é o ponto de partida)
    const xp = gainXp(testXp(result.score, record.tests ? record.best : result.score), 'test')
    setOutcome({ result, xp })
    setPhase('done')
  }

  live.current = { phase, question, choose }
  // Teclado: as teclas de cada habilidade respondem; 0 = Não sei
  useEffect(() => {
    const onKey = (e) => {
      const { phase: p, question: q, choose: pick } = live.current
      if (p !== 'run' || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.target.closest?.('input, select, textarea')) return
      if (e.key === '0') {
        e.preventDefault()
        pick(null, true)
        return
      }
      const id = keyFor?.(e, q)
      if (id !== undefined && id !== null) {
        e.preventDefault()
        pick(id)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [keyFor])

  const percent = (x) => Math.round(x * 100)
  const skillName = t(`tools.${skill}.name`)
  const ago = (at) => {
    const days = Math.floor((Date.now() - at) / 86400000)
    return days < 1 ? t('test.today') : days === 1 ? t('test.yesterday') : t('test.daysAgo', { n: days })
  }

  // ---------- Apresentação ----------
  if (phase === 'intro') {
    return (
      <section className="container pft">
        <header className="pft__head">
          <h1 className="pft__title">{t('test.title')}</h1>
          <p className="pft__skill">{skillName}</p>
          <p className="pft__lead">{t(`test.${skill}.about`, { n: questions.length })}</p>
        </header>
        <ul className="pft__rules">
          <li>{t('test.ruleFast', { s: PROFICIENCY.fast / 1000 })}</li>
          <li>{t('test.ruleWrong')}</li>
          <li>{t('test.ruleSame')}</li>
          <li>{t('test.ruleRadar')}</li>
        </ul>
        {record.tests > 0 && (
          <p className="pft__last">{t('test.last', { score: percent(record.score), when: ago(record.at) })}</p>
        )}
        <div className="pft__actions">
          <button type="button" className="btn btn--primary" onClick={start}>
            <Icon name="play" size={20} />
            {t('test.start')}
          </button>
          <button type="button" className="btn btn--ghost" onClick={onExit}>
            {t('test.back')}
          </button>
        </div>
      </section>
    )
  }

  // ---------- Resultado ----------
  if (phase === 'done') {
    const { result, xp } = outcome
    const delta = result.previous === null ? null : percent(result.score) - percent(result.previous)
    const label = (key) => itemLabel?.(key) ?? key
    const weak = Object.entries(result.items)
      .filter(([, credit]) => credit < PROFICIENCY.forgotten)
      .map(([key]) => key)
    const lists = [
      { id: 'forgotten', keys: result.forgotten },
      { id: 'learned', keys: result.learned },
      { id: 'weak', keys: weak },
    ].filter((list) => list.keys.length)
    const format = new Intl.NumberFormat(language)

    return (
      <section className="container pft pft--done">
        <header className="pft__head">
          <p className="pft__score" aria-live="polite">
            <span className="pft__score-value">{percent(result.score)}%</span>
            <span className="pft__score-label">{t('test.scoreLabel', { skill: skillName })}</span>
          </p>
          <p className="pft__delta" data-trend={delta === null ? undefined : delta > 0 ? 'up' : delta < 0 ? 'down' : 'same'}>
            {delta === null
              ? t('test.firstResult')
              : delta === 0
                ? t('test.same')
                : t(delta > 0 ? 'test.up' : 'test.down', { n: Math.abs(delta) })}
          </p>
        </header>

        <dl className="pft__facts">
          {['right', 'fast', 'wrong', 'skipped'].map((id) => (
            <div key={id} className="pft__fact" data-kind={id}>
              <dt>{t(`test.facts.${id}`, { s: PROFICIENCY.fast / 1000 })}</dt>
              <dd>
                {result[id]}
                <span className="pft__of"> / {result.total}</span>
              </dd>
            </div>
          ))}
        </dl>

        {renderSummary?.(result.items)}

        {lists.map((list) => (
          <div key={list.id} className="pft__list" data-kind={list.id}>
            <h2 className="pft__list-title">{t(`test.lists.${list.id}`, { n: list.keys.length })}</h2>
            <ul className="pft__chips">
              {list.keys.slice(0, 24).map((key) => (
                <li key={key}>{label(key)}</li>
              ))}
              {list.keys.length > 24 && <li className="pft__more">{t('test.more', { n: list.keys.length - 24 })}</li>}
            </ul>
          </div>
        ))}
        {result.previous === null && <p className="pft__note">{t('test.firstNote')}</p>}

        <p className="pft__xp">
          <Icon name="star" size={18} />
          {t('test.xp', { xp: format.format(xp) })}
        </p>
        <p className="pft__note">{t('test.nextTest', { n: unlockAfter })}</p>
        <div className="pft__actions">
          <button type="button" className="btn btn--primary" onClick={onExit}>
            {t('test.backPractice')}
          </button>
        </div>
      </section>
    )
  }

  // ---------- Perguntas ----------
  const answered = Boolean(picked)
  return (
    <section className="container pft pft--run">
      <div className="pft__bar">
        <p className="pft__count">{t('test.count', { n: index + 1, total: questions.length })}</p>
        <div
          className="pft__progress"
          role="progressbar"
          aria-label={t('test.progress')}
          aria-valuemin={0}
          aria-valuemax={questions.length}
          aria-valuenow={index}
        >
          <span style={{ '--done': index / questions.length }} />
        </div>
        <button type="button" className="pft__quit" onClick={onExit}>
          {t('test.quit')}
        </button>
      </div>

      <div className="pft__stage" data-tone={picked && !picked.skipped ? (picked.correct ? 'correct' : 'wrong') : undefined}>
        {renderStage({ question, answered, waiting, replay: present ? () => present(question) : null })}
      </div>
      {loadError && <p className="pft__error">{t('ear.loadError')}</p>}

      <p className="fbt__prompt pft__prompt">{question.prompt}</p>
      <div
        className="pft__choices"
        role="group"
        aria-label={question.prompt}
        style={{ '--choice': question.choiceWidth ?? choiceWidth }}
        data-wide={parseFloat(question.choiceWidth ?? choiceWidth) > 5 || undefined}
      >
        {question.choices.map((c) => (
          <button
            key={c.id}
            type="button"
            className="fbt__note pft__choice"
            data-state={picked && picked.id === c.id ? (picked.correct ? 'correct' : 'wrong') : undefined}
            aria-disabled={answered || waiting}
            aria-keyshortcuts={c.key}
            onClick={() => choose(c.id)}
          >
            <span className="fbt__note-name">{c.label}</span>
            {c.alt && <span className="fbt__note-alt">{c.alt}</span>}
          </button>
        ))}
      </div>
      <div className="pft__skip-row">
        <button type="button" className="btn btn--ghost pft__skip" aria-disabled={answered} aria-keyshortcuts="0" onClick={() => choose(null, true)}>
          {t('test.skip')}
        </button>
        <p className="pft__keys">{t(`test.${skill}.keys`)}</p>
      </div>
    </section>
  )
}
