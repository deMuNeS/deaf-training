import { useEffect, useRef, useState } from 'react'
import { playCorrect } from '../../audio/feedbackSounds.js'
import { playNotes, stopNotes } from '../../audio/referenceTone.js'
import { EAR_TOOL } from '../../config.js'
import useMicNote from '../../hooks/useMicNote.js'
import { useI18n } from '../../i18n/I18nContext.jsx'
import { EAR_ORDER, inPlay, nextItem, pickHeight, pickItem } from '../../music/ear.js'
import { countOf, itemWeights, readEarProgress, recordAnswer, saveEarProgress } from '../../progress/earProgress.js'
import { IDLE_MS } from '../../progress/mastery.js'
import { noteLabel, noteName, NOTE_PRESETS, PCS } from './noteNames.js'
import { EarStage, ItemPicker, MicBlock, UnlockLevel } from './parts.jsx'

// "Ache no violão": o site toca uma nota e a pessoa procura e toca a mesma nota no violão.
// O microfone confere. Ele só começa a ouvir depois que a nota do site termina,
// senão escutaria o próprio alto-falante. Achar de primeira conta como acerto (é o que libera notas novas).
const TRACK = 'find'
const LISTEN_AFTER_MS = 250 // folga depois que a nota do site para de soar

export default function FindNote({ settings, update }) {
  const { t } = useI18n()
  const { mic, start: startMic, stop: stopMic, noteRef } = useMicNote()
  const [progress, setProgress] = useState(readEarProgress)
  const [question, setQuestion] = useState(null) // { item: classe da nota, midi }
  const [listening, setListening] = useState(false) // o microfone está conferindo
  const [heard, setHeard] = useState(null) // a última nota errada que a pessoa tocou (MIDI)
  const [result, setResult] = useState(null) // { found, attempts }
  const [newItem, setNewItem] = useState(null)
  const [session, setSession] = useState({ right: 0, total: 0 })
  const [loadError, setLoadError] = useState(false)
  const askedAtRef = useRef(0)
  const attemptsRef = useRef(0)
  const lastRef = useRef(null) // a nota que já foi contada (só conta de novo depois de mudar ou silenciar)
  const timersRef = useRef([])
  const liveRef = useRef({})

  const exact = settings.octave === 'exact'
  const custom = settings.pick === 'custom'
  const count = countOf(progress, TRACK)
  const unlocked = inPlay(EAR_ORDER, count)
  const items = PCS.filter((pc) => (custom ? settings.custom.includes(pc) : unlocked.includes(pc)))
  const micOn = mic === 'on'

  const clearTimers = () => {
    timersRef.current.forEach(clearTimeout)
    timersRef.current = []
  }
  const later = (fn, ms) => timersRef.current.push(setTimeout(fn, ms))

  useEffect(
    () => () => {
      clearTimers()
      stopNotes()
    },
    [],
  )

  async function play(q) {
    clearTimers()
    setListening(false)
    const at = await playNotes([q.midi], { gap: 1, length: EAR_TOOL.noteSeconds })
    if (liveRef.current.question !== q) return
    if (at === null) return setLoadError(true)
    setLoadError(false)
    if (!askedAtRef.current) askedAtRef.current = at // o tempo conta da primeira vez que a nota tocou
    const listenAt = at + EAR_TOOL.noteSeconds * 1000 + LISTEN_AFTER_MS
    later(() => {
      lastRef.current = noteRef.current // a nota que já soava antes não conta
      setListening(true)
    }, Math.max(0, listenAt - performance.now()))
  }

  function ask() {
    const item = pickItem({ items, weights: itemWeights(progress, TRACK, items), prev: question?.item ?? null })
    const q = { item, midi: pickHeight(item) }
    liveRef.current.question = q
    askedAtRef.current = 0
    attemptsRef.current = 0
    setQuestion(q)
    setResult(null)
    setHeard(null)
    setNewItem(null)
    play(q)
  }

  // Achou (found) ou pediu para ver a resposta
  function finish(found) {
    clearTimers()
    setListening(false)
    const attempts = attemptsRef.current
    const firstTry = found && attempts === 0
    const ms = Math.max(0, performance.now() - askedAtRef.current)
    const { progress: next, unlocked: gotNew } = recordAnswer(progress, {
      track: TRACK,
      item: question.item,
      correct: firstTry,
      ms,
      now: Date.now(),
      tracked: !custom,
      idleMs: IDLE_MS,
      speed: 'earGuitar',
    })
    setProgress(next)
    saveEarProgress(next)
    if (gotNew) setNewItem(nextItem(EAR_ORDER, count))
    setSession((s) => ({ right: s.right + (firstTry ? 1 : 0), total: s.total + 1 }))
    setResult({ found, attempts })
    if (found) {
      playCorrect()
      if (!gotNew) later(() => liveRef.current.ask(), EAR_TOOL.autoNextMs + 700)
    } else {
      playNotes([question.midi], { gap: 1, length: EAR_TOOL.noteSeconds }) // mostra e toca a nota certa
    }
  }

  // Confere a nota do microfone umas 25 vezes por segundo enquanto está ouvindo
  useEffect(() => {
    if (!listening || !micOn || result || !question) return
    const timer = setInterval(() => {
      const midi = noteRef.current
      if (midi === null) {
        lastRef.current = null // silêncio: a mesma nota pode contar de novo
        return
      }
      if (midi === lastRef.current) return
      lastRef.current = midi
      const hit = exact ? midi === question.midi : midi % 12 === question.item
      if (hit) {
        liveRef.current.finish(true)
      } else {
        attemptsRef.current++
        setHeard(midi)
      }
    }, 40)
    return () => clearInterval(timer)
  }, [listening, micOn, result, question, exact, noteRef])

  // Teclado: Espaço ouve de novo; Enter passa para a próxima depois do resultado
  liveRef.current.finish = finish
  liveRef.current.ask = ask
  liveRef.current.replay = () => (question ? play(question) : ask())
  liveRef.current.result = result
  liveRef.current.micOn = micOn
  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
      if (e.target.closest?.('input, select, textarea, button, summary, a')) return
      const live = liveRef.current
      if (!live.micOn) return
      if (e.key === ' ') {
        e.preventDefault()
        live.replay()
      } else if (e.key === 'Enter' && live.result) live.ask()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // ---------- Textos ----------
  const started = question !== null
  const name = (pc) => noteLabel(pc).full
  const heardName = (midi) => (exact ? `${noteName(midi % 12)}${Math.floor(midi / 12) - 1}` : noteName(midi % 12))
  let prompt = t('ear.startPrompt')
  if (result) {
    if (!result.found) prompt = t('ear.find.revealed', { item: name(question.item) })
    else if (result.attempts === 0) prompt = t('ear.find.firstTry', { item: name(question.item) })
    else prompt = t('ear.find.found', { item: name(question.item), n: result.attempts + 1 })
  } else if (started) {
    if (!listening) prompt = t('ear.find.wait')
    else if (heard !== null) prompt = t('ear.find.notIt', { played: heardName(heard) })
    else prompt = t('ear.find.ask')
  }
  const tone = !result ? 'ask' : result.found ? 'correct' : 'wrong'

  return (
    <>
      <div className="ear__setup">
        <div className="fbt__modes seg" role="group" aria-label={t('ear.find.octaveLabel')}>
          {['any', 'exact'].map((o) => (
            <button
              key={o}
              type="button"
              className="fbt__chip"
              aria-pressed={settings.octave === o}
              onClick={() => update({ octave: o })}
            >
              {t(o === 'any' ? 'ear.find.octaveAny' : 'ear.find.octaveExact')}
            </button>
          ))}
        </div>
        <p className="ear__muted">{t(exact ? 'ear.find.octaveExactHint' : 'ear.find.octaveAnyHint')}</p>
      </div>

      {!micOn ? (
        <MicBlock text={t('ear.find.micText')} mic={mic} onStart={startMic} />
      ) : (
        <>
          <EarStage
            started={started}
            waiting={started && !listening && !result}
            tone={tone}
            prompt={prompt}
            onPlay={() => liveRef.current.replay()}
          />
          {/* Ouvindo: um aviso discreto de que o microfone está conferindo */}
          {listening && !result && (
            <p className="ear__listening">
              <span aria-hidden="true" />
              {t('ear.find.listening')}
            </p>
          )}

          <div className="ear__actions">
            {started && !result && (
              <button type="button" className="btn btn--ghost" onClick={() => finish(false)} disabled={!listening}>
                {t('ear.find.reveal')}
              </button>
            )}
            {result && (
              <button type="button" className="btn btn--primary" onClick={ask}>
                {t('ear.next')}
              </button>
            )}
          </div>
        </>
      )}

      {newItem !== null && (
        <div className="ear__new" role="status">
          <p>{t('ear.find.newItem', { item: name(newItem) })}</p>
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
        prefix="find"
        label={noteLabel}
        items={items}
        coming={nextItem(EAR_ORDER, count)}
        recent={progress.recent[TRACK] ?? []}
        custom={custom}
      />

      <div className="fbt__footer">
        {session.total > 0 && <p className="fbt__stats">{t('ear.find.session', session)}</p>}
        <ItemPicker prefix="find" allItems={PCS} label={noteLabel} settings={settings} update={update} presets={NOTE_PRESETS} />
        {micOn && (
          <button type="button" className="btn btn--ghost" onClick={stopMic}>
            {t('tuner.micStop')}
          </button>
        )}
        <p className="fbt__hint">{t('ear.find.keyboardHint')}</p>
      </div>
    </>
  )
}

