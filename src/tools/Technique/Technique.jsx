import { useEffect, useMemo, useRef, useState } from 'react'
import FretboardView from '../../components/FretboardView.jsx'
import Icon from '../../components/Icon.jsx'
import { PROFICIENCY, STORAGE_KEYS, TECHNIQUE_TOOL, XP } from '../../config.js'
import { isLeftHanded, setLeftHanded } from '../../settings/settings.js'
import useMediaQuery from '../../hooks/useMediaQuery.js'
import useMicNote, { FAST_MIC } from '../../hooks/useMicNote.js'
import usePlayAlong from '../../hooks/usePlayAlong.js'
import useShortcuts from '../../hooks/useShortcuts.js'
import { useI18n } from '../../i18n/I18nContext.jsx'
import { followMark, showMarks } from '../../scroll/followBoard.js'
import { STANDARD_GUITAR } from '../../music/fretboard.js'
import { SHARP_NAMES } from '../../music/notes.js'
import {
  betterRecord,
  dailyRoutine,
  EXERCISES,
  exerciseCells,
  exerciseKey,
  FINGER_ORDERS,
  LEGATO_PAIRS,
  nextTempo,
  routineBpm,
  START_FRETS,
} from '../../music/technique.js'
import { probeReady, readSkillRecord, saveAnswer } from '../../progress/proficiency.js'
import { rewardPractice } from '../../progress/rewards.js'
import { IGNORE_BELOW, PASS_ACCURACY } from '../../progress/scalesProgress.js'
import { pretty } from '../Chords/chordLabels.js'

// Técnica: exercícios de dedos e palhetada com o metrônomo e o som do violão (cromático, aranha,
// pulando cordas, ligados e palhetada alternada) e uma rotina curta do dia.
// Com o microfone, cada volta é conferida: guarda o recorde limpo, sobe o andamento aos poucos
// (escada de velocidade) e conta para o nível de Técnica do radar, junto com as escalas tocadas junto.

const T = TECHNIQUE_TOOL
const STRING_LABELS = ['E', 'A', 'D', 'G', 'B', 'E']
const TIPS = ['t1', 't2', 't3', 't4', 't5', 't6']
const clampBpm = (bpm) => Math.min(T.maxBpm, Math.max(T.minBpm, Math.round(Number(bpm)) || T.defaults.bpm))
// Número do dia (no fuso da pessoa): a rotina muda um pouco a cada dia
const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000)
const mmss = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

function readSettings() {
  let saved = {}
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.technique)) ?? {}
  } catch {
    saved = {}
  }
  const d = T.defaults
  const s = { ...d, ...saved }
  return {
    section: T.sections.includes(s.section) ? s.section : d.section,
    exercise: EXERCISES.includes(s.exercise) ? s.exercise : d.exercise,
    order: FINGER_ORDERS.includes(s.order) ? s.order : d.order,
    pair: LEGATO_PAIRS.includes(s.pair) ? s.pair : d.pair,
    start: START_FRETS.includes(s.start) ? s.start : d.start,
    bpm: clampBpm(s.bpm),
    perBeat: T.perBeat.includes(s.perBeat) ? s.perBeat : d.perBeat,
    guide: s.guide !== false,
    ladder: s.ladder !== false,
    leftHanded: isLeftHanded(), // vem de Configurações (Mão que toca)
    records: s.records && typeof s.records === 'object' ? s.records : {}, // { item: { bpm, perBeat } }
  }
}

// preset: opções forçadas ao abrir (o treino montado abre a parte e o exercício do bloco, src/pages/Workout.jsx)
export default function Technique({ preset }) {
  const { t } = useI18n()
  const [settings, setSettings] = useState(() => ({ ...readSettings(), ...preset }))
  const { mic, start: startMic, stop: stopMic, noteRef, rawRef } = useMicNote(FAST_MIC) // resposta rápida, para BPM alto
  const micOn = mic === 'on'
  const along = usePlayAlong({ noteRef, rawRef }) // tocar e conferir (src/hooks/usePlayAlong.js)
  const { play, current, count, pluck, hitNow, score, loadError } = along
  const [routine, setRoutine] = useState(null) // { index, left } enquanto a rotina toca; { done: true } no fim
  const [news, setNews] = useState(null) // aviso da escada ou do recorde: { kind, bpm, n }
  const ladderRef = useRef({ clean: 0, misses: 0 }) // voltas limpas e com erro seguidas (escada de velocidade)
  const endsAt = useRef(0)
  const live = useRef({})
  const boardRef = useRef(null)
  const vertical = useMediaQuery('(max-width: 599px)')
  const steps = useMemo(() => dailyRoutine(today()), [])
  const { section, exercise, order, pair, start, bpm, perBeat, guide, ladder, leftHanded, records } = settings
  const running = Boolean(routine && !routine.done)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.technique, JSON.stringify(settings))
    } catch {
      // sem espaço ou modo privado: segue sem salvar
    }
    setLeftHanded(settings.leftHanded)
  }, [settings])

  // ---------- O exercício da vez: o escolhido, ou o passo da rotina ----------
  const step = section === 'routine' ? steps[running ? routine.index : 0] : { exercise, order, pair }
  const cells = useMemo(
    () => exerciseCells(step.exercise, { start, order: step.order, pair: step.pair }),
    [step.exercise, step.order, step.pair, start],
  )
  const key = exerciseKey(step.exercise, step)
  const record = records[key]
  const stepName = (s) => {
    const name = t(`technique.exercises.${s.exercise}.name`)
    if (s.exercise === 'chromatic') return t('technique.nameOrder', { name, order: s.order.split('').join('-') })
    if (s.exercise === 'legato') return t('technique.namePair', { name, a: s.pair[0], b: s.pair[1] })
    return name
  }
  const stepBpm = (i) => routineBpm(records[exerciseKey(steps[i].exercise, steps[i])], perBeat, { fallback: bpm, min: T.minBpm })

  // No braço: cada casa do exercício com o número do dedo; a da vez acende (verde se o microfone ouviu)
  const now = play && current >= 0 ? along.cells[current] : null
  const frets = Math.max(7, start + 4)
  const marks = []
  for (const c of cells) {
    if (marks.some((m) => m.string === c.string && m.fret === c.fret)) continue
    const sounding = now && now.string === c.string && now.fret === c.fret
    marks.push({ string: c.string, fret: c.fret, tone: sounding ? (hitNow ? 'correct' : 'play') : 'note', text: String(c.finger) })
  }

  // ---------- Tocar ----------
  function stopAll() {
    along.stop()
    setRoutine((r) => (r && !r.done ? null : r))
  }

  // Mudar o exercício, a casa ou o andamento para o que estiver tocando
  const update = (changes) => {
    if (play && Object.keys(changes).some((k) => k !== 'leftHanded' && k !== 'ladder')) stopAll()
    setSettings((s) => ({ ...s, ...changes }))
  }

  function toggleMic() {
    stopAll()
    if (micOn) stopMic()
    else startMic()
  }

  // Ao começar, leva a tela até as casas do exercício (não só até o começo do braço)
  function showBoard() {
    showMarks(boardRef.current)
  }

  // Enquanto toca: se a nota acesa sair da tela (no celular o braço é mais alto que a tela), a tela vai atrás
  useEffect(() => {
    if (play && current >= 0) followMark(boardRef.current)
  }, [play, current])

  // stepIndex: passo da rotina; tempo: outro andamento (a escada mudou); keepScore: continua o placar
  function startPlaying(kind, { stepIndex, tempo, keepScore = false } = {}) {
    const s = stepIndex === undefined ? step : steps[stepIndex]
    const exKey = exerciseKey(s.exercise, s)
    const useBpm = tempo ?? (stepIndex === undefined ? bpm : stepBpm(stepIndex))
    const check = kind === 'along' && micOn // conferir cada nota com o microfone
    along.start(kind, {
      cells: exerciseCells(s.exercise, { start, order: s.order, pair: s.pair }),
      bpm: useBpm,
      perBeat,
      guide: kind !== 'along' || (guide && !check), // o guia não pode tocar enquanto o microfone escuta
      check,
      keepScore,
      hearing: (midi) => t('technique.hearing', { note: pretty(SHARP_NAMES[midi % 12]) }),
      onPass: (pass) => live.current.onPass({ ...pass, key: exKey, bpm: useBpm }),
    })
  }

  function toggle(kind) {
    if (play === kind) return stopAll()
    setNews(null)
    ladderRef.current = { clean: 0, misses: 0 }
    showBoard()
    startPlaying(kind)
  }

  // Fim de uma volta conferida pelo microfone: medição (radar), XP, recorde e escada de velocidade
  function onPass(pass) {
    const accuracy = pass.hits / pass.total
    if (accuracy < IGNORE_BELOW) return // menos da metade: a pessoa provavelmente não estava tocando
    const clean = accuracy >= PASS_ACCURACY
    const mastery = Math.max(0, readSkillRecord('technique').items[pass.key]?.c ?? 0)
    saveAnswer('technique', pass.key, {
      probe: probeReady('technique', pass.key),
      correct: clean,
      ms: pass.msPerNote, // vale a rapidez de cada nota numa volta limpa
      rules: { ...PROFICIENCY, ...PROFICIENCY.technique },
    })
    rewardPractice('technique', { correct: clean, mastery, xp: XP.techniquePass, ms: pass.total * pass.msPerNote })

    if (clean) {
      const attempt = { bpm: pass.bpm, perBeat }
      if (betterRecord(records[pass.key], attempt) === attempt) {
        setSettings((s) => ({ ...s, records: { ...s.records, [pass.key]: attempt } }))
        setNews({ kind: 'record', bpm: pass.bpm, n: perBeat })
      }
    }
    // Escada de velocidade: só nos exercícios, com a opção ligada
    if (section !== 'exercises' || !ladder) return
    const next = nextTempo({ bpm: pass.bpm, ...ladderRef.current }, clean, {
      step: T.bpmStep,
      cleanPasses: T.cleanPasses,
      min: T.minBpm,
      max: T.maxBpm,
    })
    ladderRef.current = { clean: next.clean, misses: next.misses }
    if (!next.change) return
    setSettings((s) => ({ ...s, bpm: next.bpm }))
    setNews({ kind: next.change, bpm: next.bpm, n: T.cleanPasses })
    startPlaying('along', { tempo: next.bpm, keepScore: true })
  }

  // ---------- Rotina do dia: cada passo dura alguns minutos e passa sozinho para o próximo ----------
  function runStep(i) {
    if (i >= steps.length) {
      along.stop()
      setRoutine({ done: true })
      return
    }
    endsAt.current = performance.now() + T.routineMinutes * 60000
    setRoutine({ index: i, left: T.routineMinutes * 60000 })
    startPlaying('along', { stepIndex: i })
  }

  function toggleRoutine() {
    if (running) return stopAll()
    setNews(null)
    showBoard()
    runStep(0)
  }

  live.current = { onPass, runStep }

  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => {
      const left = endsAt.current - performance.now()
      if (left <= 0) live.current.runStep(routine.index + 1)
      else setRoutine((r) => (r && !r.done ? { ...r, left } : r))
    }, 500)
    return () => clearInterval(timer)
  }, [running, routine?.index])

  // Trocar de parte para o que estiver tocando
  function chooseSection(id) {
    stopAll()
    setRoutine(null)
    setNews(null)
    update({ section: id })
  }

  // Teclado: Espaço toca junto (ou a rotina) e para, O ouve o exercício, ↑ ↓ mudam o andamento
  useShortcuts((e) => {
    const k = e.key.toLowerCase()
    if (k === ' ') {
      if (section === 'routine') toggleRoutine()
      else toggle('along')
    } else if (k === 'o' && section === 'exercises') toggle('listen')
    else if ((k === 'arrowup' || k === 'arrowdown') && section === 'exercises') update({ bpm: clampBpm(bpm + (k === 'arrowup' ? T.bpmStep : -T.bpmStep)) })
    else return false
    return true
  })

  const newsText = news && t(`technique.news.${news.kind}`, { bpm: news.bpm, n: news.n })

  return (
    <section className="container scl tec">
      <header className="scl__head">
        <h1 className="scl__title">{t('tools.technique.name')}</h1>
        <p className="scl__intro">{t('technique.intro')}</p>
      </header>

      <div className="chd__sections" role="group" aria-label={t('technique.sectionsLabel')}>
        {T.sections.map((id) => (
          <button key={id} type="button" className="fbt__chip" aria-pressed={section === id} onClick={() => chooseSection(id)}>
            {t(`technique.sections.${id}`)}
          </button>
        ))}
      </div>

      {section === 'exercises' ? (
        <div className="scl__controls">
          <label className="scl__field scl__field--scale">
            <span>{t('technique.exercise')}</span>
            <select value={exercise} onChange={(e) => update({ exercise: e.target.value })}>
              {EXERCISES.map((id) => (
                <option key={id} value={id}>
                  {t(`technique.exercises.${id}.name`)}
                </option>
              ))}
            </select>
          </label>
          {exercise === 'chromatic' && (
            <label className="scl__field">
              <span>{t('technique.order')}</span>
              <select value={order} onChange={(e) => update({ order: e.target.value })}>
                {FINGER_ORDERS.map((o) => (
                  <option key={o} value={o}>
                    {o.split('').join('-')}
                  </option>
                ))}
              </select>
            </label>
          )}
          {exercise === 'legato' && (
            <label className="scl__field">
              <span>{t('technique.pair')}</span>
              <select value={pair} onChange={(e) => update({ pair: e.target.value })}>
                {LEGATO_PAIRS.map((p) => (
                  <option key={p} value={p}>
                    {t('technique.pairValue', { a: p[0], b: p[1] })}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="scl__field">
            <span>{t('technique.start')}</span>
            <select value={start} onChange={(e) => update({ start: Number(e.target.value) })}>
              {START_FRETS.map((f) => (
                <option key={f} value={f}>
                  {t('technique.fretN', { n: f })}
                </option>
              ))}
            </select>
          </label>
        </div>
      ) : (
        <section className="scl__panel tec__routine" aria-labelledby="tec-routine">
          <h2 id="tec-routine" className="scl__panel-title">
            {t('technique.routine.title')}
          </h2>
          <p className="scl__hint">{t('technique.routine.hint', { min: T.routineMinutes })}</p>
          <ol className="tec__steps">
            {steps.map((s, i) => (
              <li key={i} data-state={routine?.done || (running && i < routine.index) ? 'done' : running && i === routine.index ? 'now' : undefined}>
                <span className="tec__step-name">{stepName(s)}</span>
                <span className="tec__step-meta">
                  {running && i === routine.index
                    ? t('technique.routine.left', { time: mmss(routine.left) })
                    : t('technique.routine.meta', { min: T.routineMinutes, bpm: stepBpm(i) })}
                </span>
              </li>
            ))}
          </ol>
          <div className="scl__actions">
            <button type="button" className="btn btn--primary" onClick={toggleRoutine}>
              <Icon name={running ? 'stop' : 'play'} size={20} />
              {t(running ? 'technique.routine.stop' : routine?.done ? 'technique.routine.again' : 'technique.routine.start')}
            </button>
            {running && (
              <button type="button" className="btn btn--ghost" onClick={() => runStep(routine.index + 1)}>
                {t('technique.routine.next')}
              </button>
            )}
          </div>
          {routine?.done && (
            <p className="tec__news" role="status">
              {t('technique.routine.done')}
            </p>
          )}
        </section>
      )}

      <div className="scl__board" ref={boardRef}>
        <FretboardView
          openNotes={STANDARD_GUITAR}
          frets={frets}
          vertical={vertical}
          leftHanded={leftHanded}
          stringLabels={STRING_LABELS}
          marks={marks}
          pluck={pluck}
          label={t('technique.boardLabel', { name: stepName(step) })}
        />
      </div>

      {/* Tocando: o dedo da vez e o placar ficam colados no braço (e presos na tela ao rolar) */}
      {(play || score) && (
        <div className="scl__live">
          <div className="scl__now" aria-hidden="true" data-state={count ? 'count' : now ? 'note' : 'idle'}>
            {count > 0 && (
              <span className="scl__now-big" key={`c${count}`}>
                {count}
              </span>
            )}
            {!count && now && (
              <>
                <span className="scl__now-big" key={`n${current}`} data-tone="note" data-hit={hitNow}>
                  {now.finger}
                </span>
                <span className="scl__now-where">
                  {t(now.legato ? 'technique.nowLegato' : 'technique.nowAt', { string: 6 - now.string, fret: now.fret })}
                </span>
              </>
            )}
          </div>
          {score && (
            <p className="scl__score">
              <span>{t('scales.score', { hits: score.hits, total: score.total })}</span>
              {score.last !== null && <span>{t('scales.lastPass', { pct: score.last })}</span>}
              {play === 'along' && micOn && <span className="scl__hearing" ref={along.hearingRef} aria-hidden="true" />}
            </p>
          )}
          {play && (
            <button type="button" className="btn btn--ghost scl__live-stop" onClick={stopAll}>
              <Icon name="stop" size={20} />
              {t('scales.stop')}
            </button>
          )}
        </div>
      )}

      <p className="scl__hint">{t('technique.legend')}</p>

      <div className="scl__panels">
        <section className="scl__panel" aria-labelledby="tec-about">
          <h2 id="tec-about" className="scl__panel-title">
            {stepName(step)}
          </h2>
          <p className="scl__text">{t(`technique.exercises.${step.exercise}.about`)}</p>
          <p className="scl__text">{t(`technique.exercises.${step.exercise}.how`)}</p>
          <p className="tec__record">
            {record ? t('technique.record', { bpm: record.bpm, n: record.perBeat }) : t('technique.noRecord')}
          </p>
        </section>

        <section className="scl__panel scl__train" aria-labelledby="tec-train">
          <h2 id="tec-train" className="scl__panel-title">
            {t('technique.train')}
          </h2>

          {section === 'exercises' && (
            <>
              <p className="scl__hint">{t('technique.trainHint')}</p>
              <div className="scl__row">
                <span id="tec-tempo" className="scl__label">
                  {t('scales.tempo')}
                </span>
                <div className="scl__stepper" role="group" aria-labelledby="tec-tempo">
                  <button type="button" onClick={() => update({ bpm: clampBpm(bpm - T.bpmStep) })} aria-label={t('scales.slower')}>
                    <Icon name="minus" size={20} />
                  </button>
                  <output aria-live="polite">{bpm} BPM</output>
                  <button type="button" onClick={() => update({ bpm: clampBpm(bpm + T.bpmStep) })} aria-label={t('scales.faster')}>
                    <Icon name="plus" size={20} />
                  </button>
                </div>
              </div>

              <div className="scl__actions">
                <button type="button" className="btn btn--ghost" onClick={() => toggle('listen')}>
                  <Icon name={play === 'listen' ? 'stop' : 'sound'} size={20} />
                  {play === 'listen' ? t('scales.stop') : t('technique.listen')}
                </button>
                <button type="button" className="btn btn--primary" onClick={() => toggle('along')}>
                  <Icon name={play === 'along' ? 'stop' : 'metronome'} size={20} />
                  {play === 'along' ? t('scales.stop') : t('scales.playAlong')}
                </button>
              </div>
            </>
          )}

          <p className="tec__news" aria-live="polite">
            {newsText}
          </p>
          <p className="sr-only" aria-live="polite">
            {count > 0 ? t('scales.countIn', { n: count }) : ''}
          </p>
          {loadError && (
            <p className="scl__error" role="alert">
              {t('scales.loadError')}
            </p>
          )}

          {/* Conferir com o microfone: só liga quando a pessoa pede, com a explicação antes */}
          <div className="scl__mic">
            <p className="scl__hint">{t(micOn ? 'technique.micOn' : 'technique.micText')}</p>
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

          {section === 'exercises' && (
            <label className="scl__toggle">
              <input type="checkbox" checked={ladder} onChange={(e) => update({ ladder: e.target.checked })} />
              {t('technique.ladder', { n: T.cleanPasses, step: T.bpmStep })}
            </label>
          )}

          <details className="scl__more">
            <summary>{t('technique.more')}</summary>
            <div className="scl__more-body">
              <div className="scl__row">
                <span id="tec-per" className="scl__label">
                  {t('scales.perBeat')}
                </span>
                <div className="scl__seg seg" role="group" aria-labelledby="tec-per">
                  {T.perBeat.map((n) => (
                    <button key={n} type="button" className="scl__chip scl__chip--num" aria-pressed={perBeat === n} onClick={() => update({ perBeat: n })}>
                      {n}
                    </button>
                  ))}
                </div>
              </div>
              <label className="scl__toggle">
                <input type="checkbox" checked={guide && !micOn} disabled={micOn} onChange={(e) => update({ guide: e.target.checked })} />
                {t('scales.guide')}
              </label>
              <label className="scl__toggle">
                <input type="checkbox" checked={leftHanded} onChange={(e) => update({ leftHanded: e.target.checked })} />
                {t('scales.leftHanded')}
              </label>
            </div>
          </details>
          <p className="scl__hint scl__keys">{t(section === 'routine' ? 'technique.routine.keys' : 'technique.shortcuts')}</p>
        </section>
      </div>

      <details className="scl__tips">
        <summary>{t('technique.howTo')}</summary>
        <ol>
          {TIPS.map((id) => (
            <li key={id}>{t(`technique.tips.${id}`)}</li>
          ))}
        </ol>
      </details>
    </section>
  )
}
