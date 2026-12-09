import { useEffect, useMemo, useRef, useState } from 'react'
import { createChordPlayer } from '../../audio/chordPlayer.js'
import { playNotes, stopNotes } from '../../audio/referenceTone.js'
import FretboardView from '../../components/FretboardView.jsx'
import Icon from '../../components/Icon.jsx'
import { CHORD_TOOL, COUNT_IN } from '../../config.js'
import useMediaQuery from '../../hooks/useMediaQuery.js'
import useShortcuts from '../../hooks/useShortcuts.js'
import { useI18n } from '../../i18n/I18nContext.jsx'
import { countInBeats, countInSeconds } from '../../music/countIn.js'
import { scrollToElement } from '../../scroll/smoothScroll.js'
import {
  chordPitchClasses,
  diatonicChords,
  KEY_MODES,
  progressionChords,
  progressionVoicings,
  PROGRESSIONS,
  spellChord,
  voicingMidis,
} from '../../music/chords.js'
import { cellKey, midiAt, STANDARD_GUITAR } from '../../music/fretboard.js'
import { spellScale } from '../../music/scales.js'
import { chordSymbol, chordTitle, pretty, romanLabel } from './chordLabels.js'

// Progressões: escolha o tom, veja o campo harmônico (os 7 acordes que nascem da escala), escolha uma
// progressão pronta ou monte a sua, e toque junto: o violão faz a batida no tempo, o braço mostra o
// acorde da vez e, apagado, o próximo (para a mão já ir se preparando).

const OPEN = STANDARD_GUITAR
const STRING_LABELS = ['E', 'A', 'D', 'G', 'B', 'E']
const ROOTS = Array.from({ length: 12 }, (_, pc) => pc)
const TIPS = ['t1', 't2', 't3', 't4', 't5']
const SIMPLE_PATTERNS = ['whole', 'quarters']
const clampBpm = (bpm) => Math.min(CHORD_TOOL.maxBpm, Math.max(CHORD_TOOL.minBpm, Math.round(bpm)))

// Opções das progressões: confere cada uma (um valor estranho volta ao padrão)
export function readProg(saved) {
  const d = CHORD_TOOL.defaults.prog
  const p = { ...d, ...(saved && typeof saved === 'object' ? saved : {}) }
  const degrees = Array.isArray(p.custom) ? p.custom.filter((n) => Number.isInteger(n) && n >= 0 && n < 7) : d.custom
  return {
    root: Number.isInteger(p.root) && p.root >= 0 && p.root < 12 ? p.root : d.root,
    mode: p.mode === 'minor' ? 'minor' : 'major',
    sevenths: Boolean(p.sevenths),
    preset: p.preset === 'custom' || PROGRESSIONS.some((x) => x.id === p.preset) ? p.preset : d.preset,
    custom: degrees.slice(0, CHORD_TOOL.maxSteps),
    voicing: CHORD_TOOL.voicings.includes(p.voicing) ? p.voicing : d.voicing,
    bpm: Number.isFinite(p.bpm) ? Math.min(CHORD_TOOL.maxBpm, Math.max(CHORD_TOOL.minBpm, Math.round(p.bpm))) : d.bpm,
    beats: CHORD_TOOL.beats.includes(p.beats) ? p.beats : d.beats,
    pattern: CHORD_TOOL.patterns.includes(p.pattern) ? p.pattern : d.pattern,
    clicks: p.clicks !== false,
    guide: p.guide !== false,
    ghost: p.ghost !== false,
  }
}

export default function ChordProgressions({ settings, update: updateAll, simple = false }) {
  const { t } = useI18n()
  // Iniciante: a sequência escolhida num tom fácil, só acordes abertos, 4 tempos e duas batidas simples
  const easy = CHORD_TOOL.easySongs.find((x) => x.id === settings.easySong) ?? CHORD_TOOL.easySongs[0]
  const prog = simple
    ? {
        ...settings.prog,
        root: easy.root,
        mode: PROGRESSIONS.find((p) => p.id === easy.id).mode,
        sevenths: false,
        preset: easy.id,
        voicing: 'open',
        beats: 4,
        clicks: true,
        guide: true,
        ghost: true,
        pattern: SIMPLE_PATTERNS.includes(settings.prog.pattern) ? settings.prog.pattern : 'whole',
      }
    : settings.prog
  const { root, mode, sevenths, preset, custom, voicing: voicingPref, bpm, beats, pattern, clicks, guide, ghost } = prog
  const [play, setPlay] = useState(null) // null | 'listen' | 'along'
  const [now, setNow] = useState({ chord: -1, beat: -1 }) // acorde e tempo tocando agora
  const [count, setCount] = useState(0)
  const [selected, setSelected] = useState(0) // acorde mostrado no braço com a música parada
  const [pluck, setPluck] = useState(null)
  const [loadError, setLoadError] = useState(false)
  const vertical = useMediaQuery('(max-width: 599px)')
  const playerRef = useRef(null)
  const boardRef = useRef(null)
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      playerRef.current?.stop()
      stopNotes()
    }
  }, [])

  // ---------- A progressão ----------
  const names = spellScale(root, KEY_MODES[mode]) // nome de cada grau do tom (a letra certa)
  const presetDef = PROGRESSIONS.find((p) => p.id === preset) ?? null
  const steps = presetDef ? presetDef.steps : custom
  const chords = useMemo(
    () => progressionChords(root, mode, steps, { sevenths, dominant: presetDef?.dominant }),
    [root, mode, steps, sevenths, presetDef],
  )
  const field = diatonicChords(root, mode, sevenths)
  const voicings = useMemo(() => progressionVoicings(chords, voicingPref), [chords, voicingPref])
  const symbolOf = (c) => chordSymbol(t, c.root, c.type, names[c.degree])
  const keyName = pretty(names[0])

  // Mudanças: parar o que está tocando quando a música muda (o andamento muda na próxima vez)
  const update = (changes) => {
    if (play && Object.keys(changes).some((k) => !['ghost', 'voicing'].includes(k))) stopPlaying()
    updateAll({ prog: { ...settings.prog, ...changes } }) // no iniciante, só o andamento e a batida são da pessoa
  }

  function choosePreset(id) {
    const p = PROGRESSIONS.find((x) => x.id === id)
    setSelected(0)
    update(p ? { preset: id, mode: p.mode, sevenths: Boolean(p.sevenths) } : { preset: 'custom' })
  }

  // ---------- No braço ----------
  const shown = play && now.chord >= 0 ? now.chord : Math.min(selected, chords.length - 1)
  const next = chords.length > 1 ? (shown + 1) % chords.length : -1
  const chord = chords[shown]
  const voicing = voicings[shown]
  const spelled = chord ? spellChord(names[chord.degree], chord.type) : []
  const chordPcs = chord ? chordPitchClasses(chord.root, chord.type) : [] // na ordem da grafia

  const marks = []
  const taken = new Set()
  if (voicing) {
    voicing.frets.forEach((fret, string) => {
      if (fret === null) return
      const pc = midiAt(OPEN, string, fret) % 12
      taken.add(cellKey({ string, fret }))
      marks.push({ string, fret, tone: pc === chord.root ? 'root' : 'note', text: pretty(spelled[chordPcs.indexOf(pc)] ?? '') })
    })
  }
  // O próximo acorde, apagado, onde ele não coincide com o atual
  if (ghost && next >= 0 && next !== shown) {
    voicings[next].frets.forEach((fret, string) => {
      if (fret === null || taken.has(cellKey({ string, fret }))) return
      marks.push({ string, fret, tone: 'dim', text: null })
    })
  }

  // ---------- Som ----------
  function stopPlaying() {
    playerRef.current?.stop()
    setPlay(null)
    setNow({ chord: -1, beat: -1 })
    setCount(0)
  }

  function showBoard() {
    const board = boardRef.current
    const headerH = document.querySelector('.header')?.offsetHeight ?? 0
    const top = board.getBoundingClientRect().top
    if (top < headerH || top > window.innerHeight * 0.4) scrollToElement(board, -(headerH + 16))
  }

  async function startPlaying(kind) {
    if (play === kind) return stopPlaying()
    if (!chords.length) return
    stopNotes()
    playerRef.current ??= createChordPlayer()
    setLoadError(false)
    setPlay(kind)
    setNow({ chord: -1, beat: -1 })
    showBoard()
    const along = kind === 'along'
    const started = await playerRef.current.start({
      chords: voicings.map(voicingMidis),
      bpm,
      beats,
      pattern,
      countIn: along ? countInBeats(bpm, COUNT_IN) : 0, // de 3 a 5 segundos em qualquer andamento
      clicks: along && clicks,
      guide: !along || guide,
      loop: along,
    })
    if (started === false && mounted.current) {
      setPlay(null)
      setLoadError(true)
    }
  }

  // Enquanto toca: acende o acorde e o tempo no instante em que o som sai, e as cordas vibram na batida
  useEffect(() => {
    if (!play) return
    let frame = 0
    const tick = () => {
      const player = playerRef.current
      for (const event of player.takeHeard()) {
        if (event.chord < 0) {
          setCount(countInSeconds(event.count, bpm)) // segundos que faltam: 3, 2, 1
          continue
        }
        setCount(0)
        setNow({ chord: event.chord, beat: Math.floor(event.beat) })
        if (event.strum) {
          const strings = voicings[event.chord].frets.flatMap((f, s) => (f === null ? [] : [s]))
          const list = event.strum === 'U' ? strings.slice(-4).reverse() : strings
          setPluck({ strings: list, at: performance.now(), tone: 'play', gap: event.strum === 'U' ? 16 : 22 })
        }
      }
      if (player.finished) {
        player.stop()
        setPlay(null)
        setNow({ chord: -1, beat: -1 })
        return
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [play, voicings])

  // Ouvir um acorde só (clicando nele): batida rápida, com as cordas vibrando
  async function hearChord(c, v) {
    if (play) return
    const midis = voicingMidis(v)
    const at = await playNotes([midis], { length: 2.2, strum: CHORD_TOOL.strum })
    if (!mounted.current) return
    if (at === null) return setLoadError(true)
    setPluck({ strings: v.frets.flatMap((f, s) => (f === null ? [] : [s])), at: performance.now(), tone: 'play', gap: CHORD_TOOL.strum * 1000 })
  }

  function viewChord(i) {
    if (play) return
    setSelected(i)
    hearChord(chords[i], voicings[i])
  }

  // Campo harmônico: ouve o acorde; montando a própria progressão, ele entra no fim
  function fieldChord(c) {
    const [v] = progressionVoicings([c], voicingPref)
    if (preset === 'custom' && custom.length < CHORD_TOOL.maxSteps) {
      setSelected(custom.length)
      update({ custom: [...custom, c.degree] })
    }
    hearChord(c, v)
  }

  const removeStep = (i) => {
    setSelected((s) => Math.max(0, Math.min(s, custom.length - 2)))
    update({ custom: custom.filter((_, j) => j !== i) })
  }

  // Teclado: Espaço toca junto e para, O ouve, ↑ ↓ mudam o andamento
  useShortcuts((e) => {
    const key = e.key.toLowerCase()
    if (key === ' ') startPlaying('along')
    else if (key === 'o') startPlaying('listen')
    else if (key === 'arrowup' || key === 'arrowdown')
      update({ bpm: clampBpm(bpm + (key === 'arrowup' ? CHORD_TOOL.bpmStep : -CHORD_TOOL.bpmStep)) })
    else return false
    return true
  })

  const presetLabel = (p) => {
    const romans = progressionChords(0, p.mode, p.steps, { sevenths: p.sevenths, dominant: p.dominant }).map(romanLabel)
    const short = p.steps.length > 8 ? '' : ` (${romans.join(' – ')})`
    return t(`chords.prog.presets.${p.id}`) + short
  }

  // Iniciante: escolher uma sequência pronta (nome e acordes), no lugar do tom, campo harmônico e lista
  const easyChoices = simple && (
    <section className="chp__prog" aria-labelledby="chs-songs">
      <h2 id="chs-songs" className="chp__label">
        {t('chords.simple.songsTitle')}
      </h2>
      <div className="chs__songs">
        {CHORD_TOOL.easySongs.map((song) => {
          const p = PROGRESSIONS.find((x) => x.id === song.id)
          const songNames = spellScale(song.root, KEY_MODES[p.mode])
          const list = progressionChords(song.root, p.mode, p.steps, { dominant: p.dominant })
          const unique = list.filter((c, i) => p.steps.length <= 8 || list.findIndex((x) => x.root === c.root) === i)
          return (
            <button
              key={song.id}
              type="button"
              className="chs__song"
              aria-pressed={easy.id === song.id}
              onClick={() => {
                stopPlaying()
                setSelected(0)
                updateAll({ easySong: song.id })
              }}
            >
              <span className="chs__song-name">{t(`chords.prog.presets.${song.id}`)}</span>
              <span className="chs__song-chords">{unique.map((c) => chordSymbol(t, c.root, c.type, songNames[c.degree])).join('  ')}</span>
            </button>
          )
        })}
      </div>
      <p className="scl__hint">{t('chords.simple.songsHint')}</p>
    </section>
  )

  return (
    <>
      {easyChoices}
      {!simple && (
      <>
      <div className="scl__controls">
        <label className="scl__field">
          <span>{t('chords.prog.key')}</span>
          <select value={root} onChange={(e) => update({ root: Number(e.target.value) })}>
            {ROOTS.map((pc) => (
              <option key={pc} value={pc}>
                {pretty(spellScale(pc, KEY_MODES[mode])[0])}
              </option>
            ))}
          </select>
        </label>
        <div className="scl__field">
          <span id="chp-mode">{t('chords.prog.mode')}</span>
          <div className="scl__seg seg" role="group" aria-labelledby="chp-mode">
            {['major', 'minor'].map((m) => (
              <button
                key={m}
                type="button"
                className="scl__chip"
                aria-pressed={mode === m}
                onClick={() => update(presetDef && presetDef.mode !== m ? { mode: m, preset: 'custom' } : { mode: m })}
              >
                {t(`chords.prog.${m}`)}
              </button>
            ))}
          </div>
        </div>
        <div className="scl__field">
          <span id="chp-kind">{t('chords.prog.chords')}</span>
          <div className="scl__seg seg" role="group" aria-labelledby="chp-kind">
            {[false, true].map((value) => (
              <button
                key={String(value)}
                type="button"
                className="scl__chip"
                aria-pressed={sevenths === value}
                disabled={presetDef?.dominant}
                onClick={() => update({ sevenths: value })}
              >
                {t(value ? 'chords.prog.sevenths' : 'chords.prog.triads')}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Campo harmônico: os 7 acordes do tom */}
      <section className="chp__field" aria-labelledby="chp-field">
        <h2 id="chp-field" className="chp__label">
          {t('chords.prog.field', { key: keyName, mode: t(`chords.prog.${mode}`).toLowerCase() })}
        </h2>
        <ol className="chp__chords">
          {field.map((c) => (
            <li key={c.degree}>
              <button
                type="button"
                className="chp__chord"
                onClick={() => fieldChord(c)}
                aria-label={
                  preset === 'custom'
                    ? t('chords.prog.addChord', { chord: chordTitle(t, c.root, c.type, names[c.degree]) })
                    : t('chords.prog.hearChord', { chord: chordTitle(t, c.root, c.type, names[c.degree]) })
                }
              >
                <span className="chp__roman">{romanLabel(c)}</span>
                <span className="chp__symbol">{symbolOf(c)}</span>
              </button>
            </li>
          ))}
        </ol>
        <p className="scl__hint">{t(preset === 'custom' ? 'chords.prog.fieldAdd' : 'chords.prog.fieldHint')}</p>
      </section>

      {/* A progressão escolhida */}
      <section className="chp__prog" aria-labelledby="chp-prog">
        <div className="chp__prog-head">
          <label className="scl__field scl__field--scale">
            <span id="chp-prog">{t('chords.prog.progression')}</span>
            <select value={preset} onChange={(e) => choosePreset(e.target.value)}>
              {['major', 'minor'].map((m) => (
                <optgroup key={m} label={t(`chords.prog.in${m === 'major' ? 'Major' : 'Minor'}`)}>
                  {PROGRESSIONS.filter((p) => p.mode === m).map((p) => (
                    <option key={p.id} value={p.id}>
                      {presetLabel(p)}
                    </option>
                  ))}
                </optgroup>
              ))}
              <option value="custom">{t('chords.prog.custom')}</option>
            </select>
          </label>
          {preset === 'custom' && custom.length > 0 && (
            <button type="button" className="ear__preset" onClick={() => update({ custom: [] })}>
              {t('chords.prog.clear')}
            </button>
          )}
        </div>
        {presetDef && <p className="scl__hint">{t(`chords.prog.about.${presetDef.id}`)}</p>}
      </section>
      </>
      )}

      <section className="chp__prog" aria-label={t('chords.prog.progression')}>

        {chords.length === 0 ? (
          <p className="chp__empty">{t('chords.prog.empty')}</p>
        ) : (
          <ol className="chp__chords chp__chords--prog">
            {chords.map((c, i) => (
              <li key={i} className="chp__step" data-now={shown === i || undefined} data-next={play && next === i ? '' : undefined}>
                <button
                  type="button"
                  className="chp__chord"
                  onClick={() => viewChord(i)}
                  aria-current={shown === i ? 'step' : undefined}
                  aria-label={t('chords.prog.stepN', { n: i + 1, chord: chordTitle(t, c.root, c.type, names[c.degree]) })}
                >
                  {!simple && <span className="chp__roman">{romanLabel(c)}</span>}
                  <span className="chp__symbol">{symbolOf(c)}</span>
                </button>
                {preset === 'custom' && !simple && (
                  <button
                    type="button"
                    className="chp__remove"
                    onClick={() => removeStep(i)}
                    aria-label={t('chords.prog.remove', { chord: symbolOf(c) })}
                  >
                    ×
                  </button>
                )}
              </li>
            ))}
          </ol>
        )}
      </section>

      {chord && (
        <div className="scl__board chd__board" ref={boardRef}>
          <div className="chp__now" aria-hidden="true">
            {count > 0 ? (
              <span className="chd__symbol chp__count" key={`c${count}`}>
                {count}
              </span>
            ) : (
              <span className="chd__symbol">{symbolOf(chord)}</span>
            )}
            {next >= 0 && next !== shown && (
              <span className="chp__next">{t('chords.prog.then', { chord: symbolOf(chords[next]) })}</span>
            )}
            {play && (
              <span className="chp__beats">
                {Array.from({ length: beats }, (_, b) => (
                  <span key={b} data-on={count === 0 && now.beat === b ? '' : undefined} />
                ))}
              </span>
            )}
          </div>
          <FretboardView
            openNotes={OPEN}
            frets={CHORD_TOOL.frets}
            vertical={vertical}
            leftHanded={settings.leftHanded}
            stringLabels={STRING_LABELS}
            marks={marks}
            barres={voicing.barres}
            muted={voicing.frets.flatMap((f, s) => (f === null ? [s] : []))}
            pluck={pluck}
            label={t('chords.boardLabel', { chord: chordTitle(t, chord.root, chord.type, names[chord.degree]) })}
          />
        </div>
      )}

      {chord && (
        <div className="scl__under">
          <ul className="scl__legend" aria-hidden="true">
            <li data-tone="root">{t('chords.legendRoot')}</li>
            <li data-tone="note">{t('chords.legendNote')}</li>
            {ghost && next >= 0 && <li data-tone="dim">{t('chords.prog.legendNext')}</li>}
          </ul>
          <label className="scl__toggle">
            <input type="checkbox" checked={settings.leftHanded} onChange={(e) => updateAll({ leftHanded: e.target.checked })} />
            {t('chords.leftHanded')}
          </label>
        </div>
      )}

      <section className="scl__panel scl__train chp__train" aria-labelledby="chp-train">
        <h2 id="chp-train" className="scl__panel-title">
          {t('chords.prog.train')}
        </h2>
        <p className="scl__hint">{simple ? t('chords.simple.playHint') : t('chords.prog.trainHint')}</p>

        <div className="scl__row">
          <span id="chp-tempo" className="scl__label">
            {t(simple ? 'chords.simple.speed' : 'scales.tempo')}
          </span>
          <div className="scl__stepper" role="group" aria-labelledby="chp-tempo">
            <button type="button" onClick={() => update({ bpm: clampBpm(bpm - CHORD_TOOL.bpmStep) })} aria-label={t('scales.slower')}>
              <Icon name="minus" size={20} />
            </button>
            <output aria-live="polite">{bpm} BPM</output>
            <button type="button" onClick={() => update({ bpm: clampBpm(bpm + CHORD_TOOL.bpmStep) })} aria-label={t('scales.faster')}>
              <Icon name="plus" size={20} />
            </button>
          </div>
        </div>

        {!simple && (
        <div className="scl__row">
          <span id="chp-beats" className="scl__label">
            {t('chords.prog.beats')}
          </span>
          <div className="scl__seg seg" role="group" aria-labelledby="chp-beats">
            {CHORD_TOOL.beats.map((n) => (
              <button key={n} type="button" className="scl__chip scl__chip--num" aria-pressed={beats === n} onClick={() => update({ beats: n })}>
                {n}
              </button>
            ))}
          </div>
        </div>
        )}

        <div className="scl__row">
          <span id="chp-pattern" className="scl__label">
            {t(simple ? 'chords.simple.strum' : 'chords.prog.pattern')}
          </span>
          <div className="scl__seg chd__shape-list" role="group" aria-labelledby="chp-pattern">
            {(simple ? SIMPLE_PATTERNS : CHORD_TOOL.patterns).map((p) => (
              <button key={p} type="button" className="scl__chip" aria-pressed={pattern === p} onClick={() => update({ pattern: p })}>
                {t(simple ? `chords.simple.strums.${p}` : `chords.prog.patterns.${p}`)}
              </button>
            ))}
          </div>
        </div>
        {!simple && <p className="scl__hint chp__pattern-hint">{t(`chords.prog.patternHints.${pattern}`)}</p>}

        <div className="scl__actions">
          <button type="button" className="btn btn--ghost" onClick={() => startPlaying('listen')} disabled={!chords.length}>
            <Icon name={play === 'listen' ? 'stop' : 'sound'} size={20} />
            {play === 'listen' ? t('scales.stop') : t('chords.prog.listen')}
          </button>
          <button type="button" className="btn btn--primary" onClick={() => startPlaying('along')} disabled={!chords.length}>
            <Icon name={play === 'along' ? 'stop' : 'metronome'} size={20} />
            {play === 'along' ? t('scales.stop') : t('chords.prog.playAlong')}
          </button>
        </div>
        <p className="sr-only" aria-live="polite">
          {count > 0 ? t('scales.countIn', { n: count }) : ''}
        </p>
        {loadError && (
          <p className="scl__error" role="alert">
            {t('chords.loadError')}
          </p>
        )}

        {!simple && (
        <details className="scl__more">
          <summary>
            {t('scales.more')}
            <span className="scl__more-now">{t(`chords.prog.voicings.${voicingPref}`)}</span>
          </summary>
          <div className="scl__more-body">
            <div className="scl__row">
              <span id="chp-voicing" className="scl__label">
                {t('chords.prog.voicing')}
              </span>
              <div className="scl__seg chd__shape-list" role="group" aria-labelledby="chp-voicing">
                {CHORD_TOOL.voicings.map((v) => (
                  <button key={v} type="button" className="scl__chip" aria-pressed={voicingPref === v} onClick={() => update({ voicing: v })}>
                    {t(`chords.prog.voicings.${v}`)}
                  </button>
                ))}
              </div>
            </div>
            <p className="scl__hint">{t(`chords.prog.voicingHints.${voicingPref}`)}</p>
            <label className="scl__toggle">
              <input type="checkbox" checked={clicks} onChange={(e) => update({ clicks: e.target.checked })} />
              {t('chords.prog.clicks')}
            </label>
            <label className="scl__toggle">
              <input type="checkbox" checked={guide} onChange={(e) => update({ guide: e.target.checked })} />
              {t('chords.prog.guide')}
            </label>
            <label className="scl__toggle">
              <input type="checkbox" checked={ghost} onChange={(e) => update({ ghost: e.target.checked })} />
              {t('chords.prog.ghost')}
            </label>
          </div>
        </details>
        )}
        {!simple && <p className="scl__hint scl__keys">{t('chords.prog.shortcuts')}</p>}
      </section>

      <details className="scl__tips">
        <summary>{t('chords.prog.howTo')}</summary>
        <ol>
          {TIPS.map((id) => (
            <li key={id}>{t(`chords.prog.tips.${id}`)}</li>
          ))}
        </ol>
      </details>
    </>
  )
}

