import { useEffect, useMemo, useRef, useState } from 'react'
import { playReference } from '../../audio/referenceTone.js'
import { createScalePlayer } from '../../audio/scalePlayer.js'
import FretboardView from '../../components/FretboardView.jsx'
import Icon from '../../components/Icon.jsx'
import { PROFICIENCY, SCALE_TOOL, STORAGE_KEYS, XP } from '../../config.js'
import useMediaQuery from '../../hooks/useMediaQuery.js'
import useMicNote from '../../hooks/useMicNote.js'
import useShortcuts from '../../hooks/useShortcuts.js'
import { useI18n } from '../../i18n/I18nContext.jsx'
import { scrollToElement } from '../../scroll/smoothScroll.js'
import { cellKey, STANDARD_GUITAR } from '../../music/fretboard.js'
import { midiToFrequency, SHARP_NAMES } from '../../music/notes.js'
import {
  CHARACTERISTIC,
  PATTERNS,
  practiceOrder,
  RELATIVE,
  SCALE_GROUPS,
  SCALES,
  scaleCells,
  scaleDegrees,
  scalePositions,
  scaleSteps,
  spellScale,
} from '../../music/scales.js'
import { itemMastery } from '../../progress/mastery.js'
import { probeReady, saveAnswer } from '../../progress/proficiency.js'
import { rewardPractice } from '../../progress/rewards.js'
import { IGNORE_BELOW, PASS_ACCURACY, readScalesProgress, recordPass, saveScalesProgress, scaleItemKey } from '../../progress/scalesProgress.js'

// Escalas: escolha o tom e a escala e veja as notas no braço (tônica em âmbar, graus opcionais),
// decore um desenho por vez, ouça a escala com som de violão e treine junto com o metrônomo.
// Com o microfone ligado, o Tocar junto confere cada nota e alimenta o nível de escalas do radar.

const OPEN = STANDARD_GUITAR
const STRING_LABELS = ['E', 'A', 'D', 'G', 'B', 'E']
const ROOTS = Array.from({ length: 12 }, (_, pc) => pc)
const TIPS = ['t1', 't2', 't3', 't4', 't5', 't6']
const LATE_MS = 300 // o microfone leva um instante para firmar a nota: cada nota vale até um pouco depois da próxima

// Nomes com os símbolos de verdade: C# → C♯, Bb → B♭, b3 → ♭3
const pretty = (name) => name.replace(/#/g, '♯').replace(/^([A-G])(b+)$/, (_, letter, flats) => letter + '♭'.repeat(flats.length))
const prettyDegree = (degree) => degree.replace(/b/g, '♭').replace(/#/g, '♯')
const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1)
const clampBpm = (bpm) =>
  Math.min(SCALE_TOOL.maxBpm, Math.max(SCALE_TOOL.minBpm, Math.round(Number(bpm)) || SCALE_TOOL.defaults.bpm))

function readSettings() {
  let saved = {}
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.scales)) ?? {}
  } catch {
    saved = {}
  }
  const d = SCALE_TOOL.defaults
  const s = { ...d, ...saved }
  return {
    root: Number.isInteger(s.root) && s.root >= 0 && s.root < 12 ? s.root : d.root,
    scale: s.scale in SCALES ? s.scale : d.scale,
    labels: s.labels === 'degrees' ? 'degrees' : 'notes',
    position: Number.isInteger(s.position) && s.position >= 0 ? s.position : d.position, // 0 = braço todo
    bpm: clampBpm(s.bpm),
    perBeat: SCALE_TOOL.perBeat.includes(s.perBeat) ? s.perBeat : d.perBeat,
    pattern: PATTERNS.includes(s.pattern) ? s.pattern : d.pattern,
    guide: s.guide !== false,
    leftHanded: Boolean(s.leftHanded),
  }
}

export default function Scales() {
  const { t } = useI18n()
  const [settings, setSettings] = useState(readSettings)
  const [play, setPlay] = useState(null) // null | 'listen' (ouvir) | 'along' (tocar junto)
  const [current, setCurrent] = useState(-1) // posição da nota tocando agora no exercício
  const [count, setCount] = useState(0) // contagem antes do treino: 4, 3, 2, 1
  const [pluck, setPluck] = useState(null)
  const [loadError, setLoadError] = useState(false)
  const [hitNow, setHitNow] = useState(false) // o microfone já ouviu a nota da vez
  const [score, setScore] = useState(null) // { hits, total, last }: placar do treino conferido
  const { mic, start: startMic, stop: stopMic, noteRef } = useMicNote()
  const micOn = mic === 'on'
  const judgeRef = useRef(null) // conferência em andamento (notas esperando o microfone)
  const hearingRef = useRef(null) // "ouvindo A": escrito direto na tela, muda a cada quadro
  const playerRef = useRef(null)
  const runRef = useRef([]) // as notas do exercício que está tocando
  const boardRef = useRef(null)
  const mountedRef = useRef(true)
  const vertical = useMediaQuery('(max-width: 599px)') // celular em pé: braço em pé
  const { root, scale, labels, bpm, perBeat, pattern, guide, leftHanded } = settings

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.scales, JSON.stringify(settings))
    } catch {
      // sem espaço ou modo privado: segue sem salvar
    }
  }, [settings])

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      playerRef.current?.stop()
    }
  }, [])

  // ---------- A escala ----------
  const steps = SCALES[scale]
  const names = spellScale(root, scale)
  const degrees = scaleDegrees(scale)
  const nameOf = (step) => pretty(names[steps.indexOf(step)])
  const degreeOf = (step) => prettyDegree(degrees[steps.indexOf(step)])
  const color = CHARACTERISTIC[scale]
  const scaleTitle = (pc, id) => t('scales.title', { root: pretty(spellScale(pc, id)[0]), scale: t(`scales.names.${id}`) })
  const title = scaleTitle(root, scale)
  const relative = RELATIVE[scale]

  // ---------- No braço ----------
  const positions = useMemo(() => scalePositions(OPEN, root, scale), [root, scale])
  const position = Math.min(settings.position, positions.length)
  const shape = position ? positions[position - 1] : null
  // O braço vai até a casa 15, ou um pouco mais se algum desenho passar disso
  const frets = Math.max(15, ...positions.flat().map((c) => c.fret))
  const cells = useMemo(() => scaleCells(OPEN, root, scale, frets), [root, scale, frets])
  const inShape = new Set(shape?.map(cellKey))
  const exercise = shape ?? positions[0] // o treino usa o desenho escolhido (o 1º, com o braço todo)
  const sequence = useMemo(() => practiceOrder(exercise.length, pattern).map((i) => exercise[i]), [exercise, pattern])
  const now = play && current >= 0 ? runRef.current[current] : null
  const shapeFrets = shape?.map((c) => c.fret) ?? []

  const marks = cells.map((cell) => {
    const outside = shape && !inShape.has(cellKey(cell))
    const sounding = now && now.string === cell.string && now.fret === cell.fret
    const tone = sounding ? (hitNow ? 'correct' : 'play') : outside ? 'dim' : cell.step === 0 ? 'root' : cell.step === color ? 'color' : 'note'
    const text = outside ? null : labels === 'degrees' ? degreeOf(cell.step) : nameOf(cell.step)
    return { string: cell.string, fret: cell.fret, tone, text }
  })

  // ---------- Tocar ----------
  function stopPlaying() {
    playerRef.current?.stop()
    judgeRef.current = null
    setPlay(null)
    setCurrent(-1)
    setCount(0)
    setHitNow(false)
  }

  // Ligar ou desligar o microfone recomeça o treino (o guia fica mudo com o microfone ligado)
  function toggleMic() {
    stopPlaying()
    if (micOn) stopMic()
    else startMic()
  }

  // Nome de uma nota ouvida: com a grafia da escala, se ela fizer parte
  const nameOfMidi = (midi) => {
    const step = (midi - root + 120) % 12
    return steps.includes(step) ? nameOf(step) : pretty(SHARP_NAMES[midi % 12])
  }

  // Mudar o tom, a escala, o desenho ou o andamento para o que estiver tocando
  const update = (changes) => {
    if (play && Object.keys(changes).some((key) => key !== 'labels' && key !== 'leftHanded')) stopPlaying()
    setSettings((s) => ({ ...s, ...changes }))
  }

  // Ao começar a tocar, traz o braço para a tela se ele estiver fora (o botão fica lá embaixo)
  function showBoard() {
    const board = boardRef.current
    const headerH = document.querySelector('.header')?.offsetHeight ?? 0
    const top = board.getBoundingClientRect().top
    if (top < headerH || top > window.innerHeight * 0.4) scrollToElement(board, -(headerH + 16))
  }

  async function startPlaying(kind) {
    if (play === kind) return stopPlaying()
    playerRef.current ??= createScalePlayer()
    runRef.current = sequence
    setLoadError(false)
    setPlay(kind)
    setCurrent(-1)
    setCount(0)
    showBoard()
    const along = kind === 'along'
    const check = along && micOn // conferir cada nota com o microfone
    judgeRef.current = check
      ? {
          pending: [], // notas tocadas que ainda podem ser ouvidas: { index, midi, end, hit }
          hits: 0,
          total: 0,
          passHits: 0,
          passTotal: 0,
          last: null,
          stepMs: 60000 / bpm / perBeat,
          scale,
          shape: position || 1,
          hearing: (midi) => t('scales.hearing', { note: nameOfMidi(midi) }),
        }
      : null
    setScore(check ? { hits: 0, total: 0, last: null } : null)
    const started = await playerRef.current.start({
      midis: sequence.map((c) => c.midi),
      bpm,
      perBeat,
      countIn: along ? SCALE_TOOL.countIn : 0,
      clicks: along,
      guide: !along || (guide && !check), // o guia não pode tocar enquanto o microfone escuta
      loop: along, // tocar junto repete até a pessoa parar
    })
    if (started === false && mountedRef.current) {
      setPlay(null)
      setLoadError(true)
    }
  }

  // Enquanto toca: acende a nota e faz a corda vibrar no instante em que o som sai da caixa
  useEffect(() => {
    if (!play) return
    let frame = 0

    // A nota da vez vale se o microfone ouvir a nota certa (ou a mesma uma oitava acima ou abaixo,
    // porque o microfone às vezes erra a oitava) entre o clique dela e um pouco depois do próximo
    const judge = (j, now) => {
      const heard = noteRef.current
      const newest = j.pending.at(-1)
      for (const p of j.pending) {
        if (!p.hit && heard !== null && (heard === p.midi || Math.abs(heard - p.midi) === 12)) {
          p.hit = true
          if (p === newest) setHitNow(true)
        }
      }
      let changed = false
      while (j.pending.length && now > j.pending[0].end) {
        const p = j.pending.shift()
        j.hits += p.hit ? 1 : 0
        j.passHits += p.hit ? 1 : 0
        j.total++
        j.passTotal++
        changed = true
        // Fim de uma volta no desenho: vira uma resposta do modelo de domínio
        if (p.index === runRef.current.length - 1) {
          const pass = { scale: j.scale, shape: j.shape, hits: j.passHits, total: j.passTotal, msPerNote: j.stepMs }
          const before = readScalesProgress()
          saveScalesProgress(recordPass(before, { ...pass, now: Date.now() }))
          // XP e medição do domínio: só voltas em que a pessoa estava tocando (como no modelo de domínio).
          // A primeira volta justa num desenho que não aparece há um tempo é a medição (src/progress/proficiency.js)
          const accuracy = pass.hits / pass.total
          if (accuracy >= IGNORE_BELOW) {
            const key = scaleItemKey(pass.scale, pass.shape)
            const correct = accuracy >= PASS_ACCURACY
            saveAnswer('scales', key, {
              probe: probeReady('scales', key),
              correct,
              ms: pass.msPerNote, // na escala, vale a rapidez de cada nota
              rules: { ...PROFICIENCY, ...PROFICIENCY.scale },
            })
            const mastery = itemMastery(before.items[key], Date.now())
            rewardPractice('scales', { correct, mastery, xp: XP.scalePass, ms: pass.total * pass.msPerNote })
          }
          j.last = Math.round((100 * j.passHits) / j.passTotal)
          j.passHits = 0
          j.passTotal = 0
        }
      }
      if (changed) setScore({ hits: j.hits, total: j.total, last: j.last })
      const text = heard === null ? '' : j.hearing(heard)
      if (hearingRef.current && hearingRef.current.textContent !== text) hearingRef.current.textContent = text
    }

    const tick = () => {
      const player = playerRef.current
      const j = judgeRef.current
      const now = performance.now()
      for (const event of player.takeHeard()) {
        if (event.index < 0) {
          setCount(event.count)
        } else {
          const cell = runRef.current[event.index]
          setCount(0)
          setCurrent(event.index)
          setHitNow(false)
          setPluck({ string: cell.string, at: now, tone: 'play' })
          j?.pending.push({ index: event.index, midi: cell.midi, end: now + j.stepMs + LATE_MS, hit: false })
        }
      }
      if (j) judge(j, now)
      if (player.finished) {
        player.stop()
        setPlay(null)
        setCurrent(-1)
        return
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [play])

  const bpmStep = SCALE_TOOL.bpmStep

  // Teclado: Espaço toca junto e para, O ouve a escala, ↑ ↓ mudam o andamento, ← → trocam o desenho
  useShortcuts((e) => {
    const key = e.key.toLowerCase()
    if (key === ' ') startPlaying('along')
    else if (key === 'o') startPlaying('listen')
    else if (key === 'arrowup' || key === 'arrowdown') update({ bpm: clampBpm(bpm + (key === 'arrowup' ? bpmStep : -bpmStep)) })
    else if (key === 'arrowleft' || key === 'arrowright') {
      const next = position + (key === 'arrowright' ? 1 : -1)
      if (next < 0 || next > positions.length) return false
      update({ position: next })
    } else return false
    return true
  })

  // Clicar numa nota da lista: ouve essa nota (na altura em que ela aparece no desenho)
  const hear = (step) => {
    const cell = exercise.find((c) => c.step === step)
    if (cell) playReference(midiToFrequency(cell.midi), 'guitar')
  }

  const toneOf = (step) => (step === 0 ? 'root' : step === color ? 'color' : 'note')

  return (
    <section className="container scl">
      <header className="scl__head">
        <h1 className="scl__title">{t('tools.scales.name')}</h1>
        <p className="scl__intro">{t('scales.intro')}</p>
      </header>

      <div className="scl__controls">
        <label className="scl__field">
          <span>{t('scales.key')}</span>
          <select value={root} onChange={(e) => update({ root: Number(e.target.value) })}>
            {/* Cada tom aparece com a grafia que a escala escolhida usa (Db maior, C# menor) */}
            {ROOTS.map((pc) => (
              <option key={pc} value={pc}>
                {pretty(spellScale(pc, scale)[0])}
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
        <div className="scl__field">
          <span id="scl-show">{t('scales.show')}</span>
          <div className="scl__seg seg" role="group" aria-labelledby="scl-show">
            {['notes', 'degrees'].map((value) => (
              <button
                key={value}
                type="button"
                className="scl__chip"
                aria-pressed={labels === value}
                onClick={() => update({ labels: value })}
              >
                {t(value === 'notes' ? 'scales.showNotes' : 'scales.showDegrees')}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="scl__positions">
        <span id="scl-pos">{t('scales.position')}</span>
        <div className="scl__seg seg" role="group" aria-labelledby="scl-pos">
          <button type="button" className="scl__chip" aria-pressed={position === 0} onClick={() => update({ position: 0 })}>
            {t('scales.whole')}
          </button>
          {positions.map((_, i) => (
            <button
              key={i}
              type="button"
              className="scl__chip scl__chip--num"
              aria-pressed={position === i + 1}
              aria-label={t('scales.positionN', { n: i + 1 })}
              onClick={() => update({ position: i + 1 })}
            >
              {i + 1}
            </button>
          ))}
        </div>
      </div>

      <div className="scl__board" ref={boardRef}>
        <FretboardView
          openNotes={OPEN}
          frets={frets}
          vertical={vertical}
          leftHanded={leftHanded}
          stringLabels={STRING_LABELS}
          marks={marks}
          pluck={pluck}
          label={t('scales.boardLabel', { title })}
        />
      </div>

      {/* Tocando: a nota da vez e o placar ficam colados no braço (e presos na tela ao rolar) */}
      {(play || score) && (
        <div className="scl__live">
          <div className="scl__now" aria-hidden="true" data-state={count ? 'count' : now ? 'note' : 'idle'}>
            {count > 0 && <span className="scl__now-big" key={`c${count}`}>{count}</span>}
            {!count && now && (
              <>
                <span className="scl__now-big" key={`n${current}`} data-tone={toneOf(now.step)} data-hit={hitNow}>
                  {labels === 'degrees' ? degreeOf(now.step) : nameOf(now.step)}
                </span>
                <span className="scl__now-where">{t('scales.nowAt', { string: 6 - now.string, fret: now.fret })}</span>
              </>
            )}
          </div>
          {score && (
            <p className="scl__score">
              <span>{t('scales.score', { hits: score.hits, total: score.total })}</span>
              {score.last !== null && <span>{t('scales.lastPass', { pct: score.last })}</span>}
              {play === 'along' && micOn && <span className="scl__hearing" ref={hearingRef} aria-hidden="true" />}
            </p>
          )}
          {play && (
            <button type="button" className="btn btn--ghost scl__live-stop" onClick={stopPlaying}>
              <Icon name="stop" size={20} />
              {t('scales.stop')}
            </button>
          )}
        </div>
      )}

      <div className="scl__under">
        <p className="scl__where">
          {shape
            ? t('scales.shapeInfo', {
                n: position,
                total: positions.length,
                from: Math.min(...shapeFrets),
                to: Math.max(...shapeFrets),
              })
            : t('scales.wholeHint', { frets })}
        </p>
        <ul className="scl__legend" aria-hidden="true">
          <li data-tone="root">{t('scales.legendRoot')}</li>
          <li data-tone="note">{t('scales.legendNote')}</li>
          {color !== undefined && <li data-tone="color">{t('scales.legendColor')}</li>}
          {shape && <li data-tone="dim">{t('scales.legendOther')}</li>}
        </ul>
        <label className="scl__toggle">
          <input type="checkbox" checked={leftHanded} onChange={(e) => update({ leftHanded: e.target.checked })} />
          {t('scales.leftHanded')}
        </label>
      </div>

      <div className="scl__panels">
        <section className="scl__panel" aria-labelledby="scl-about">
          <h2 id="scl-about" className="scl__panel-title">
            {capitalize(title)}
          </h2>
          <ol className="scl__notes">
            {steps.map((step, i) => (
              <li key={step}>
                <button
                  type="button"
                  className="scl__note"
                  data-tone={toneOf(step)}
                  onClick={() => hear(step)}
                  aria-label={t('scales.hearNote', { note: pretty(names[i]), degree: prettyDegree(degrees[i]) })}
                >
                  <span className="scl__note-name">{pretty(names[i])}</span>
                  <span className="scl__note-degree">{prettyDegree(degrees[i])}</span>
                </button>
              </li>
            ))}
          </ol>
          <p className="scl__formula">
            <span className="scl__label">{t('scales.formula')}</span>
            <span className="scl__steps">
              {scaleSteps(scale).map((s, i) => (
                <span key={i}>{t(`scales.step${s}`)}</span>
              ))}
            </span>
          </p>
          <p className="scl__hint">{t('scales.formulaHint')}</p>
          <p className="scl__text">{t(`scales.about.${scale}`)}</p>
          {color !== undefined && (
            <p className="scl__text">{t('scales.colorNote', { degree: degreeOf(color), note: nameOf(color) })}</p>
          )}
          {relative && (
            <p className="scl__text">
              {t('scales.relative', { name: scaleTitle((root + relative.shift) % 12, relative.scale) })}
            </p>
          )}
        </section>

        <section className="scl__panel scl__train" aria-labelledby="scl-train">
          <h2 id="scl-train" className="scl__panel-title">
            {t('scales.train')}
          </h2>
          <p className="scl__hint">{t('scales.trainHint', { n: SCALE_TOOL.countIn })}</p>

          <div className="scl__row">
            <span id="scl-tempo" className="scl__label">
              {t('scales.tempo')}
            </span>
            <div className="scl__stepper" role="group" aria-labelledby="scl-tempo">
              <button type="button" onClick={() => update({ bpm: clampBpm(bpm - bpmStep) })} aria-label={t('scales.slower')}>
                <Icon name="minus" size={20} />
              </button>
              <output aria-live="polite">{bpm} BPM</output>
              <button type="button" onClick={() => update({ bpm: clampBpm(bpm + bpmStep) })} aria-label={t('scales.faster')}>
                <Icon name="plus" size={20} />
              </button>
            </div>
          </div>

          <div className="scl__actions">
            <button type="button" className="btn btn--ghost" onClick={() => startPlaying('listen')}>
              <Icon name={play === 'listen' ? 'stop' : 'sound'} size={20} />
              {play === 'listen' ? t('scales.stop') : t('scales.listen')}
            </button>
            <button type="button" className="btn btn--primary" onClick={() => startPlaying('along')}>
              <Icon name={play === 'along' ? 'stop' : 'metronome'} size={20} />
              {play === 'along' ? t('scales.stop') : t('scales.playAlong')}
            </button>
          </div>

          <p className="sr-only" aria-live="polite">
            {count > 0 ? t('scales.countIn', { n: count }) : score?.last != null ? t('scales.lastPass', { pct: score.last }) : ''}
          </p>
          {loadError && (
            <p className="scl__error" role="alert">
              {t('scales.loadError')}
            </p>
          )}

          {/* Conferir com o microfone: só liga quando a pessoa pede, com a explicação antes */}
          <div className="scl__mic">
            <p className="scl__hint">{t(micOn ? 'scales.micOn' : 'scales.micText')}</p>
            {mic === 'denied' && <p className="scl__error">{t('tuner.micDenied')}</p>}
            {mic === 'error' && <p className="scl__error">{t('tuner.micError')}</p>}
            {mic === 'unsupported' && <p className="scl__error">{t('tuner.micUnsupported')}</p>}
            {mic !== 'unsupported' && (
              <button type="button" className="btn btn--ghost" onClick={toggleMic} disabled={mic === 'starting'}>
                <Icon name="mic" size={20} />
                {micOn ? t('tuner.micStop') : mic === 'starting' ? t('tuner.micStarting') : t('scales.micStart')}
              </button>
            )}
          </div>

          {/* O que quase ninguém muda no começo fica guardado aqui (já vem com valores bons) */}
          <details className="scl__more">
            <summary>
              {t('scales.more')}
              <span className="scl__more-now">
                {t('scales.moreNow', { n: perBeat, order: t(`scales.${pattern}`).toLowerCase() })}
              </span>
            </summary>
            <div className="scl__more-body">
              <div className="scl__row">
                <span id="scl-per" className="scl__label">
                  {t('scales.perBeat')}
                </span>
                <div className="scl__seg seg" role="group" aria-labelledby="scl-per">
                  {SCALE_TOOL.perBeat.map((n) => (
                    <button
                      key={n}
                      type="button"
                      className="scl__chip scl__chip--num"
                      aria-pressed={perBeat === n}
                      onClick={() => update({ perBeat: n })}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>

              <div className="scl__row">
                <span id="scl-order" className="scl__label">
                  {t('scales.order')}
                </span>
                <div className="scl__seg seg" role="group" aria-labelledby="scl-order">
                  {PATTERNS.map((p) => (
                    <button key={p} type="button" className="scl__chip" aria-pressed={pattern === p} onClick={() => update({ pattern: p })}>
                      {t(`scales.${p}`)}
                    </button>
                  ))}
                </div>
              </div>

              <label className="scl__toggle">
                <input
                  type="checkbox"
                  checked={guide && !micOn}
                  disabled={micOn}
                  onChange={(e) => update({ guide: e.target.checked })}
                />
                {t('scales.guide')}
              </label>
            </div>
          </details>
          <p className="scl__hint scl__keys">{t('scales.shortcuts')}</p>
        </section>
      </div>

      <details className="scl__tips">
        <summary>{t('scales.howTo')}</summary>
        <ol>
          {TIPS.map((id) => (
            <li key={id}>{t(`scales.tips.${id}`)}</li>
          ))}
        </ol>
      </details>
    </section>
  )
}
