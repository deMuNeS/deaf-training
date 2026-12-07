import { useEffect, useRef, useState } from 'react'
import { playCorrect, playWrong } from '../../audio/feedbackSounds.js'
import { playNotes, stopNotes } from '../../audio/referenceTone.js'
import Icon from '../../components/Icon.jsx'
import { EAR_TOOL } from '../../config.js'
import useMicNote from '../../hooks/useMicNote.js'
import useNoteOnsets from '../../hooks/useNoteOnsets.js'
import { useI18n } from '../../i18n/I18nContext.jsx'
import { makeMelody, MELODY_LENGTHS, MELODY_SCALE } from '../../music/ear.js'
import { readEarProgress, recordAnswer, saveEarProgress } from '../../progress/earProgress.js'
import { IDLE_MS } from '../../progress/mastery.js'
import { letterToPc, noteName } from './noteNames.js'
import { EarStage, MicBlock } from './parts.jsx'

// "Repita a melodia": o violão toca uma frase curta (sempre começando no Dó) e a pessoa repete,
// no violão (o microfone confere nota por nota) ou nos botões da tela.
// A frase inteira certa conta como acerto; o nível usa o tamanho da frase como item.
const TRACK = 'melody'
const GAP = 0.65 // segundos de uma nota para a outra
const LAST = 1.4 // quanto a última nota soa
const LISTEN_AFTER_MS = 250

export default function MelodyEcho({ settings, update }) {
  const { t } = useI18n()
  const { mic, start: startMic, stop: stopMic, noteRef } = useMicNote()
  const [progress, setProgress] = useState(readEarProgress)
  const [melody, setMelody] = useState(null) // as notas (MIDI)
  const [played, setPlayed] = useState([]) // o que a pessoa já respondeu (classes de nota)
  const [listening, setListening] = useState(false) // já pode responder
  const [result, setResult] = useState(null) // { correct }
  const [session, setSession] = useState({ right: 0, total: 0 })
  const [loadError, setLoadError] = useState(false)
  const readyAtRef = useRef(0)
  const timersRef = useRef([])
  const liveRef = useRef({})

  const guitar = settings.input === 'guitar'
  const micOn = mic === 'on'
  const canPlay = !guitar || micOn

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

  async function play(m) {
    clearTimers()
    setListening(false)
    const at = await playNotes(m, { gap: GAP, length: LAST })
    if (liveRef.current.melody !== m) return
    if (at === null) return setLoadError(true)
    setLoadError(false)
    // No violão, o microfone só ouve depois que a frase termina (senão escutaria o alto-falante)
    const readyAt = guitar ? at + LAST * 1000 + LISTEN_AFTER_MS : at
    later(() => {
      readyAtRef.current = performance.now()
      setListening(true)
    }, Math.max(0, readyAt - performance.now()))
  }

  // Frase nova (ou a mesma de novo, para tentar outra vez)
  function ask(m = makeMelody(settings.length)) {
    liveRef.current.melody = m
    setMelody(m)
    setPlayed([])
    setResult(null)
    play(m)
  }

  function finish(correct) {
    clearTimers()
    setListening(false)
    const ms = Math.max(0, performance.now() - readyAtRef.current)
    const { progress: next } = recordAnswer(progress, {
      track: TRACK,
      item: melody.length,
      correct,
      ms,
      now: Date.now(),
      tracked: false, // aqui não há itens para liberar: a pessoa escolhe o tamanho da frase
      idleMs: IDLE_MS,
      speed: 'earGuitar',
    })
    setProgress(next)
    saveEarProgress(next)
    setSession((s) => ({ right: s.right + (correct ? 1 : 0), total: s.total + 1 }))
    setResult({ correct })
    if (correct) {
      playCorrect()
      later(() => liveRef.current.ask(), EAR_TOOL.autoNextMs + 500)
    } else playWrong()
  }

  // Uma nota respondida (pelo botão, pelo teclado ou pelo microfone)
  function enter(pc) {
    if (!melody || !listening || result) return
    const i = played.length
    setPlayed([...played, pc])
    if (pc !== melody[i] % 12) finish(false)
    else if (i + 1 === melody.length) finish(true)
  }

  // Microfone: cada nota nova conta como uma nota tocada. Compara só o nome da nota:
  // a frase nunca repete a nota seguida, e assim um salto de oitava não vira nota a mais
  useNoteOnsets(noteRef, guitar && listening && micOn && !result, (midi) => liveRef.current.enter(midi % 12), {
    samePc: true,
  })

  // Teclado: letras de A a G respondem (na tela); Espaço ouve de novo; Enter: próxima depois do resultado
  liveRef.current.enter = enter
  liveRef.current.ask = ask
  liveRef.current.replay = () => (melody ? play(melody) : ask())
  liveRef.current.result = result
  liveRef.current.canPlay = canPlay
  liveRef.current.guitar = guitar
  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
      if (e.target.closest?.('input, select, textarea')) return
      const live = liveRef.current
      if (!live.canPlay) return
      const onButton = e.target.closest?.('button, summary, a')
      if (e.key === ' ' && !onButton) {
        e.preventDefault()
        live.replay()
      } else if (e.key === 'Enter' && !onButton && live.result) live.ask()
      else if (!live.guitar) {
        const pc = letterToPc(e)
        if (pc !== undefined) live.enter(pc)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // ---------- Textos ----------
  const started = melody !== null
  let prompt = t('ear.startPrompt')
  if (result?.correct) prompt = t('ear.melody.correct')
  else if (result) {
    const i = played.length - 1
    prompt = t('ear.melody.wrong', { n: i + 1, item: noteName(melody[i] % 12), chosen: noteName(played[i]) })
  } else if (started) prompt = listening ? t(guitar ? 'ear.melody.askGuitar' : 'ear.melody.askScreen') : t('ear.melody.wait')
  const tone = !result ? 'ask' : result.correct ? 'correct' : 'wrong'

  return (
    <>
      <div className="ear__setup">
        <div className="ear__setup-row">
          <div className="fbt__modes seg" role="group" aria-label={t('ear.melody.inputLabel')}>
            {['guitar', 'screen'].map((input) => (
              <button
                key={input}
                type="button"
                className="fbt__chip"
                aria-pressed={settings.input === input}
                onClick={() => update({ input })}
              >
                <Icon name={input === 'guitar' ? 'mic' : 'fretboard'} size={18} />
                {t(`ear.melody.inputs.${input}`)}
              </button>
            ))}
          </div>
          <div className="fbt__range seg" role="group" aria-label={t('ear.melody.lengthLabel')}>
            <span aria-hidden="true">{t('ear.melody.lengthLabel')}</span>
            {MELODY_LENGTHS.map((n) => (
              <button key={n} type="button" className="fbt__chip" aria-pressed={settings.length === n} onClick={() => update({ length: n })}>
                {n}
              </button>
            ))}
          </div>
        </div>
        <p className="ear__muted">{t('ear.melody.hint')}</p>
      </div>

      {!canPlay ? (
        <MicBlock text={t('ear.melody.micText')} mic={mic} onStart={startMic} />
      ) : (
        <>
          <EarStage
            started={started}
            waiting={started && !listening && !result}
            tone={tone}
            prompt={prompt}
            onPlay={() => liveRef.current.replay()}
          />

          {/* Uma casinha por nota da frase: verde = certa, vermelha = errada; no fim mostra a frase */}
          {melody && (
            <ol className="ear__slots" aria-label={t('ear.melody.slots')}>
              {melody.map((m, i) => {
                const mine = played[i]
                const state = mine === undefined ? undefined : mine === m % 12 ? 'right' : 'wrong'
                const text = result ? noteName(m % 12) : mine !== undefined ? noteName(mine) : ''
                return (
                  <li key={i} data-state={state}>
                    {text}
                  </li>
                )
              })}
            </ol>
          )}
          {guitar && listening && !result && (
            <p className="ear__listening">
              <span aria-hidden="true" />
              {t('ear.find.listening')}
            </p>
          )}

          {!guitar && (
            <div className="fbt__answers ear__answers" role="group" aria-label={t('ear.note.answers')} style={{ '--count': 7, '--cols': 7 }}>
              {MELODY_SCALE.map((pc) => (
                <button
                  key={pc}
                  type="button"
                  className="fbt__note"
                  aria-disabled={!listening || Boolean(result)}
                  onClick={() => enter(pc)}
                >
                  <span className="fbt__note-name">{noteName(pc)}</span>
                </button>
              ))}
            </div>
          )}

          {result && !result.correct && (
            <div className="ear__actions">
              <button type="button" className="btn btn--ghost" onClick={() => ask(melody)}>
                {t('ear.melody.retry')}
              </button>
              <button type="button" className="btn btn--primary" onClick={() => ask()}>
                {t('ear.next')}
              </button>
            </div>
          )}
        </>
      )}

      {loadError && (
        <p className="ear__error" role="alert">
          {t('ear.loadError')}
        </p>
      )}
      <p className="sr-only" aria-live="polite">
        {started ? prompt : ''}
      </p>

      <div className="fbt__footer">
        {session.total > 0 && <p className="fbt__stats">{t('ear.session', session)}</p>}
        {guitar && micOn && (
          <button type="button" className="btn btn--ghost" onClick={stopMic}>
            {t('tuner.micStop')}
          </button>
        )}
        <p className="fbt__hint">{t(guitar ? 'ear.melody.keyboardGuitar' : 'ear.melody.keyboardScreen')}</p>
      </div>
    </>
  )
}
