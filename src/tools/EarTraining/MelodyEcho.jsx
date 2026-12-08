import { useEffect, useRef, useState } from 'react'
import { playCorrect, playWrong } from '../../audio/feedbackSounds.js'
import { playNotes, stopNotes } from '../../audio/referenceTone.js'
import Icon from '../../components/Icon.jsx'
import { EAR_TOOL } from '../../config.js'
import useMicNote from '../../hooks/useMicNote.js'
import useNoteOnsets from '../../hooks/useNoteOnsets.js'
import { useI18n } from '../../i18n/I18nContext.jsx'
import { makeMelody, MELODY_LENGTHS, MELODY_MOTIONS, melodyTonic } from '../../music/ear.js'
import { SCALE_GROUPS, scalePitchClasses, spellScale } from '../../music/scales.js'
import { earItemMastery, readEarProgress, recordAnswer, saveEarProgress } from '../../progress/earProgress.js'
import { rewardPractice } from '../../progress/rewards.js'
import { IDLE_MS } from '../../progress/mastery.js'
import { letterToPc, noteName } from './noteNames.js'
import { EarStage, MicBlock } from './parts.jsx'

// "Repita a melodia": o violão toca uma frase curta e a pessoa repete,
// no violão (o microfone confere nota por nota) ou nos botões da tela.
// Opções: tamanho, tom (ou um tom diferente a cada frase), escala, saltos, primeira nota e velocidade.
// A frase inteira certa conta como acerto; o nível usa o tamanho da frase como item.
const TRACK = 'melody'
const SPEEDS = { slow: 0.9, normal: 0.65, fast: 0.45 } // segundos de uma nota para a outra
const LAST = 1.4 // quanto a última nota soa
const LISTEN_AFTER_MS = 250
const ROOTS = Array.from({ length: 12 }, (_, pc) => pc)
const pretty = (name) => name.replace(/#/g, '♯').replace(/^([A-G])(b+)$/, (_, letter, flats) => letter + '♭'.repeat(flats.length))
const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1)

// Nome de cada nota com a grafia do tom (em Fá maior é B♭, não A♯); nota fora da escala: nome comum
function namesFor(root, scale) {
  const pcs = scalePitchClasses(root, scale)
  const names = spellScale(root, scale)
  return (pc) => (pcs.includes(pc) ? pretty(names[pcs.indexOf(pc)]) : noteName(pc))
}

export default function MelodyEcho({ settings, update }) {
  const { t } = useI18n()
  const { mic, start: startMic, stop: stopMic, noteRef } = useMicNote()
  const [progress, setProgress] = useState(readEarProgress)
  const [melody, setMelody] = useState(null) // { notes (MIDI), root, scale, withRef }
  const [played, setPlayed] = useState([]) // o que a pessoa já respondeu (classes de nota)
  const [listening, setListening] = useState(false) // já pode responder
  const [result, setResult] = useState(null) // { correct }
  const [session, setSession] = useState({ right: 0, total: 0 })
  const [loadError, setLoadError] = useState(false)
  const readyAtRef = useRef(0)
  const timersRef = useRef([])
  const liveRef = useRef({})

  const { input, length, root, scale, motion, start, speed } = settings
  const guitar = input === 'guitar'
  const micOn = mic === 'on'
  const canPlay = !guitar || micOn
  // O tom e a escala da frase atual (ou os escolhidos, antes da primeira frase)
  const key = melody ?? { root: root === 'random' ? 0 : root, scale }
  const nameOf = namesFor(key.root, key.scale)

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
    // Começando em qualquer nota, a tônica toca antes (com um silêncio) para o ouvido saber o tom
    const sequence = m.withRef ? [melodyTonic(m.root), [], ...m.notes] : m.notes
    const at = await playNotes(sequence, { gap: SPEEDS[speed] ?? SPEEDS.normal, length: LAST })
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

  function newPhrase() {
    const r = root === 'random' ? Math.floor(Math.random() * 12) : root
    return { root: r, scale, withRef: start === 'any', notes: makeMelody(length, { root: r, scale, motion, start }) }
  }

  // Frase nova (ou a mesma de novo, para tentar outra vez)
  function ask(m = newPhrase()) {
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
      item: melody.notes.length,
      correct,
      ms,
      now: Date.now(),
      tracked: false, // aqui não há itens para liberar: a pessoa escolhe o tamanho da frase
      idleMs: IDLE_MS,
      speed: 'earGuitar',
    })
    setProgress(next)
    saveEarProgress(next)
    rewardPractice('ear', { correct, mastery: earItemMastery(progress, TRACK, melody.notes.length), ms: Math.min(ms, IDLE_MS) })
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
    if (pc !== melody.notes[i] % 12) finish(false)
    else if (i + 1 === melody.notes.length) finish(true)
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
  const keyName = (r, s) => t('scales.title', { root: nameOfRoot(r, s), scale: t(`scales.names.${s}`) })
  let prompt = t('ear.startPrompt')
  if (result?.correct) prompt = t('ear.melody.correct')
  else if (result) {
    const i = played.length - 1
    prompt = t('ear.melody.wrong', { n: i + 1, item: nameOf(melody.notes[i] % 12), chosen: nameOf(played[i]) })
  } else if (started) prompt = listening ? t(guitar ? 'ear.melody.askGuitar' : 'ear.melody.askScreen') : t('ear.melody.wait')
  const tone = !result ? 'ask' : result.correct ? 'correct' : 'wrong'
  const keyNow = root === 'random' ? t('ear.melody.randomKey') : keyName(root, scale)
  const keyPlaying = started && root === 'random' ? keyName(melody.root, melody.scale) : null

  const seg = (field, values, labelKey) => (
    <div className="scl__seg seg" role="group" aria-label={t(`ear.melody.${labelKey}`)}>
      {values.map((v) => (
        <button key={v} type="button" className="scl__chip" aria-pressed={settings[field] === v} onClick={() => update({ [field]: v })}>
          {t(`ear.melody.${field}s.${v}`)}
        </button>
      ))}
    </div>
  )

  return (
    <>
      <div className="ear__setup">
        <div className="ear__setup-row">
          <div className="fbt__modes seg" role="group" aria-label={t('ear.melody.inputLabel')}>
            {['guitar', 'screen'].map((i) => (
              <button key={i} type="button" className="fbt__chip" aria-pressed={input === i} onClick={() => update({ input: i })}>
                <Icon name={i === 'guitar' ? 'mic' : 'fretboard'} size={18} />
                {t(`ear.melody.inputs.${i}`)}
              </button>
            ))}
          </div>
          {/* Tamanho da frase: menos e mais */}
          <div className="fbt__range ear__stepper" role="group" aria-label={t('ear.melody.lengthLabel')}>
            <span aria-hidden="true">{t('ear.melody.lengthLabel')}</span>
            <button
              type="button"
              className="fbt__chip"
              aria-label={t('ear.melody.fewer')}
              disabled={length <= MELODY_LENGTHS[0]}
              onClick={() => update({ length: length - 1 })}
            >
              <Icon name="minus" size={18} />
            </button>
            <output aria-live="polite">{length}</output>
            <button
              type="button"
              className="fbt__chip"
              aria-label={t('ear.melody.more')}
              disabled={length >= MELODY_LENGTHS[MELODY_LENGTHS.length - 1]}
              onClick={() => update({ length: length + 1 })}
            >
              <Icon name="plus" size={18} />
            </button>
          </div>
        </div>

        {/* O resto fica guardado: já vem com valores bons para começar */}
        <details className="scl__more ear__more">
          <summary>
            {t('ear.melody.moreOptions')}
            <span className="scl__more-now">{capitalize(keyNow)}</span>
          </summary>
          <div className="scl__more-body">
            <div className="scl__controls">
              <label className="scl__field">
                <span>{t('scales.key')}</span>
                <select
                  value={root}
                  onChange={(e) => update({ root: e.target.value === 'random' ? 'random' : Number(e.target.value) })}
                >
                  <option value="random">{t('ear.melody.random')}</option>
                  {ROOTS.map((pc) => (
                    <option key={pc} value={pc}>
                      {nameOfRoot(pc, scale)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="scl__field scl__field--scale">
                <span>{t('scales.scale')}</span>
                <select value={scale} onChange={(e) => update({ scale: e.target.value })}>
                  {SCALE_GROUPS.map((group) => (
                    <optgroup key={group.id} label={t(`scales.groups.${group.id}`)}>
                      {group.scales.map((id) => (
                        <option key={id} value={id}>
                          {capitalize(t(`scales.names.${id}`))}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>
            </div>
            <div className="scl__row">
              <span className="scl__label">{t('ear.melody.motionLabel')}</span>
              {seg('motion', Object.keys(MELODY_MOTIONS), 'motionLabel')}
            </div>
            <div className="scl__row">
              <span className="scl__label">{t('ear.melody.startLabel')}</span>
              {seg('start', ['tonic', 'any'], 'startLabel')}
            </div>
            <div className="scl__row">
              <span className="scl__label">{t('ear.melody.speedLabel')}</span>
              {seg('speed', Object.keys(SPEEDS), 'speedLabel')}
            </div>
            <p className="ear__muted">{t(start === 'any' ? 'ear.melody.startAnyHint' : 'ear.melody.startTonicHint')}</p>
          </div>
        </details>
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
          {keyPlaying && <p className="ear__muted ear__center">{t('ear.melody.keyNow', { key: keyPlaying })}</p>}

          {/* Uma casinha por nota da frase: verde = certa, vermelha = errada; no fim mostra a frase */}
          {melody && (
            <ol className="ear__slots" aria-label={t('ear.melody.slots')}>
              {melody.notes.map((m, i) => {
                const mine = played[i]
                const state = mine === undefined ? undefined : mine === m % 12 ? 'right' : 'wrong'
                const text = result ? nameOf(m % 12) : mine !== undefined ? nameOf(mine) : ''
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

          {/* Na tela: só as notas da escala, com a grafia do tom */}
          {!guitar && (
            <div
              className="fbt__answers ear__answers"
              role="group"
              aria-label={t('ear.note.answers')}
              style={{ '--count': scalePitchClasses(key.root, key.scale).length, '--cols': scalePitchClasses(key.root, key.scale).length }}
            >
              {scalePitchClasses(key.root, key.scale).map((pc) => (
                <button
                  key={pc}
                  type="button"
                  className="fbt__note"
                  aria-disabled={!listening || Boolean(result)}
                  onClick={() => enter(pc)}
                >
                  <span className="fbt__note-name">{nameOf(pc)}</span>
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

// O nome da tônica com a grafia que a escala usa (D♭ maior, C♯ menor)
const nameOfRoot = (pc, scale) => pretty(spellScale(pc, scale)[0])
