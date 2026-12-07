import { useEffect, useRef, useState } from 'react'
import { playCorrect, playWrong } from '../../audio/feedbackSounds.js'
import { playNotes, stopNotes } from '../../audio/referenceTone.js'
import Icon from '../../components/Icon.jsx'
import { EAR_TOOL, STORAGE_KEYS } from '../../config.js'
import { useI18n } from '../../i18n/I18nContext.jsx'
import { nextNote, notesInPlay, pickQuestion, UNLOCK } from '../../music/ear.js'
import { FLAT_NAMES, SHARP_NAMES } from '../../music/notes.js'
import { EAR_MODES, noteWeights, readEarProgress, recordAnswer, saveEarProgress } from '../../progress/earProgress.js'
import { IDLE_MS } from '../../progress/mastery.js'

// Treino de ouvido: o site toca uma nota (com o violão de verdade) e a pessoa diz qual é.
// - Com referência: um Dó toca antes, e a pessoa compara (ouvido relativo, o que os músicos mais usam).
// - Sem referência: só a nota (ouvido absoluto, bem mais difícil).
// Começa com 3 notas e libera uma nova a cada 90% de acerto nas últimas 20 (ver src/music/ear.js).

const ALL_PCS = Array.from({ length: 12 }, (_, pc) => pc)
const TIPS = ['t1', 't2', 't3', 't4', 't5', 't6']
const pretty = (name) => name.replace('#', '♯').replace(/^([A-G])b$/, '$1♭')
const noteName = (pc) => pretty(SHARP_NAMES[pc])
const flatName = (pc) => (FLAT_NAMES[pc] !== SHARP_NAMES[pc] ? pretty(FLAT_NAMES[pc]) : null)
const fullName = (pc) => (flatName(pc) ? `${noteName(pc)} / ${flatName(pc)}` : noteName(pc))

function readSettings() {
  let saved = {}
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.ear)) ?? {}
  } catch {
    saved = {}
  }
  return {
    mode: EAR_MODES.includes(saved.mode) ? saved.mode : EAR_TOOL.defaults.mode,
    allNotes: Boolean(saved.allNotes),
  }
}

export default function EarTraining() {
  const { t } = useI18n()
  const [settings, setSettings] = useState(readSettings)
  const [progress, setProgress] = useState(readEarProgress)
  const [question, setQuestion] = useState(null) // número MIDI da nota tocada
  const [hearing, setHearing] = useState(null) // 'ref' enquanto o Dó toca, 'note' depois
  const [result, setResult] = useState(null) // { correct, chosen }
  const [newNote, setNewNote] = useState(null) // nota que acabou de entrar
  const [session, setSession] = useState({ right: 0, total: 0 })
  const [loadError, setLoadError] = useState(false)
  const askedAtRef = useRef(0)
  const timersRef = useRef([])
  const nextRef = useRef(null)
  const liveRef = useRef(null)
  const { mode, allNotes } = settings

  const count = progress.count[mode]
  const pcs = allNotes ? ALL_PCS : notesInPlay(count)
  const coming = allNotes ? null : nextNote(count)
  const recent = progress.recent[mode].slice(-UNLOCK.window)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.ear, JSON.stringify(settings))
    } catch {
      // sem espaço ou modo privado: segue sem salvar
    }
  }, [settings])

  const clearTimers = () => {
    timersRef.current.forEach(clearTimeout)
    timersRef.current = []
  }
  const later = (fn, ms) => timersRef.current.push(setTimeout(fn, ms))

  // Sair da página cala o som e os timers
  useEffect(
    () => () => {
      clearTimers()
      stopNotes()
    },
    [],
  )

  // Toca a pergunta: com referência, o Dó e depois a nota
  async function play(midi) {
    clearTimers()
    const withRef = mode === 'reference'
    setHearing(withRef ? 'ref' : 'note')
    const midis = withRef ? [EAR_TOOL.referenceMidi, midi] : [midi]
    const at = await playNotes(midis, { gap: EAR_TOOL.gapSeconds, length: EAR_TOOL.noteSeconds })
    if (at === null) {
      if (liveRef.current.question === midi) setLoadError(true)
      return
    }
    setLoadError(false)
    askedAtRef.current = at
    later(() => setHearing('note'), Math.max(0, at - performance.now()))
  }

  function ask(prev = question, notes = pcs) {
    const midi = pickQuestion({ pcs: notes, weights: noteWeights(progress, mode, notes), prev })
    setQuestion(midi)
    setResult(null)
    liveRef.current.question = midi
    play(midi)
  }

  function answer(pc) {
    if (question === null || result || hearing === 'ref') return // só responde depois de ouvir a nota
    const correct = pc === question % 12
    const ms = Math.max(0, performance.now() - askedAtRef.current)
    const { progress: next, unlocked } = recordAnswer(progress, {
      mode,
      pc: question % 12,
      correct,
      ms,
      now: Date.now(),
      tracked: !allNotes,
      idleMs: IDLE_MS,
    })
    setProgress(next)
    saveEarProgress(next)
    if (unlocked) setNewNote(nextNote(count))
    setSession((s) => ({ right: s.right + (correct ? 1 : 0), total: s.total + 1 }))
    setResult({ correct, chosen: pc })
    setHearing(null) // respondeu antes de a nota tocar: o botão volta à cor normal
    clearTimers()
    if (correct) {
      playCorrect()
      // Nota nova liberada: espera a pessoa ouvir a novidade antes de seguir
      if (!unlocked) later(() => liveRef.current.ask(), EAR_TOOL.autoNextMs)
    } else {
      playWrong()
      requestAnimationFrame(() => nextRef.current?.focus()) // o foco vai para "Próxima nota"
    }
  }

  // Errou: ouve a nota que respondeu e depois a certa, na mesma altura
  function compare() {
    const chosen = result.chosen
    let diff = ((chosen - question) % 12 + 12) % 12
    if (diff > 6) diff -= 12
    playNotes([question + diff, question], { gap: 1.2, length: 1.8 })
  }

  // A nota nova: ouve ela algumas vezes em alturas diferentes (com o Dó antes, no modo com referência)
  function hearNew() {
    const heights = [48, 60].map((c) => c + newNote).filter((m) => m >= 40 && m <= 71)
    const midis = mode === 'reference' ? [EAR_TOOL.referenceMidi, ...heights] : heights
    playNotes(midis, { gap: 1.1, length: 1.8 })
  }

  function next() {
    setNewNote(null)
    ask()
  }

  const update = (changes) => {
    setSettings((s) => ({ ...s, ...changes }))
    // Outro modo ou outras notas: a pergunta recomeça (se o treino já começou)
    if (question !== null) {
      setNewNote(null)
      const nextMode = changes.mode ?? mode
      const nextAll = changes.allNotes ?? allNotes
      const notes = nextAll ? ALL_PCS : notesInPlay(progress.count[nextMode])
      liveRef.current.pendingAsk = notes
    }
  }

  // Depois que o modo muda de verdade (o play precisa do modo novo), faz a pergunta nova
  useEffect(() => {
    const notes = liveRef.current?.pendingAsk
    if (!notes) return
    liveRef.current.pendingAsk = null
    ask(null, notes)
  }, [mode, allNotes]) // eslint-disable-line react-hooks/exhaustive-deps

  // Teclado: A a G respondem (Shift = sustenido); Espaço ouve de novo; Enter passa para a próxima
  liveRef.current = { ...liveRef.current, answer, ask: () => next(), replay: () => question !== null && play(question), result, question }
  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
      if (e.target.closest?.('input, select, textarea')) return
      const live = liveRef.current
      const onButton = e.target.closest?.('button, summary, a')
      if (e.key === ' ' && !onButton) {
        e.preventDefault()
        if (live.question === null) live.ask()
        else live.replay()
        return
      }
      if (e.key === 'Enter' && !onButton && live.result && !live.result.correct) {
        live.ask()
        return
      }
      const letter = e.key.toUpperCase()
      if (letter.length !== 1 || !'CDEFGAB'.includes(letter)) return
      live.answer((SHARP_NAMES.indexOf(letter) + (e.shiftKey ? 1 : 0)) % 12)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // ---------- Textos ----------
  const started = question !== null
  let prompt = t('ear.startPrompt')
  if (started && result) {
    prompt = result.correct
      ? t('ear.correct', { note: noteName(question % 12) })
      : t('ear.wrong', { note: noteName(question % 12), chosen: noteName(result.chosen) })
  } else if (started) prompt = hearing === 'ref' ? t('ear.hearRef') : t('ear.ask')
  const tone = !result ? 'ask' : result.correct ? 'correct' : 'wrong'
  const right = recent.filter(Boolean).length
  const need = Math.ceil(UNLOCK.window * UNLOCK.accuracy)

  return (
    <section className="container fbt ear">
      <header className="fbt__head">
        <div>
          <h1 className="fbt__title">{t('tools.ear.name')}</h1>
          <p className="fbt__intro">{t('ear.intro')}</p>
        </div>
        <div className="fbt__modes seg" role="group" aria-label={t('ear.modeLabel')}>
          {EAR_MODES.map((m) => (
            <button key={m} type="button" className="fbt__chip" aria-pressed={mode === m} onClick={() => update({ mode: m })}>
              {t(m === 'reference' ? 'ear.modeReference' : 'ear.modePure')}
            </button>
          ))}
        </div>
      </header>
      <p className="ear__mode-hint">{t(mode === 'reference' ? 'ear.modeReferenceHint' : 'ear.modePureHint')}</p>

      <div className="ear__stage" data-tone={tone}>
        <button
          type="button"
          className="ear__play"
          data-hearing={hearing ?? undefined}
          onClick={() => (started ? play(question) : ask(null))}
          aria-label={started ? t('ear.replay') : t('ear.start')}
        >
          <Icon name={started ? 'sound' : 'play'} size={34} />
        </button>
        <span className="ear__play-label" aria-hidden="true">
          {started ? t('ear.replay') : t('ear.start')}
        </span>
        <p className="fbt__prompt ear__prompt" key={`${question}-${tone}-${hearing}`}>
          {prompt}
        </p>
      </div>

      <div
        className="fbt__answers ear__answers"
        role="group"
        aria-label={t('ear.notes')}
        style={{ '--count': pcs.length, '--cols': pcs.length > 7 ? 6 : pcs.length }}
      >
        {pcs.map((pc) => {
          let state
          if (result && pc === result.chosen) state = result.correct ? 'correct' : 'wrong'
          else if (result && !result.correct && pc === question % 12) state = 'answer' // mostra qual era
          return (
            <button
              key={pc}
              type="button"
              className="fbt__note"
              data-state={state}
              data-new={pc === newNote || undefined}
              aria-label={fullName(pc)}
              aria-disabled={!started || Boolean(result) || hearing === 'ref'}
              onClick={() => answer(pc)}
            >
              <span className="fbt__note-name">{noteName(pc)}</span>
              {flatName(pc) && <span className="fbt__note-alt">{flatName(pc)}</span>}
            </button>
          )
        })}
      </div>

      {/* Embaixo das respostas, para os botões das notas não mudarem de lugar */}
      {newNote !== null && (
        <div className="ear__new" role="status">
          <p>{t('ear.newNote', { note: fullName(newNote) })}</p>
          <button type="button" className="btn btn--ghost" onClick={hearNew}>
            <Icon name="sound" size={20} />
            {t('ear.hearNew')}
          </button>
          <button type="button" className="btn btn--primary" onClick={next}>
            {t('ear.next')}
          </button>
        </div>
      )}

      {result && !result.correct && (
        <div className="ear__actions">
          <button type="button" className="btn btn--ghost" onClick={compare}>
            <Icon name="sound" size={20} />
            {t('ear.compare')}
          </button>
          <button type="button" ref={nextRef} className="btn btn--primary" onClick={next}>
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

      {/* Notas em jogo e quando entra a próxima */}
      <div className="ear__level">
        {allNotes ? (
          <p>{t('ear.allNotesOn')}</p>
        ) : (
          <>
            <p>{t('ear.inPlay', { notes: notesInPlay(count).map(noteName).join(', ') })}</p>
            {coming !== null ? (
              <>
                <p className="ear__muted">
                  {t('ear.nextUp', { note: fullName(coming), need, window: UNLOCK.window })}
                </p>
                {/* Últimas respostas: uma bolinha por resposta, verde = certa */}
                <div className="ear__recent" role="img" aria-label={t('ear.recent', { right, total: recent.length })}>
                  {Array.from({ length: UNLOCK.window }, (_, i) => (
                    <span key={i} data-state={i < recent.length ? (recent[i] ? 'right' : 'wrong') : undefined} />
                  ))}
                </div>
              </>
            ) : (
              <p className="ear__muted">{t('ear.allIn')}</p>
            )}
          </>
        )}
      </div>

      <div className="fbt__footer">
        {session.total > 0 && <p className="fbt__stats">{t('ear.session', session)}</p>}
        <div className="fbt__options">
          <label className="fbt__toggle">
            <input type="checkbox" checked={allNotes} onChange={(e) => update({ allNotes: e.target.checked })} />
            {t('ear.allNotes')}
          </label>
        </div>
        <p className="fbt__hint">{t('ear.keyboardHint')}</p>
      </div>

      <details className="scl__tips">
        <summary>{t('ear.howTo')}</summary>
        <ol>
          {TIPS.map((id) => (
            <li key={id}>{t(`ear.tips.${id}`)}</li>
          ))}
        </ol>
      </details>
    </section>
  )
}
