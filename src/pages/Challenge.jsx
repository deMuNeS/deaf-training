import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useAccount } from '../account/AccountContext.jsx'
import { supabase } from '../account/supabase.js'
import Icon from '../components/Icon.jsx'
import { ACCOUNTS, CHALLENGE } from '../config.js'
import { useI18n } from '../i18n/I18nContext.jsx'

// Desafio do dia: 7 perguntas de música e cultura, iguais para todo mundo.
// O servidor (Supabase) escolhe as perguntas, conta o tempo e confere as respostas;
// esta página só mostra e envia. Ver supabase/03_desafio.sql e supabase/functions/desafio-resposta.

// Erros que querem dizer "o banco ainda não tem o desafio" (o SQL não foi rodado)
const NOT_READY = new Set(['PGRST202', 'PGRST205', '42883', '42P01'])

async function call(name, args) {
  const { data, error } = await supabase.rpc(name, args)
  if (error) throw error
  return data
}

export default function Challenge() {
  const { t } = useI18n()
  const account = useAccount()

  let body
  if (!supabase) body = <p className="scl__panel chl__card">{t('challenge.unavailable')}</p>
  else if (account.loading) body = null
  else if (!account.user) body = <SignInFirst />
  else body = <Game key={account.user.id} />

  return (
    <section className="container chl">
      <header className="fbt__head">
        <div>
          <h1 className="fbt__title">{t('challenge.title')}</h1>
          <p className="fbt__intro">{t('challenge.intro')}</p>
        </div>
      </header>
      {body}
    </section>
  )
}

function SignInFirst() {
  const { t } = useI18n()
  return (
    <div className="chl__grid">
      <div className="scl__panel chl__card">
        <h2 className="acct__panel-title">{t('challenge.signInTitle')}</h2>
        <p className="acct__hint">{t('challenge.signInText')}</p>
        <Link className="btn btn--primary chl__go" to={ACCOUNTS.path}>
          <Icon name="user" size={20} />
          {t('challenge.signIn')}
        </Link>
      </div>
      <Rules />
    </div>
  )
}

// Regras e o que vale cada faixa de raridade
function Rules() {
  const { t } = useI18n()
  return (
    <div className="scl__panel chl__card">
      <h2 className="acct__panel-title">{t('challenge.rulesTitle')}</h2>
      <ul className="chl__rules">
        {[0, 1, 2, 3].map((i) => (
          <li key={i}>{t(`challenge.rules.${i}`)}</li>
        ))}
      </ul>
      <h3 className="chl__subtitle">{t('challenge.tiersTitle')}</h3>
      <ol className="chl__tiers">
        {[5, 4, 3, 2, 1, 0].map((i) => (
          <li key={i} data-tier={i + 1}>
            <span className="chl__tier-name">{t(`challenge.tiers.${i}`)}</span>
            <span className="chl__tier-hint">{t(`challenge.tierHints.${i}`)}</span>
            <span className="chl__tier-points">{t('challenge.points', { n: [10, 25, 45, 65, 85, 100][i] })}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}

function Game() {
  const { t } = useI18n()
  const [state, setState] = useState({ status: 'loading' })
  const [feedback, setFeedback] = useState(null) // pergunta que acabou de ser respondida
  const [busy, setBusy] = useState(false)
  const [sendError, setSendError] = useState(false)

  const fail = (error) => setState({ status: NOT_READY.has(error?.code) ? 'notReady' : 'error' })
  const run = async (work) => {
    setBusy(true)
    try {
      const data = await work()
      setState({ status: 'ready', ...data })
      return data
    } catch (error) {
      fail(error)
      return null
    } finally {
      setBusy(false)
    }
  }

  const load = useCallback(async () => {
    try {
      const data = await call('challenge_status')
      setState({ status: 'ready', ...data })
    } catch (error) {
      setState({ status: NOT_READY.has(error?.code) ? 'notReady' : 'error' })
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const start = (slot) => {
    setFeedback(null)
    setSendError(false)
    run(() => call('challenge_start', { p_slot: slot }))
  }

  // Sem texto (pulou ou o tempo acabou): o servidor decide qual dos dois foi
  const skip = async (slot) => {
    if (await run(() => call('challenge_skip', { p_slot: slot }))) setFeedback(slot)
  }

  const answer = async (slot, text) => {
    setSendError(false)
    let sent = true
    setBusy(true)
    try {
      const { error } = await supabase.functions.invoke(CHALLENGE.functionName, { body: { slot, answer: text } })
      if (error) sent = false
    } catch {
      sent = false
    }
    const data = await run(() => call('challenge_status'))
    const play = data?.plays.find((p) => p.slot === slot)
    if (play?.status === 'open') setSendError(!sent)
    else if (play) setFeedback(slot)
  }

  if (state.status === 'loading') return null
  if (state.status !== 'ready') {
    return (
      <div className="scl__panel chl__card" role="alert">
        <p>{t(state.status === 'notReady' ? 'challenge.notReady' : 'challenge.loadError')}</p>
        <button type="button" className="btn btn--ghost chl__go" onClick={load}>
          {t('challenge.retry')}
        </button>
      </div>
    )
  }

  const plays = state.plays ?? []
  const total = state.total || CHALLENGE.questions
  const current = plays.find((p) => p.status === 'open')
  const closed = plays.filter((p) => p.status !== 'open').length
  const shown = feedback !== null ? plays.find((p) => p.slot === feedback) : null

  if (shown) {
    const last = shown.slot + 1 >= total
    return (
      <Feedback
        play={shown}
        total={total}
        busy={busy}
        last={last}
        onNext={() => (last ? setFeedback(null) : start(shown.slot + 1))}
      />
    )
  }
  if (current) {
    return (
      <Question
        key={current.slot}
        play={current}
        total={total}
        busy={busy}
        sendError={sendError}
        onAnswer={(text) => answer(current.slot, text)}
        onSkip={() => skip(current.slot)}
      />
    )
  }
  if (closed >= total) return <Results number={state.number} plays={plays} />

  return (
    <div className="chl__grid">
      <div className="scl__panel chl__card chl__intro">
        <p className="chl__number">{t('challenge.number', { n: state.number })}</p>
        <p className="chl__progress-text">{t('challenge.question', { n: Math.min(closed + 1, total), total })}</p>
        <button type="button" className="btn btn--primary chl__go" onClick={() => start(closed)} disabled={busy}>
          <Icon name="play" size={20} />
          {closed > 0 ? t('challenge.resume') : t('challenge.start')}
        </button>
      </div>
      <Rules />
    </div>
  )
}

// Barra do tempo. O tempo de verdade é o do servidor: aqui é só para a pessoa ver.
function Countdown({ seconds, onEnd }) {
  const { t } = useI18n()
  const [left, setLeft] = useState(seconds)
  const endRef = useRef(onEnd)
  useEffect(() => {
    endRef.current = onEnd
  })
  useEffect(() => {
    const deadline = performance.now() + seconds * 1000
    const id = setInterval(() => {
      const rest = Math.max(0, (deadline - performance.now()) / 1000)
      setLeft(rest)
      if (rest <= 0) {
        clearInterval(id)
        endRef.current()
      }
    }, 100)
    return () => clearInterval(id)
  }, [seconds])

  const whole = Math.ceil(left)
  return (
    <div className="chl__timer" role="timer" aria-label={t('challenge.timeLeft', { n: whole })} data-low={left <= 6 || undefined}>
      <span className="chl__timer-bar" aria-hidden="true">
        <span style={{ '--left': left / CHALLENGE.seconds }} />
      </span>
      <span className="chl__timer-num" aria-hidden="true">
        {whole}
      </span>
    </div>
  )
}

function Question({ play, total, busy, sendError, onAnswer, onSkip }) {
  const { t, language } = useI18n()
  const [text, setText] = useState('')
  const [ended, setEnded] = useState(false)
  const inputId = useId()
  const inputRef = useRef(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const send = (event) => {
    event?.preventDefault()
    if (busy) return
    if (text.trim()) onAnswer(text.trim())
    else onSkip()
  }

  // Acabou o tempo: manda o que já foi escrito (o servidor ainda aceita por uns segundos)
  const timeUp = () => {
    setEnded(true)
    send()
  }

  return (
    <form className="scl__panel chl__card chl__question" onSubmit={send}>
      <div className="chl__question-head">
        <p className="chl__progress-text">{t('challenge.question', { n: play.slot + 1, total })}</p>
        <Countdown seconds={Number(play.seconds_left) || 0} onEnd={timeUp} />
      </div>
      <h2 className="chl__prompt">{language === 'pt-BR' ? play.text_pt : play.text_en}</h2>
      <label className="chl__label" htmlFor={inputId}>
        {t('challenge.answerLabel')}
      </label>
      <div className="chl__answer">
        <input
          id={inputId}
          ref={inputRef}
          type="text"
          maxLength={80}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck="false"
          enterKeyHint="send"
          value={text}
          disabled={busy || ended}
          onChange={(event) => setText(event.target.value)}
        />
        <button type="submit" className="btn btn--primary" disabled={busy || ended || !text.trim()}>
          {busy ? t('challenge.checking') : t('challenge.answer')}
        </button>
      </div>
      <div className="chl__question-foot">
        <button type="button" className="chl__skip" onClick={onSkip} disabled={busy || ended}>
          <Icon name="skip" size={18} />
          {t('challenge.skip')}
        </button>
        <p className="acct__message chl__error" role="alert">
          {sendError ? t('challenge.sendError') : ''}
        </p>
      </div>
    </form>
  )
}

// O que aconteceu com a resposta que acabou de ser dada
function Feedback({ play, total, busy, last, onNext }) {
  const { t } = useI18n()
  const nextRef = useRef(null)
  useEffect(() => {
    nextRef.current?.focus()
  }, [])

  return (
    <div className="scl__panel chl__card chl__feedback">
      <p className="chl__progress-text">{t('challenge.question', { n: play.slot + 1, total })}</p>
      <div className="chl__verdict" role="status" data-tier={play.tier ?? undefined}>
        <Verdict play={play} />
      </div>
      {play.tier && <p className="acct__hint">{t('challenge.changeNote')}</p>}
      <button ref={nextRef} type="button" className="btn btn--primary chl__go" onClick={onNext} disabled={busy}>
        {last ? t('challenge.seeResults') : t('challenge.next')}
        <Icon name="arrow" size={20} />
      </button>
    </div>
  )
}

function Verdict({ play }) {
  const { t, language } = useI18n()
  const name = language === 'pt-BR' ? play.name_pt : play.name_en
  if (play.status === 'skipped') return <p className="chl__verdict-title">{t('challenge.skipped')}</p>
  if (play.status !== 'answered') return <p className="chl__verdict-title">{t('challenge.late')}</p>
  if (!play.checked) {
    return (
      <>
        <p className="chl__verdict-title">{t('challenge.unchecked')}</p>
        <p className="acct__hint">{t('challenge.uncheckedText')}</p>
      </>
    )
  }
  if (!play.valid) {
    return (
      <>
        <p className="chl__verdict-title">{t('challenge.invalid')}</p>
        <p className="acct__hint">{t('challenge.invalidText', { answer: play.raw })}</p>
      </>
    )
  }
  return (
    <>
      <p className="chl__verdict-name">{name}</p>
      <p className="chl__verdict-title">{t(`challenge.tiers.${play.tier - 1}`)}</p>
      <p className="chl__verdict-points">{t('challenge.pointsLong', { n: play.points })}</p>
    </>
  )
}

function Results({ number, plays }) {
  const { t, language } = useI18n()
  const [copied, setCopied] = useState(false)
  const points = plays.reduce((sum, p) => sum + (p.points ?? 0), 0)
  const name = (item) => (language === 'pt-BR' ? item.name_pt : item.name_en)

  const share = async () => {
    const squares = plays.map((p) => (p.tier ? CHALLENGE.shareTiers[p.tier - 1] : CHALLENGE.shareMiss)).join('')
    const link = `${location.origin}${location.pathname}#${CHALLENGE.path}`
    const text = `${t('challenge.shareText', { n: number, points, max: CHALLENGE.maxPoints })}\n${squares}\n${link}`
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // sem permissão para copiar: não faz nada
    }
  }

  return (
    <div className="chl__results">
      <div className="scl__panel chl__card chl__score">
        <p className="chl__number">{t('challenge.number', { n: number })}</p>
        <p className="chl__total">
          <span className="chl__total-num">{points}</span>
          <span className="chl__total-of">{t('challenge.totalOf', { max: CHALLENGE.maxPoints })}</span>
        </p>
        <ol className="chl__strip" aria-hidden="true">
          {plays.map((p) => (
            <li key={p.slot} data-tier={p.tier ?? undefined} />
          ))}
        </ol>
        <button type="button" className="btn btn--ghost chl__go" onClick={share}>
          {copied ? t('challenge.copied') : t('challenge.share')}
        </button>
        <p className="acct__hint">{t('challenge.changeNote')}</p>
        <p className="acct__hint">{t('challenge.comeBack')}</p>
      </div>

      <ol className="chl__list">
        {plays.map((p) => (
          <li key={p.slot} className="scl__panel chl__item">
            <div className="chl__item-head">
              <p className="chl__item-prompt">{language === 'pt-BR' ? p.text_pt : p.text_en}</p>
              <span className="chl__chip" data-tier={p.tier ?? undefined}>
                {p.tier ? t('challenge.points', { n: p.points }) : '0'}
              </span>
            </div>
            <p className="chl__item-answer">
              {p.status === 'answered'
                ? t('challenge.yourAnswer', { answer: p.valid ? name(p) : p.raw })
                : t(p.status === 'skipped' ? 'challenge.skipped' : 'challenge.late')}
            </p>
            {p.tier && (
              <p className="chl__item-tier" data-tier={p.tier}>
                {t(`challenge.tiers.${p.tier - 1}`)}
              </p>
            )}
            {p.top?.length > 0 && (
              <p className="chl__item-top">
                <span>{t('challenge.topAnswers')}: </span>
                {p.top.map((item) => `${name(item)} (${item.share}%)`).join(', ')}
              </p>
            )}
          </li>
        ))}
      </ol>

      <Ranking />
    </div>
  )
}

function Ranking() {
  const { t } = useI18n()
  const account = useAccount()
  const [ranking, setRanking] = useState(null)

  useEffect(() => {
    let alive = true
    call('challenge_ranking')
      .then((data) => alive && setRanking(data))
      .catch(() => alive && setRanking({ top: [], players: 0 }))
    return () => {
      alive = false
    }
  }, [])

  return (
    <div className="scl__panel chl__card chl__ranking">
      <h2 className="acct__panel-title">{t('challenge.rankingTitle')}</h2>
      {ranking && ranking.top.length === 0 && <p className="acct__hint">{t('challenge.rankingEmpty')}</p>}
      {ranking && ranking.top.length > 0 && (
        <ol className="chl__rank">
          {ranking.top.map((row) => (
            <li key={row.username} data-me={row.me || undefined}>
              <span className="chl__rank-pos">{row.pos}</span>
              <span className="chl__rank-name">@{row.username}</span>
              <span className="chl__rank-points">{row.points}</span>
            </li>
          ))}
        </ol>
      )}
      {ranking?.me && <p className="acct__hint">{t('challenge.rankingYou', { pos: ranking.me.pos, players: ranking.players })}</p>}
      {!account.username && (
        <p className="acct__hint">
          {t('challenge.needUsername')} <Link to={ACCOUNTS.path}>{t('challenge.chooseUsername')}</Link>
        </p>
      )}
    </div>
  )
}
