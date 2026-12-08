import { useEffect, useRef, useState } from 'react'
import { playCorrect } from '../../audio/feedbackSounds.js'
import FretboardView from '../../components/FretboardView.jsx'
import Icon from '../../components/Icon.jsx'
import { CHORD_TOOL, XP } from '../../config.js'
import useMediaQuery from '../../hooks/useMediaQuery.js'
import useShortcuts from '../../hooks/useShortcuts.js'
import { useI18n } from '../../i18n/I18nContext.jsx'
import { CHORD_GROUPS, chordPitchClasses, chordVoicings, pickVoicing, spellChord } from '../../music/chords.js'
import { cellKey, midiAt, STANDARD_GUITAR } from '../../music/fretboard.js'
import { ROOT_NAMES } from '../../music/scales.js'
import {
  BEGINNER_PAIRS,
  pairKey,
  readChordsProgress,
  recordChanges,
  saveChordsProgress,
} from '../../progress/chordsProgress.js'
import { rewardPractice } from '../../progress/rewards.js'
import { chordSymbol, chordTitle, fretsFor, pretty } from './chordLabels.js'

// Trocas de 1 minuto: escolha dois acordes e troque de um para o outro o máximo de vezes que conseguir,
// tocando uma batida a cada troca. A cada troca, aperte o botão (ou Espaço). O recorde de cada par fica salvo.
// É o jeito mais rápido de destravar as trocas: medir faz a pessoa ver a melhora de um dia para o outro.

const OPEN = STANDARD_GUITAR
const STRING_LABELS = ['E', 'A', 'D', 'G', 'B', 'E']
const ROOTS = Array.from({ length: 12 }, (_, pc) => pc)

export default function ChordChanges({ options, setOptions, leftHanded, simple = false }) {
  const { t } = useI18n()
  const { a, b, seconds } = options
  const [phase, setPhase] = useState('idle') // idle | ready (contagem) | run | done
  const [ready, setReady] = useState(0) // 3, 2, 1
  const [left, setLeft] = useState(seconds)
  const [count, setCount] = useState(0)
  const [result, setResult] = useState(null) // { count, perMinute, record }
  const [progress, setProgress] = useState(readChordsProgress)
  const vertical = useMediaQuery('(max-width: 599px)')
  const endRef = useRef(0)
  const countRef = useRef(0)
  const tapRef = useRef(null)

  const pair = pairKey(a, b)
  const best = progress.best[pair]
  const chords = [a, b].map(([root, type]) => ({ root, type, voicing: pickVoicing(chordVoicings(root, type), 'open') }))
  const current = chords[count % 2]
  const other = chords[(count + 1) % 2]
  const symbol = (c) => chordSymbol(t, c.root, c.type)

  // Contagem 3, 2, 1 e depois o relógio
  useEffect(() => {
    if (phase === 'ready') {
      if (ready === 0) {
        endRef.current = performance.now() + seconds * 1000
        setPhase('run')
        return
      }
      const id = setTimeout(() => setReady((n) => n - 1), 1000)
      return () => clearTimeout(id)
    }
    if (phase !== 'run') return
    tapRef.current?.focus()
    const id = setInterval(() => {
      const ms = endRef.current - performance.now()
      setLeft(Math.max(0, Math.ceil(ms / 1000)))
      if (ms <= 0) finish()
    }, 100)
    return () => clearInterval(id)
  }, [phase, ready])

  function start() {
    countRef.current = 0
    setCount(0)
    setLeft(seconds)
    setResult(null)
    setReady(CHORD_TOOL.changeGetReady)
    setPhase('ready')
  }

  function stop() {
    setPhase('idle')
    setCount(0)
  }

  function tap() {
    if (phase !== 'run') return
    countRef.current++
    setCount(countRef.current)
  }

  function finish() {
    playCorrect()
    const done = recordChanges(readChordsProgress(), { pair, count: countRef.current, seconds, now: Date.now() })
    saveChordsProgress(done.progress)
    // Uma rodada vale XP fixo: os toques são da própria pessoa, então tocar rápido no botão não rende mais
    if (countRef.current >= 2) rewardPractice('chords', { correct: true, xp: XP.changesRound, ms: seconds * 1000 })
    setProgress(done.progress)
    setResult({ count: countRef.current, perMinute: Math.round((countRef.current * 60) / seconds), record: done.record })
    setPhase('done')
  }

  // Teclado: Espaço conta uma troca (ou começa), Esc para
  useShortcuts((e) => {
    if (e.key === ' ' || e.key === 'Enter') {
      if (phase === 'run') tap()
      else if (phase === 'idle' || phase === 'done') start()
      else return false
    } else if (e.key === 'Escape' && phase !== 'idle') stop()
    else return false
    return true
  })

  const running = phase === 'ready' || phase === 'run'
  const setChord = (which, changes) => {
    const [root, type] = which === 'a' ? a : b
    const next = { root, type, ...changes }
    setOptions({ [which]: [next.root, next.type] })
  }

  // ---------- No braço: o acorde da vez, e o outro apagado ----------
  const names = spellChord(ROOT_NAMES[current.root], current.type)
  const pcs = chordPitchClasses(current.root, current.type)
  const taken = new Set()
  const marks = current.voicing.frets.flatMap((fret, string) => {
    if (fret === null) return []
    const pc = midiAt(OPEN, string, fret) % 12
    taken.add(cellKey({ string, fret }))
    return [{ string, fret, tone: pc === current.root ? 'root' : 'note', text: pretty(names[pcs.indexOf(pc)]) }]
  })
  other.voicing.frets.forEach((fret, string) => {
    if (fret !== null && !taken.has(cellKey({ string, fret }))) marks.push({ string, fret, tone: 'dim', text: null })
  })

  return (
    <>
      <div className="chc__pair">
        {['a', 'b'].map((which, i) => {
          const [root, type] = which === 'a' ? a : b
          return (
            !simple && (
            <fieldset key={which} className="chc__chord" disabled={running}>
              <legend>{t('chords.practice.chordN', { n: i + 1 })}</legend>
              <select aria-label={t('chords.root')} value={root} onChange={(e) => setChord(which, { root: Number(e.target.value) })}>
                {ROOTS.map((pc) => (
                  <option key={pc} value={pc}>
                    {pretty(ROOT_NAMES[pc])}
                  </option>
                ))}
              </select>
              <select aria-label={t('chords.type')} value={type} onChange={(e) => setChord(which, { type: e.target.value })}>
                {CHORD_GROUPS.map((group) => (
                  <optgroup key={group.id} label={t(`chords.groups.${group.id}`)}>
                    {group.types.map((id) => (
                      <option key={id} value={id}>
                        {t(`chords.types.${id}`)}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </fieldset>
            )
          )
        })}
        <div className="scl__field">
          <span id="chc-time">{t('chords.practice.time')}</span>
          <div className="scl__seg seg" role="group" aria-labelledby="chc-time">
            {CHORD_TOOL.changeSeconds.map((s) => (
              <button
                key={s}
                type="button"
                className="scl__chip"
                aria-pressed={seconds === s}
                disabled={running}
                onClick={() => setOptions({ seconds: s })}
              >
                {t('chords.practice.seconds', { n: s })}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="ear__presets chc__presets">
        <span>{t(simple ? 'chords.simple.pairs' : 'chords.practice.suggestions')}</span>
        {BEGINNER_PAIRS.map(([x, y]) => (
          <button
            key={pairKey(x, y)}
            type="button"
            className="ear__preset"
            disabled={running}
            aria-pressed={pairKey(x, y) === pair}
            onClick={() => setOptions({ a: x, b: y })}
            aria-label={t('chords.practice.pairLabel', {
              a: chordTitle(t, x[0], x[1]),
              b: chordTitle(t, y[0], y[1]),
            })}
          >
            {chordSymbol(t, x[0], x[1])} ↔ {chordSymbol(t, y[0], y[1])}
          </button>
        ))}
      </div>

      <div className="chc__stage">
        <div className="chc__clock" aria-hidden={phase !== 'run'}>
          {phase === 'ready' && <span className="chc__big chp__count">{ready}</span>}
          {phase !== 'ready' && <span className="chc__big">{phase === 'run' ? left : seconds}</span>}
          <span className="chc__unit">{t('chords.practice.secondsLeft')}</span>
        </div>
        <div className="chc__clock">
          <span className="chc__big" aria-live="off">
            {phase === 'done' ? result.count : count}
          </span>
          <span className="chc__unit">{t('chords.practice.changes')}</span>
        </div>
        <div className="chc__now" aria-hidden="true">
          <span className="chd__symbol">{symbol(current)}</span>
          <span className="chp__next">{t('chords.prog.then', { chord: symbol(other) })}</span>
        </div>
      </div>

      <div className="scl__actions chc__actions">
        {phase === 'run' ? (
          <button type="button" ref={tapRef} className="btn btn--primary chc__tap" onClick={tap}>
            {t('chords.practice.tap')}
          </button>
        ) : (
          <button type="button" className="btn btn--primary" onClick={start} disabled={phase === 'ready'}>
            <Icon name="play" size={20} />
            {phase === 'done' ? t('chords.practice.again') : t('chords.practice.start')}
          </button>
        )}
        {running && (
          <button type="button" className="btn btn--ghost" onClick={stop}>
            <Icon name="stop" size={20} />
            {t('scales.stop')}
          </button>
        )}
      </div>

      <p className="chc__result" aria-live="polite" data-tone={result?.record ? 'correct' : undefined}>
        {phase === 'done' &&
          t(result.record ? 'chords.practice.record' : 'chords.practice.result', {
            count: result.count,
            seconds,
            perMinute: result.perMinute,
            best,
          })}
        {phase !== 'done' && (best ? t('chords.practice.best', { best }) : t('chords.practice.noBest'))}
      </p>

      <div className="scl__board chd__board">
        <FretboardView
          openNotes={OPEN}
          frets={vertical ? fretsFor(chords.map((c) => c.voicing)) : CHORD_TOOL.frets}
          vertical={vertical}
          leftHanded={leftHanded}
          stringLabels={STRING_LABELS}
          marks={marks}
          barres={current.voicing.barres}
          muted={current.voicing.frets.flatMap((f, s) => (f === null ? [s] : []))}
          label={t('chords.boardLabel', { chord: chordTitle(t, current.root, current.type) })}
        />
      </div>
      <p className="scl__hint">{t('chords.practice.changesHint')}</p>
    </>
  )
}
