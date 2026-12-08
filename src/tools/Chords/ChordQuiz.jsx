import { useEffect, useMemo, useRef, useState } from 'react'
import { playCorrect, playWrong } from '../../audio/feedbackSounds.js'
import { playNotes, stopNotes } from '../../audio/referenceTone.js'
import FretboardView from '../../components/FretboardView.jsx'
import Icon from '../../components/Icon.jsx'
import { CHORD_TOOL } from '../../config.js'
import useMediaQuery from '../../hooks/useMediaQuery.js'
import useShortcuts from '../../hooks/useShortcuts.js'
import { useI18n } from '../../i18n/I18nContext.jsx'
import { CHORD_GROUPS, chordChoices, chordPitchClasses, quizPool, spellChord, voicingMidis } from '../../music/chords.js'
import { pickItem } from '../../music/ear.js'
import { midiAt, STANDARD_GUITAR } from '../../music/fretboard.js'
import { ROOT_NAMES } from '../../music/scales.js'
import { chordDomainKey, quizKey, readChordsProgress, recordQuiz, saveChordsProgress } from '../../progress/chordsProgress.js'
import { IDLE_MS, itemMastery } from '../../progress/mastery.js'
import { nextProbe, saveAnswer } from '../../progress/proficiency.js'
import { rewardPractice } from '../../progress/rewards.js'
import { chordSymbol, chordTitle, fretsFor, pretty } from './chordLabels.js'

// "Que acorde é esse?": o braço mostra um desenho e a pessoa escolhe o nome entre 4 opções.
// Os acordes mais fracos (pelo modelo de domínio) aparecem mais. Depois de responder, as notas aparecem.

const OPEN = STANDARD_GUITAR
const STRING_LABELS = ['E', 'A', 'D', 'G', 'B', 'E']
const SHAPES = ['open', 'movable', 'all']
// Iniciante: maiores e menores abertos, com som (sem escolher nada)
const SIMPLE_QUIZ = { types: ['maj', 'min'], shapes: 'open', sound: true }
const NEXT_MS = 1100 // acertou: a próxima vem sozinha depois disso

export default function ChordQuiz({ options, setOptions, leftHanded, simple = false }) {
  const { t } = useI18n()
  const { types, shapes, sound } = simple ? SIMPLE_QUIZ : options
  const [question, setQuestion] = useState(null) // { root, type, voicing, choices, probe, at }
  const [answer, setAnswer] = useState(null) // { pick, correct }
  const [stats, setStats] = useState({ right: 0, total: 0, streak: 0 })
  const [pluck, setPluck] = useState(null)
  const vertical = useMediaQuery('(max-width: 599px)')
  const timer = useRef(0)
  const mounted = useRef(true)
  const pool = useMemo(() => quizPool(types, shapes), [types, shapes])

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      clearTimeout(timer.current)
      stopNotes()
    }
  }, [])

  // Mudou o que treinar: recomeça
  useEffect(() => {
    clearTimeout(timer.current)
    setQuestion(null)
    setAnswer(null)
  }, [types, shapes])

  async function strum(voicing) {
    const at = await playNotes([voicingMidis(voicing)], { length: 2.2, strum: CHORD_TOOL.strum })
    if (!mounted.current || at === null) return
    setPluck({ strings: voicing.frets.flatMap((f, s) => (f === null ? [] : [s])), at: performance.now(), tone: 'play', gap: CHORD_TOOL.strum * 1000 })
  }

  function next() {
    clearTimeout(timer.current)
    if (pool.length < 2) return
    const progress = readChordsProgress()
    const now = Date.now()
    const keys = pool.map((c) => `${c.root}-${c.type}`)
    const weights = Object.fromEntries(pool.map((c, i) => [keys[i], 1.5 - itemMastery(progress.items[quizKey(c.root, c.type)], now)]))
    const prev = question ? `${question.root}-${question.type}` : null
    const random = (list) => list[Math.floor(Math.random() * list.length)]
    // Às vezes a pergunta é uma medição discreta do domínio: um acorde (ou desenho com pestana)
    // que não aparece há um tempo (src/progress/proficiency.js)
    const options = pool
      .flatMap((c) => c.voicings.map((voicing) => ({ ...c, voicing, key: chordDomainKey(c.root, c.type, voicing) })))
      .filter((o) => o.key)
    const probe = nextProbe('chords', [...new Set(options.map((o) => o.key))], now)
    let pick, voicing
    if (probe) {
      pick = random(options.filter((o) => o.key === probe))
      voicing = pick.voicing
    } else {
      pick = pool[keys.indexOf(pickItem({ items: keys, weights, prev }))]
      voicing = random(pick.voicings)
    }
    const choices = chordChoices({ root: pick.root, type: pick.type }, types, CHORD_TOOL.choices)
    setQuestion({ root: pick.root, type: pick.type, voicing, choices, probe, at: performance.now() })
    setAnswer(null)
    if (sound) strum(voicing)
  }

  function choose(choice) {
    if (!question || answer) return
    const correct = choice.root === question.root && choice.type === question.type
    const ms = performance.now() - question.at
    const before = readChordsProgress()
    saveChordsProgress(recordQuiz(before, { root: question.root, type: question.type, correct, ms, now: Date.now() }))
    const key = chordDomainKey(question.root, question.type, question.voicing)
    if (key) saveAnswer('chords', key, { probe: question.probe === key, correct, ms, choices: question.choices.length })
    rewardPractice('chords', {
      correct,
      mastery: itemMastery(before.items[quizKey(question.root, question.type)], Date.now()),
      ms: Math.min(ms, IDLE_MS),
    })
    setAnswer({ pick: choice, correct })
    setStats((s) => ({ right: s.right + (correct ? 1 : 0), total: s.total + 1, streak: correct ? s.streak + 1 : 0 }))
    if (correct) {
      playCorrect()
      timer.current = setTimeout(next, NEXT_MS)
    } else playWrong()
  }

  // Teclado: 1 a 4 escolhem, Enter ou Espaço vai para a próxima
  useShortcuts((e) => {
    const n = Number(e.key)
    if (question && !answer && n >= 1 && n <= question.choices.length) choose(question.choices[n - 1])
    else if ((e.key === 'Enter' || e.key === ' ') && (!question || answer)) next()
    else return false
    return true
  })

  const toggleType = (id) => {
    const nextTypes = types.includes(id) ? types.filter((x) => x !== id) : [...types, id]
    if (nextTypes.length) setOptions({ types: nextTypes })
  }

  // ---------- No braço ----------
  const marks = []
  if (question) {
    const names = spellChord(ROOT_NAMES[question.root], question.type)
    const pcs = chordPitchClasses(question.root, question.type)
    question.voicing.frets.forEach((fret, string) => {
      if (fret === null) return
      const pc = midiAt(OPEN, string, fret) % 12
      // Antes de responder: todas iguais, sem nome (a tônica em âmbar seria dica demais)
      const tone = !answer ? 'note' : pc === question.root ? 'root' : 'note'
      marks.push({ string, fret, tone, text: answer ? pretty(names[pcs.indexOf(pc)]) : null })
    })
  }
  const symbol = (c) => chordSymbol(t, c.root, c.type)
  const isAnswer = (c) => question && c.root === question.root && c.type === question.type

  return (
    <>
      {simple && <p className="scl__hint">{t('chords.simple.quizHint')}</p>}
      {!simple && (
      <details className="scl__more chq__setup">
        <summary>
          {t('chords.practice.quizSetup')}
          <span className="scl__more-now">
            {t('chords.practice.quizNow', { n: types.length, shapes: t(`chords.practice.shapes.${shapes}`).toLowerCase() })}
          </span>
        </summary>
        <div className="scl__more-body">
          <div className="chq__types">
            {CHORD_GROUPS.map((group) => (
              <div key={group.id} className="chq__group" role="group" aria-labelledby={`chq-${group.id}`}>
                <span id={`chq-${group.id}`} className="scl__label">
                  {t(`chords.groups.${group.id}`)}
                </span>
                <div className="chq__chips">
                  {group.types.map((id) => (
                    <button
                      key={id}
                      type="button"
                      className="fbt__chip chq__chip"
                      aria-pressed={types.includes(id)}
                      onClick={() => toggleType(id)}
                      title={t(`chords.types.${id}`)}
                      aria-label={t(`chords.types.${id}`)}
                    >
                      {chordSymbol(t, 0, id)}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <p className="scl__hint">{t('chords.practice.typesHint')}</p>
          <div className="scl__row">
            <span id="chq-shapes" className="scl__label">
              {t('chords.practice.shapesLabel')}
            </span>
            <div className="scl__seg seg" role="group" aria-labelledby="chq-shapes">
              {SHAPES.map((id) => (
                <button key={id} type="button" className="scl__chip" aria-pressed={shapes === id} onClick={() => setOptions({ shapes: id })}>
                  {t(`chords.practice.shapes.${id}`)}
                </button>
              ))}
            </div>
          </div>
          <label className="scl__toggle">
            <input type="checkbox" checked={sound} onChange={(e) => setOptions({ sound: e.target.checked })} />
            {t('chords.practice.sound')}
          </label>
        </div>
      </details>
      )}

      {pool.length < 2 ? (
        <p className="scl__error">{t('chords.practice.emptyPool')}</p>
      ) : !question ? (
        <div className="chq__start">
          <button type="button" className="btn btn--primary" onClick={next}>
            <Icon name="play" size={20} />
            {t('chords.practice.start')}
          </button>
          <p className="scl__hint">{t('chords.practice.poolSize', { n: pool.length })}</p>
        </div>
      ) : (
        <>
          <div className="scl__board chd__board">
            <FretboardView
              openNotes={OPEN}
              frets={vertical ? fretsFor([question.voicing]) : CHORD_TOOL.frets}
              vertical={vertical}
              leftHanded={leftHanded}
              stringLabels={STRING_LABELS}
              marks={marks}
              barres={question.voicing.barres}
              muted={question.voicing.frets.flatMap((f, s) => (f === null ? [s] : []))}
              pluck={pluck}
              label={answer ? t('chords.boardLabel', { chord: chordTitle(t, question.root, question.type) }) : t('chords.practice.boardAsk')}
            />
          </div>

          <p className="fbt__prompt chq__prompt" aria-live="polite" data-tone={answer ? (answer.correct ? 'correct' : 'wrong') : undefined}>
            {!answer && t('chords.practice.ask')}
            {answer?.correct && t('chords.practice.right', { chord: symbol(question) })}
            {answer && !answer.correct && t('chords.practice.wrong', { chord: chordTitle(t, question.root, question.type) })}
          </p>

          <div className="chq__choices" role="group" aria-label={t('chords.practice.ask')}>
            {question.choices.map((c, i) => (
              <button
                key={`${c.root}-${c.type}`}
                type="button"
                className="chq__choice"
                onClick={() => choose(c)}
                disabled={Boolean(answer)}
                data-state={answer && isAnswer(c) ? 'right' : answer && answer.pick === c ? 'wrong' : undefined}
                aria-keyshortcuts={String(i + 1)}
              >
                <span className="chp__symbol">{symbol(c)}</span>
                <span className="chq__choice-name">{t(`chords.types.${c.type}`)}</span>
              </button>
            ))}
          </div>

          <div className="scl__actions chq__actions">
            <button type="button" className="btn btn--ghost" onClick={() => strum(question.voicing)}>
              <Icon name="sound" size={20} />
              {t('chords.strum')}
            </button>
            {answer && !answer.correct && (
              <button type="button" className="btn btn--primary" onClick={next}>
                {t('chords.practice.next')}
              </button>
            )}
          </div>

          <p className="fbt__stats chq__stats">
            {t('chords.practice.stats', { right: stats.right, total: stats.total })}
            {stats.streak >= 3 && <span> {t('chords.practice.streak', { n: stats.streak })}</span>}
          </p>
          {!simple && <p className="scl__hint scl__keys chq__keys">{t('chords.practice.quizKeys')}</p>}
        </>
      )}
    </>
  )
}
