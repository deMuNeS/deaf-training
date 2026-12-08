import { useEffect, useRef, useState } from 'react'
import { playCorrect, playWrong } from '../../audio/feedbackSounds.js'
import { stopNotes } from '../../audio/referenceTone.js'
import Icon from '../../components/Icon.jsx'
import { EAR_TOOL } from '../../config.js'
import { useI18n } from '../../i18n/I18nContext.jsx'
import { inPlay, nextItem, pickItem } from '../../music/ear.js'
import { countOf, earItemMastery, itemWeights, readEarProgress, recordAnswer, saveEarProgress } from '../../progress/earProgress.js'
import { rewardPractice } from '../../progress/rewards.js'
import { IDLE_MS } from '../../progress/mastery.js'
import { nextProbe, saveAnswer } from '../../progress/proficiency.js'
import { EarStage, ItemPicker, UnlockLevel } from './parts.jsx'

// Item do domínio de ouvido (src/progress/proficiency.js). Notas sem referência (ouvido absoluto) não entram
const DOMAIN_PREFIX = { reference: 'note', interval: 'interval', chord: 'chord' }
const domainKey = (track, item) => (DOMAIN_PREFIX[track] ? `${DOMAIN_PREFIX[track]}-${item}` : null)

// Exercício de ouvido com botões de resposta: o site toca algo (uma nota, um intervalo, um acorde)
// e a pessoa escolhe o que é. Serve para vários exercícios; cada um diz:
// - prefix: onde ficam os textos dele (ear.<prefix>.* em src/i18n); track: a trilha do progresso;
// - order: os itens na ordem em que vão sendo liberados; start: quantos começam liberados;
// - allItems: todos os itens, na ordem dos botões; label(item): nomes do item;
// - makeQuestion(item): monta a pergunta ({ item, ... }); playQuestion(q): toca e devolve o instante
//   (performance.now) em que o último som começa, ou null se não tocou;
// - compare(q, escolhido): toca o que a pessoa respondeu e o certo; hearNew(item): toca um item novo;
// - keyToItem(evento): item da tecla apertada (ou undefined).
export default function EarQuiz({
  prefix,
  track,
  order,
  start,
  allItems,
  label,
  makeQuestion,
  playQuestion,
  compare,
  hearNew,
  keyToItem,
  settings,
  update,
  presets,
  wordy = false, // nomes compridos nos botões (ex.: 3ªM): letra menor
  autoStart,
  onStart,
}) {
  const { t } = useI18n()
  const [progress, setProgress] = useState(readEarProgress)
  const [question, setQuestion] = useState(null)
  const [waiting, setWaiting] = useState(false) // true até o som da pergunta começar (não dá para responder antes)
  const [result, setResult] = useState(null) // { correct, chosen }
  const [newItem, setNewItem] = useState(null) // item que acabou de ser liberado
  const [session, setSession] = useState({ right: 0, total: 0 })
  const [loadError, setLoadError] = useState(false)
  const askedAtRef = useRef(0)
  const probeRef = useRef(null) // item sendo medido em segredo nesta pergunta (ou null)
  const timersRef = useRef([])
  const nextRef = useRef(null)
  const liveRef = useRef({})

  const custom = settings.pick === 'custom'
  const count = countOf(progress, track, start)
  const unlocked = inPlay(order, count)
  const items = allItems.filter((item) => (custom ? settings.custom.includes(item) : unlocked.includes(item)))

  const clearTimers = () => {
    timersRef.current.forEach(clearTimeout)
    timersRef.current = []
  }
  const later = (fn, ms) => timersRef.current.push(setTimeout(fn, ms))

  // Sair do exercício cala o som e os timers
  useEffect(
    () => () => {
      clearTimers()
      stopNotes()
    },
    [],
  )

  async function play(q) {
    clearTimers()
    setWaiting(true)
    const at = await playQuestion(q)
    if (liveRef.current.question !== q) return // já veio outra pergunta
    if (at === null) {
      setLoadError(true)
      setWaiting(false)
      return
    }
    setLoadError(false)
    askedAtRef.current = at
    later(() => setWaiting(false), Math.max(0, at - performance.now()))
  }

  function ask(prevItem = question?.item ?? null) {
    // Às vezes a pergunta é uma medição discreta do domínio (um item que não aparece há um tempo)
    const probe = nextProbe('ear', items.map((i) => domainKey(track, i)).filter(Boolean))
    probeRef.current = probe
    const item =
      items.find((i) => probe && domainKey(track, i) === probe) ??
      pickItem({ items, weights: itemWeights(progress, track, items), prev: prevItem })
    const q = makeQuestion(item)
    liveRef.current.question = q
    setQuestion(q)
    setResult(null)
    setNewItem(null)
    onStart?.()
    play(q)
  }

  function answer(item) {
    if (!question || result || waiting) return
    const correct = item === question.item
    const ms = Math.max(0, performance.now() - askedAtRef.current)
    const { progress: next, unlocked: gotNew } = recordAnswer(progress, {
      track,
      item: question.item,
      correct,
      ms,
      now: Date.now(),
      tracked: !custom,
      idleMs: IDLE_MS,
      total: order.length,
      start,
    })
    setProgress(next)
    saveEarProgress(next)
    const key = domainKey(track, question.item)
    if (key) saveAnswer('ear', key, { probe: probeRef.current === key, correct, ms, choices: items.length })
    probeRef.current = null
    rewardPractice('ear', { correct, mastery: earItemMastery(progress, track, question.item), ms: Math.min(ms, IDLE_MS) })
    if (gotNew) setNewItem(nextItem(order, count))
    setSession((s) => ({ right: s.right + (correct ? 1 : 0), total: s.total + 1 }))
    setResult({ correct, chosen: item })
    clearTimers()
    if (correct) {
      playCorrect()
      // Item novo liberado: espera a pessoa ouvir a novidade antes de seguir
      if (!gotNew) later(() => liveRef.current.ask(), EAR_TOOL.autoNextMs)
    } else {
      playWrong()
      requestAnimationFrame(() => nextRef.current?.focus()) // o foco vai para "Próxima"
    }
  }

  // Começa sozinho quando a pessoa já tinha começado (ex.: trocou o modo)
  useEffect(() => {
    if (autoStart) ask(null)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Tirou da lista o item da pergunta atual: pergunta outra
  const itemsKey = items.join(',')
  useEffect(() => {
    if (question && !result && !items.includes(question.item)) ask(null)
  }, [itemsKey]) // eslint-disable-line react-hooks/exhaustive-deps

  // Teclado: as teclas do exercício respondem; Espaço ouve de novo; Enter passa para a próxima
  liveRef.current.answer = answer
  liveRef.current.ask = () => ask()
  liveRef.current.replay = () => (question ? play(question) : ask(null))
  liveRef.current.result = result
  liveRef.current.items = items
  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
      if (e.target.closest?.('input, select, textarea')) return
      const live = liveRef.current
      const onButton = e.target.closest?.('button, summary, a')
      if (e.key === ' ' && !onButton) {
        e.preventDefault()
        live.replay()
        return
      }
      if (e.key === 'Enter' && !onButton && live.result && !live.result.correct) {
        live.ask()
        return
      }
      const item = keyToItem?.(e, live.items)
      if (item !== undefined && live.items.includes(item)) live.answer(item)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- Textos ----------
  const started = question !== null
  const name = (item) => label(item).full
  let prompt = t('ear.startPrompt')
  if (started && result) {
    prompt = result.correct
      ? t(`ear.${prefix}.correct`, { item: name(question.item) })
      : t(`ear.${prefix}.wrong`, { item: name(question.item), chosen: name(result.chosen) })
  } else if (started) prompt = waiting ? t(`ear.${prefix}.wait`) : t(`ear.${prefix}.ask`)
  const tone = !result ? 'ask' : result.correct ? 'correct' : 'wrong'
  const cols = items.length > 7 ? Math.ceil(items.length / 2) : items.length

  return (
    <>
      <EarStage started={started} waiting={waiting} tone={tone} prompt={prompt} onPlay={() => liveRef.current.replay()} />

      <div
        className={`fbt__answers ear__answers${wordy ? ' ear__answers--words' : ''}`}
        role="group"
        aria-label={t(`ear.${prefix}.answers`)}
        style={{ '--count': items.length, '--cols': cols }}
      >
        {items.map((item) => {
          let state
          if (result && item === result.chosen) state = result.correct ? 'correct' : 'wrong'
          else if (result && !result.correct && item === question.item) state = 'answer' // mostra qual era
          const { name: short, alt, full } = label(item)
          return (
            <button
              key={item}
              type="button"
              className="fbt__note"
              data-state={state}
              data-new={item === newItem || undefined}
              aria-label={full}
              aria-disabled={!started || Boolean(result) || waiting}
              onClick={() => answer(item)}
            >
              <span className="fbt__note-name">{short}</span>
              {alt && <span className="fbt__note-alt">{alt}</span>}
            </button>
          )
        })}
      </div>

      {/* Embaixo das respostas, para os botões não mudarem de lugar */}
      {newItem !== null && (
        <div className="ear__new" role="status">
          <p>{t(`ear.${prefix}.newItem`, { item: name(newItem) })}</p>
          <button type="button" className="btn btn--ghost" onClick={() => hearNew(newItem)}>
            <Icon name="sound" size={20} />
            {t(`ear.${prefix}.hearNew`)}
          </button>
          <button type="button" className="btn btn--primary" onClick={() => ask()}>
            {t('ear.next')}
          </button>
        </div>
      )}

      {result && !result.correct && (
        <div className="ear__actions">
          {compare && (
            <button type="button" className="btn btn--ghost" onClick={() => compare(question, result.chosen)}>
              <Icon name="sound" size={20} />
              {t(`ear.${prefix}.compare`)}
            </button>
          )}
          <button type="button" ref={nextRef} className="btn btn--primary" onClick={() => ask()}>
            {t('ear.next')}
          </button>
        </div>
      )}
      {loadError && (
        <p className="ear__error" role="alert">
          {t('ear.loadError')}
        </p>
      )}

      <p className="sr-only" aria-live="polite">
        {started ? prompt : ''}
      </p>

      <UnlockLevel
        prefix={prefix}
        label={label}
        items={items}
        coming={nextItem(order, count)}
        recent={progress.recent[track] ?? []}
        custom={custom}
      />

      <div className="fbt__footer">
        {session.total > 0 && <p className="fbt__stats">{t('ear.session', session)}</p>}
        <ItemPicker
          prefix={prefix}
          allItems={allItems}
          label={label}
          settings={settings}
          update={update}
          presets={presets}
        />
        <p className="fbt__hint">{t(`ear.${prefix}.keyboardHint`)}</p>
      </div>
    </>
  )
}
