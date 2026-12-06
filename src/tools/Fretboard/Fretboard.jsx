import { useEffect, useRef, useState } from 'react'
import { MAX_FREQ, MIN_FREQ, openMicrophone } from '../../audio/pitchInput.js'
import { playReference } from '../../audio/referenceTone.js'
import FretboardView from '../../components/FretboardView.jsx'
import Icon from '../../components/Icon.jsx'
import { FRETBOARD, STORAGE_KEYS, TUNER } from '../../config.js'
import useMediaQuery from '../../hooks/useMediaQuery.js'
import { useI18n } from '../../i18n/I18nContext.jsx'
import {
  cellsInRange,
  fretsOf,
  masteryLevel,
  midiAt,
  NATURAL_PCS,
  pcOf,
  pickCell,
  recordAnswer,
  STANDARD_GUITAR,
} from '../../music/fretboard.js'
import { FLAT_NAMES, midiToFrequency, nearestNote, SHARP_NAMES } from '../../music/notes.js'
import { writeSkillLevel } from '../../progress/skillLevels.js'
import { scrollToElement } from '../../scroll/smoothScroll.js'

// Treino de notas no braço, com dois jeitos de responder:
// - na tela: uma casa acende e a pessoa escolhe o nome da nota;
// - no violão: o site pede uma nota numa corda, a pessoa toca e o microfone confere.

const OPEN = STANDARD_GUITAR
const ALL_PCS = Array.from({ length: 12 }, (_, pc) => pc)
const AUTO_NEXT_MS = 1100 // depois de um acerto, a próxima nota vem sozinha
const STABLE_FRAMES = 6 // o microfone precisa ouvir a mesma nota por ~0,1 s antes de valer
const MIN_CLARITY = 0.9

const pretty = (name) => name.replace('#', '♯').replace(/^([A-G])b/, '$1♭')
const noteName = (pc) => pretty(SHARP_NAMES[pc])
const flatName = (pc) => (FLAT_NAMES[pc] !== SHARP_NAMES[pc] ? pretty(FLAT_NAMES[pc]) : null)
const stringNumber = (string) => OPEN.length - string // índice 0 (Mi grave) = 6ª corda
const openName = (string) => noteName(pcOf(midiAt(OPEN, string, 0)))

function readJson(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback
  } catch {
    return fallback
  }
}

function saveJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // sem problema: só não fica salvo
  }
}

function readSettings() {
  const saved = { ...FRETBOARD.defaults, ...readJson(STORAGE_KEYS.fretboard, {}) }
  return {
    mode: saved.mode === 'guitar' ? 'guitar' : 'screen',
    maxFret: FRETBOARD.ranges.includes(saved.maxFret) ? saved.maxFret : FRETBOARD.defaults.maxFret,
    naturalOnly: Boolean(saved.naturalOnly),
    leftHanded: Boolean(saved.leftHanded),
    sound: Boolean(saved.sound),
  }
}

export default function Fretboard() {
  const { t } = useI18n()
  const vertical = useMediaQuery('(max-width: 599px)') // celular em pé: braço em pé
  const [settings, setSettings] = useState(readSettings)
  const [progress, setProgress] = useState(() => readJson(STORAGE_KEYS.fretboardProgress, {}))
  const [question, setQuestion] = useState(null) // { string, fret, midi }
  const [result, setResult] = useState(null) // { correct, chosen?, playedFret?, revealed? }
  const [session, setSession] = useState({ right: 0, total: 0, streak: 0 })
  const [pluck, setPluck] = useState(null)
  const [mic, setMic] = useState('idle')
  const [heard, setHeard] = useState(null) // no violão: { kind: 'wrongNote' | 'wrongOctave', pc }

  const timerRef = useRef(0)
  const nextRef = useRef(null)
  const micRef = useRef(null)
  const loopRef = useRef(0)
  const mountedRef = useRef(true)
  const liveRef = useRef(null)
  const boardRef = useRef(null)
  const padRef = useRef(null)

  const { mode, maxFret, naturalOnly } = settings
  const cells = cellsInRange(OPEN, maxFret, naturalOnly)
  const pcs = naturalOnly ? NATURAL_PCS : ALL_PCS
  const askedPc = question ? pcOf(question.midi) : null
  // No violão, a nota pode estar em mais de uma casa da corda (ex.: corda solta e casa 12)
  const validFrets = question ? fretsOf(OPEN, question.string, askedPc, maxFret) : []

  const update = (changes) => setSettings((s) => ({ ...s, ...changes }))
  useEffect(() => saveJson(STORAGE_KEYS.fretboard, settings), [settings])

  // Próxima pergunta (as casas menos dominadas aparecem mais)
  function nextQuestion() {
    clearTimeout(timerRef.current)
    setQuestion((last) => pickCell(cells, progress, last))
    setResult(null)
    setHeard(null)
  }

  // Nova pergunta quando o trecho do braço ou o modo muda
  useEffect(() => {
    nextQuestion()
    return () => clearTimeout(timerRef.current)
  }, [maxFret, naturalOnly, mode]) // de propósito: só essas mudanças trocam a pergunta

  // Se a casa pedida ficou escondida (acima da tela ou atrás do painel do rodapé), rola até ela
  useEffect(() => {
    if (!question || mode !== 'screen') return
    const mark = boardRef.current?.querySelector('.fretboard__mark')
    const pad = padRef.current
    if (!mark || !pad) return
    const top = document.querySelector('.header')?.getBoundingClientRect().bottom ?? 0
    // Painel preso no rodapé: o limite é onde ele fica quando está preso, não onde está agora
    const style = getComputedStyle(pad)
    const bottom =
      style.position === 'sticky'
        ? window.innerHeight - parseFloat(style.bottom) - pad.offsetHeight
        : Math.min(pad.getBoundingClientRect().top, window.innerHeight)
    const r = mark.getBoundingClientRect()
    if (r.top >= top + 8 && r.bottom <= bottom - 8) return
    // Se o braço inteiro cabe no espaço livre, centraliza o braço; senão, centraliza a casa
    const target = boardRef.current.offsetHeight <= bottom - top ? boardRef.current : mark
    const height = target.getBoundingClientRect().height
    scrollToElement(target, -((top + bottom) / 2 - height / 2))
  }, [question, mode])

  // Registra a resposta: progresso da casa, nível no radar e placar da sessão
  function finish(correct, details, cell = question) {
    setResult({ correct, ...details })
    const next = recordAnswer(progress, cell, correct)
    setProgress(next)
    saveJson(STORAGE_KEYS.fretboardProgress, next)
    writeSkillLevel('fretboard', masteryLevel(next))
    setSession((s) => ({ right: s.right + (correct ? 1 : 0), total: s.total + 1, streak: correct ? s.streak + 1 : 0 }))
    if (correct) {
      setPluck({ string: cell.string, at: performance.now() })
      timerRef.current = setTimeout(nextQuestion, AUTO_NEXT_MS)
    } else {
      requestAnimationFrame(() => nextRef.current?.focus()) // o foco vai para "Próxima nota"
    }
  }

  // ---------- Na tela ----------
  function answer(pc) {
    if (!question || result) return
    finish(pc === askedPc, { chosen: pc })
    if (settings.sound) playReference(midiToFrequency(question.midi), 'guitar')
  }

  // Teclado: A a G respondem (com Shift = sustenido); Enter passa para a próxima
  const keysRef = useRef(null)
  keysRef.current = { answer, nextQuestion, result, mode }
  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.target.closest?.('input, select, textarea')) return
      const keys = keysRef.current
      if (keys.mode !== 'screen') return
      if (e.key === 'Enter' && keys.result && !keys.result.correct && !e.target.closest?.('button')) {
        keys.nextQuestion()
        return
      }
      const letter = e.key.toUpperCase()
      if (letter.length !== 1 || !'CDEFGAB'.includes(letter)) return
      const natural = SHARP_NAMES.indexOf(letter)
      keys.answer((natural + (e.shiftKey ? 1 : 0)) % 12)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // ---------- No violão (microfone) ----------
  liveRef.current = { question, result, validFrets, finish, setHeard }
  const a4 = readJson(STORAGE_KEYS.tuner, {}).a4 || TUNER.defaults.a4 // o mesmo Lá do afinador

  function runLoop() {
    let candidate = null
    let frames = 0
    let blocked = null // nota que acabou de valer: ignorada até silenciar (a corda ainda está soando)
    let lastAsked = null

    const frame = () => {
      const reader = micRef.current
      if (!reader) return
      const live = liveRef.current
      if (live.question !== lastAsked) {
        lastAsked = live.question
        candidate = null
        frames = 0
      }
      const { freq, clarity } = reader.read()
      const valid = clarity >= MIN_CLARITY && freq >= MIN_FREQ && freq <= MAX_FREQ
      if (!valid) {
        blocked = null
        candidate = null
        frames = 0
      } else if (live.question && !live.result) {
        const { midi, cents } = nearestNote(freq, a4)
        if (midi === blocked || Math.abs(cents) > 40) {
          frames = 0
        } else if (midi === candidate) {
          frames++
          if (frames === STABLE_FRAMES) {
            const { question: q } = live
            const playedFret = live.validFrets.find((fret) => midiAt(OPEN, q.string, fret) === midi)
            if (playedFret !== undefined) {
              blocked = midi
              live.setHeard(null)
              live.finish(true, { playedFret }, { string: q.string, fret: playedFret })
            } else {
              const kind = pcOf(midi) === pcOf(q.midi) ? 'wrongOctave' : 'wrongNote'
              live.setHeard({ kind, pc: pcOf(midi) })
            }
          }
        } else {
          candidate = midi
          frames = 1
        }
      }
      loopRef.current = requestAnimationFrame(frame)
    }
    loopRef.current = requestAnimationFrame(frame)
  }

  async function startMic() {
    setMic('starting')
    try {
      const reader = await openMicrophone()
      if (!mountedRef.current) return reader.close()
      micRef.current = reader
      setMic('on')
      runLoop()
    } catch (err) {
      if (mountedRef.current) setMic(err.code ?? 'error')
    }
  }

  function stopMic() {
    cancelAnimationFrame(loopRef.current)
    micRef.current?.close()
    micRef.current = null
    setMic('idle')
  }

  // Microfone desliga ao sair da página ou ao voltar para o modo "na tela"
  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      cancelAnimationFrame(loopRef.current)
      micRef.current?.close()
      micRef.current = null
    }
  }, [])
  useEffect(() => {
    if (mode === 'screen' && micRef.current) stopMic()
  }, [mode])

  // ---------- Desenho ----------
  let marks = []
  let boardLabel = ''
  if (question) {
    const n = stringNumber(question.string)
    if (mode === 'screen') {
      const tone = !result ? 'ask' : result.correct ? 'correct' : 'wrong'
      marks = [{ string: question.string, fret: question.fret, tone, text: result ? noteName(askedPc) : null }]
      boardLabel = question.fret === 0 ? t('fretboard.boardAskOpen', { n }) : t('fretboard.boardAsk', { n, fret: question.fret })
    } else {
      if (result?.correct) marks = [{ string: question.string, fret: result.playedFret, tone: 'correct', text: noteName(askedPc) }]
      if (result?.revealed)
        marks = validFrets.map((fret) => ({ string: question.string, fret, tone: 'wrong', text: noteName(askedPc) }))
      boardLabel = t('fretboard.boardString', { n })
    }
  }

  const note = question ? noteName(askedPc) : ''
  const n = question ? stringNumber(question.string) : 0
  let prompt = ''
  if (question) {
    if (result?.correct) prompt = t('fretboard.correct', { note })
    else if (result?.revealed) prompt = t('fretboard.revealed', { note, n })
    else if (result) prompt = t('fretboard.wrong', { note })
    else if (mode === 'screen') prompt = t('fretboard.askScreen')
    else prompt = t('fretboard.askGuitar', { note, n, open: openName(question.string) })
  }
  const promptTone = !result ? 'ask' : result.correct ? 'correct' : 'wrong'
  const pct = Math.round(masteryLevel(progress) * 100)

  return (
    <section className="container fbt">
      <header className="fbt__head">
        <div>
          <h1 className="fbt__title">{t('tools.fretboard.name')}</h1>
          <p className="fbt__intro">{t('fretboard.intro')}</p>
        </div>

        <div className="fbt__modes" role="group" aria-label={t('fretboard.modeLabel')}>
          {['screen', 'guitar'].map((m) => (
            <button key={m} type="button" className="fbt__chip" aria-pressed={mode === m} onClick={() => update({ mode: m })}>
              <Icon name={m === 'screen' ? 'fretboard' : 'mic'} size={18} />
              {t(m === 'screen' ? 'fretboard.modeScreen' : 'fretboard.modeGuitar')}
            </button>
          ))}
        </div>
      </header>

      <div className="fbt__board" ref={boardRef}>
        <FretboardView
          openNotes={OPEN}
          frets={maxFret}
          vertical={vertical}
          leftHanded={settings.leftHanded}
          marks={marks}
          activeString={mode === 'guitar' && question && !result ? question.string : null}
          pluck={pluck}
          label={boardLabel}
        />
      </div>

      {/* No celular este painel fica preso no rodapé, para o braço e as respostas caberem juntos */}
      <div className="fbt__pad" ref={padRef} data-sticky={mode === 'screen' || mic === 'on'}>
        <p className="fbt__prompt" data-tone={promptTone} aria-live="polite">
          {prompt}
        </p>

        {mode === 'screen' ? (
          <div
            className="fbt__answers"
            role="group"
            aria-label={t('fretboard.notes')}
            style={{ '--count': pcs.length, '--cols': pcs.length === 12 ? 6 : pcs.length }}
          >
            {pcs.map((pc) => {
              const state = result && (pc === askedPc ? 'correct' : pc === result.chosen ? 'wrong' : undefined)
              // aria-disabled em vez de disabled: o botão não perde o foco do teclado depois da resposta
              return (
                <button
                  key={pc}
                  type="button"
                  className="fbt__note"
                  data-state={state}
                  aria-label={flatName(pc) ? `${noteName(pc)} / ${flatName(pc)}` : noteName(pc)}
                  aria-disabled={Boolean(result)}
                  onClick={() => answer(pc)}
                >
                  <span className="fbt__note-name">{noteName(pc)}</span>
                  {flatName(pc) && <span className="fbt__note-alt">{flatName(pc)}</span>}
                </button>
              )
            })}
          </div>
        ) : (
          <div className="fbt__listen">
            {mic === 'on' ? (
              <>
                <p className="fbt__heard" data-kind={heard?.kind}>
                  {heard
                    ? t(`fretboard.${heard.kind}`, { note: noteName(heard.pc), n })
                    : !result && t('fretboard.listening')}
                </p>
                {!result && (
                  <button type="button" className="btn btn--ghost" onClick={() => finish(false, { revealed: true })}>
                    {t('fretboard.reveal')}
                  </button>
                )}
              </>
            ) : (
              <div className="fbt__mic">
                <p>{t('tuner.micText')}</p>
                {mic === 'denied' && <p className="fbt__error">{t('tuner.micDenied')}</p>}
                {mic === 'error' && <p className="fbt__error">{t('tuner.micError')}</p>}
                {mic === 'unsupported' && <p className="fbt__error">{t('tuner.micUnsupported')}</p>}
                {mic !== 'unsupported' && (
                  <button type="button" className="btn btn--primary" onClick={startMic} disabled={mic === 'starting'}>
                    <Icon name="mic" size={20} />
                    {mic === 'starting' ? t('tuner.micStarting') : t('tuner.micStart')}
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {result && !result.correct && (
          <button type="button" ref={nextRef} className="btn btn--primary fbt__next" onClick={nextQuestion}>
            {t('fretboard.next')}
          </button>
        )}
      </div>

      {/* Fora do painel fixo: desligar o microfone não é algo que se faz a cada nota */}
      {mode === 'guitar' && mic === 'on' && (
        <button type="button" className="btn btn--ghost fbt__mic-off" onClick={stopMic}>
          <Icon name="mic" size={20} />
          {t('tuner.micStop')}
        </button>
      )}

      <div className="fbt__footer">
        <p className="fbt__stats">
          {session.total > 0 && (
            <>
              {t('fretboard.session', session)}{' '}
              {session.streak > 1 && `${t('fretboard.streak', session)} `}
            </>
          )}
          {t('fretboard.mastery', { pct })}
        </p>

        <div className="fbt__options">
          <div className="fbt__range" role="group" aria-label={t('fretboard.rangeLabel')}>
            <span aria-hidden="true">{t('fretboard.rangeLabel')}</span>
            {FRETBOARD.ranges.map((r) => (
              <button key={r} type="button" className="fbt__chip" aria-pressed={maxFret === r} onClick={() => update({ maxFret: r })}>
                {t('fretboard.range', { n: r })}
              </button>
            ))}
          </div>
          <label className="fbt__toggle">
            <input type="checkbox" checked={naturalOnly} onChange={(e) => update({ naturalOnly: e.target.checked })} />
            {t('fretboard.naturalOnly')}
          </label>
          <label className="fbt__toggle">
            <input
              type="checkbox"
              checked={settings.leftHanded}
              onChange={(e) => update({ leftHanded: e.target.checked })}
            />
            {t('fretboard.leftHanded')}
          </label>
          {mode === 'screen' && (
            <label className="fbt__toggle">
              <input type="checkbox" checked={settings.sound} onChange={(e) => update({ sound: e.target.checked })} />
              {t('fretboard.sound')}
            </label>
          )}
        </div>
        {mode === 'screen' && <p className="fbt__hint">{t('fretboard.keyboardHint')}</p>}
      </div>
    </section>
  )
}
