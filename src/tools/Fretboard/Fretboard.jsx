import { useEffect, useRef, useState } from 'react'
import { playCorrect, playWrong, WRONG_SOUND_MS } from '../../audio/feedbackSounds.js'
import { MAX_FREQ, MIN_FREQ, openMicrophone, readA4 } from '../../audio/pitchInput.js'
import FretboardView from '../../components/FretboardView.jsx'
import Icon from '../../components/Icon.jsx'
import FretboardMap from './FretboardMap.jsx'
import { FRETBOARD, STORAGE_KEYS } from '../../config.js'
import { isLeftHanded, setLeftHanded as saveHand } from '../../settings/settings.js'
import useMediaQuery from '../../hooks/useMediaQuery.js'
import { useI18n } from '../../i18n/I18nContext.jsx'
import {
  cellKey,
  cellsInRange,
  fretsOf,
  midiAt,
  NATURAL_PCS,
  pcOf,
  pickCell,
  STANDARD_GUITAR,
} from '../../music/fretboard.js'
import { FLAT_NAMES, frequencyToMidi, SHARP_NAMES } from '../../music/notes.js'
import { readFretboardProgress, saveFretboardProgress } from '../../progress/fretboardProgress.js'
import { IDLE_MS, itemMastery, reviewItem } from '../../progress/mastery.js'
import { nextProbe, saveAnswer } from '../../progress/proficiency.js'
import { rewardPractice } from '../../progress/rewards.js'
import { scrollToElement } from '../../scroll/smoothScroll.js'

// Treino de notas no braço, com dois jeitos de responder:
// - na tela: uma casa acende no braço e a pessoa escolhe o nome da nota;
// - no violão: o site pede uma nota numa corda, a pessoa toca e o microfone confere.
// Cada resposta alimenta o modelo de domínio (src/progress/mastery.js): memória + rapidez.

const OPEN = STANDARD_GUITAR
const ALL_PCS = Array.from({ length: 12 }, (_, pc) => pc)
const AUTO_NEXT_MS = 1000 // depois de um acerto, a próxima nota vem sozinha
const STABLE_FRAMES = 6 // o microfone precisa ouvir a mesma nota por ~0,1 s antes de valer
const MIN_CLARITY = 0.9
const NEAR_CENTS = 45 // até aqui conta como a nota certa (corda um pouco desafinada também vale)
const METER_RANGE = 600 // cents: a barra vai de 6 semitons abaixo a 6 acima da nota pedida
const HOLD_MS = 500 // depois do silêncio, a barra segura a última leitura por um instante

const pretty = (name) => name.replace('#', '♯').replace(/^([A-G])b/, '$1♭')
const noteName = (pc) => pretty(SHARP_NAMES[pc])
const flatName = (pc) => (FLAT_NAMES[pc] !== SHARP_NAMES[pc] ? pretty(FLAT_NAMES[pc]) : null)
const stringNumber = (string) => OPEN.length - string // índice 0 (Mi grave) = 6ª corda
const openName = (string) => noteName(pcOf(midiAt(OPEN, string, 0)))

function readSettings() {
  let saved = {}
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.fretboard)) ?? {}
  } catch {
    saved = {}
  }
  const s = { ...FRETBOARD.defaults, ...saved }
  return {
    mode: s.mode === 'guitar' ? 'guitar' : 'screen',
    maxFret: FRETBOARD.ranges.includes(s.maxFret) ? s.maxFret : FRETBOARD.defaults.maxFret,
    naturalOnly: Boolean(s.naturalOnly),
    leftHanded: isLeftHanded(), // vem de Configurações (Mão que toca)
  }
}

// Duas partes: o mapa das notas (FretboardMap.jsx) e o treino "que nota é essa?".
// preset: o treino montado (src/pages/Workout.jsx) abre direto no treino, sem as abas
export default function Fretboard({ preset }) {
  const { t } = useI18n()
  const vertical = useMediaQuery('(max-width: 599px)')
  const [section, setSection] = useState(() => preset?.section ?? readSection())
  const [leftHanded, setLeftHanded] = useState(() => readSettings().leftHanded)

  const pick = (id) => {
    setSection(id)
    saveLocal(STORAGE_KEYS.fretboardMap, { ...readLocal(STORAGE_KEYS.fretboardMap), section: id })
  }
  // Canhoto vale para as duas partes (fica nas configurações do treino)
  const changeHand = (value) => {
    setLeftHanded(value)
    saveHand(value)
  }

  const tabs = !preset && (
    <div className="chd__sections" role="group" aria-label={t('fretboard.sectionsLabel')}>
      {FRETBOARD.sections.map((id) => (
        <button key={id} type="button" className="fbt__chip" aria-pressed={section === id} onClick={() => pick(id)}>
          {t(`fretboard.sections.${id}`)}
        </button>
      ))}
    </div>
  )

  return section === 'map' ? (
    <FretboardMap tabs={tabs} vertical={vertical} leftHanded={leftHanded} setLeftHanded={changeHand} />
  ) : (
    <FretboardPractice tabs={tabs} />
  )
}

function readLocal(key) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? {}
  } catch {
    return {}
  }
}
function saveLocal(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // sem problema: só não fica salvo
  }
}
function readSection() {
  const saved = readLocal(STORAGE_KEYS.fretboardMap).section
  return FRETBOARD.sections.includes(saved) ? saved : FRETBOARD.mapDefaults.section
}

function FretboardPractice({ tabs }) {
  const { t, language } = useI18n()
  const vertical = useMediaQuery('(max-width: 599px)') // celular em pé: braço em pé
  const [settings, setSettings] = useState(readSettings)
  const [progress, setProgress] = useState(readFretboardProgress)
  const [question, setQuestion] = useState(null) // { string, fret, midi }
  const [result, setResult] = useState(null) // { correct, chosen?, playedFret?, revealed? }
  const [session, setSession] = useState({ right: 0, total: 0, timeSum: 0, timed: 0 })
  const [pluck, setPluck] = useState(null)
  const [mic, setMic] = useState('idle')
  const [misses, setMisses] = useState(0) // no violão: notas erradas tocadas nesta pergunta
  const [octaveHint, setOctaveHint] = useState(false)

  const timerRef = useRef(0)
  const nextRef = useRef(null)
  const micRef = useRef(null)
  const loopRef = useRef(0)
  const mountedRef = useRef(true)
  const liveRef = useRef(null)
  const boardRef = useRef(null)
  const padRef = useRef(null)
  const meterRef = useRef(null)
  const chipRef = useRef(null)
  const askedAtRef = useRef(0)
  const mutedUntilRef = useRef(0)
  const probeRef = useRef(null) // casa sendo medida em segredo nesta pergunta (ou null)

  const { mode, maxFret, naturalOnly } = settings
  const cells = cellsInRange(OPEN, maxFret, naturalOnly)
  const pcs = naturalOnly ? NATURAL_PCS : ALL_PCS
  const askedPc = question ? pcOf(question.midi) : null
  // A nota pode estar em mais de uma casa da corda (ex.: corda solta e casa 12)
  const validFrets = question ? fretsOf(OPEN, question.string, askedPc, maxFret) : []

  const update = (changes) => setSettings((s) => ({ ...s, ...changes }))
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.fretboard, JSON.stringify(settings))
    } catch {
      // sem problema: só não fica salvo
    }
    saveHand(settings.leftHanded)
  }, [settings])

  // Próxima pergunta: às vezes é uma medição discreta do domínio (uma casa que não aparece
  // há um tempo, src/progress/proficiency.js); se não, as casas menos dominadas aparecem mais
  function nextQuestion() {
    clearTimeout(timerRef.current)
    const now = Date.now()
    const probe = nextProbe('fretboard', cells.map(cellKey), now)
    probeRef.current = probe
    setQuestion((last) =>
      cells.find((c) => cellKey(c) === probe) ?? pickCell(cells, (c) => 1.05 - itemMastery(progress.items[cellKey(c)], now), last),
    )
    setResult(null)
    setMisses(0)
    setOctaveHint(false)
  }

  // Nova pergunta quando o trecho do braço ou o modo muda
  useEffect(() => {
    nextQuestion()
    return () => clearTimeout(timerRef.current)
  }, [maxFret, naturalOnly, mode]) // de propósito: só essas mudanças trocam a pergunta

  // O tempo de resposta conta a partir do momento em que a pergunta aparece (ou o microfone liga)
  useEffect(() => {
    askedAtRef.current = performance.now()
  }, [question, mic])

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

  // Registra a resposta no modelo de domínio e no placar da sessão.
  // firstTry: no violão, quem tocou uma nota errada antes de acertar conta como erro para a memória.
  function finish(correct, details, cell = question, firstTry = correct) {
    const ms = performance.now() - askedAtRef.current
    const now = Date.now()
    const key = cellKey(cell)
    const next = {
      items: { ...progress.items, [key]: reviewItem(progress.items[key], { correct: firstTry, ms, mode, now }) },
      reps: progress.reps + 1,
      practiceMs: progress.practiceMs + Math.min(ms, IDLE_MS),
    }
    setProgress(next)
    saveFretboardProgress(next)
    // Domínio: a resposta vale para a casa perguntada (no violão, a mesma nota em outra casa também vale)
    const asked = cellKey(question)
    saveAnswer('fretboard', asked, {
      probe: probeRef.current === asked,
      correct: firstTry,
      ms,
      skipped: Boolean(details.revealed),
      choices: mode === 'screen' ? pcs.length : null, // no violão não dá para chutar
    })
    probeRef.current = null
    rewardPractice('fretboard', { correct: firstTry, mastery: itemMastery(progress.items[key], now), ms: Math.min(ms, IDLE_MS) })
    const timed = firstTry && ms <= IDLE_MS
    setSession((s) => ({
      right: s.right + (firstTry ? 1 : 0),
      total: s.total + 1,
      timeSum: s.timeSum + (timed ? ms : 0),
      timed: s.timed + (timed ? 1 : 0),
    }))
    setResult({ correct, ...details })
    if (correct) playCorrect()
    else playWrong()
    if (correct) {
      setPluck({ string: cell.string, at: performance.now() })
      timerRef.current = setTimeout(() => liveRef.current.nextQuestion(), AUTO_NEXT_MS)
    } else {
      requestAnimationFrame(() => nextRef.current?.focus()) // o foco vai para "Próxima nota"
    }
  }

  // ---------- Na tela ----------
  function answer(pc) {
    if (!question || result) return
    finish(pc === askedPc, { chosen: pc })
  }

  // Teclado: A a G respondem (com Shift = sustenido); Enter passa para a próxima
  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.target.closest?.('input, select, textarea')) return
      const live = liveRef.current
      if (e.key === 'Enter' && live.result && !live.result.correct && !e.target.closest?.('button')) {
        live.nextQuestion()
        return
      }
      if (live.mode !== 'screen') return
      const letter = e.key.toUpperCase()
      if (letter.length !== 1 || !'CDEFGAB'.includes(letter)) return
      const natural = SHARP_NAMES.indexOf(letter)
      live.answer((natural + (e.shiftKey ? 1 : 0)) % 12)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // ---------- No violão (microfone) ----------
  // Nota errada tocada: som de erro só na primeira vez de cada pergunta (para não virar um alarme)
  function miss() {
    if (misses === 0) {
      playWrong()
      mutedUntilRef.current = performance.now() + WRONG_SOUND_MS + 100 // o microfone não escuta o próprio som
    }
    setMisses((m) => m + 1)
  }

  // As funções e valores mais recentes, para o laço do microfone e o teclado (que vivem fora do render)
  liveRef.current = { question, result, validFrets, misses, mode, finish, miss, answer, nextQuestion, setOctaveHint }

  // Barra de proximidade: atualizada direto no DOM a cada quadro (sem re-render do React)
  function paintMeter(reading) {
    const meter = meterRef.current
    if (!meter) return
    if (!reading) {
      meter.dataset.state = 'idle'
      return
    }
    const pos = Math.max(-1, Math.min(1, reading.cents / METER_RANGE))
    meter.dataset.state = reading.near ? 'near' : 'far'
    meter.style.setProperty('--pos', pos.toFixed(3))
    meter.style.setProperty('--fill-left', `${50 + Math.min(0, pos) * 50}%`)
    meter.style.setProperty('--fill-width', `${Math.abs(pos) * 50}%`)
    chipRef.current.textContent = reading.name
  }

  function runLoop() {
    const a4 = readA4()
    let candidate = null
    let frames = 0
    let blocked = null // nota que acabou de valer: ignorada até silenciar (a corda ainda está soando)
    let lastAsked = null
    let shown = null // cents mostrados na barra, suavizados
    let heardAt = 0

    const frame = () => {
      const reader = micRef.current
      if (!reader) return
      const live = liveRef.current
      const now = performance.now()
      if (live.question !== lastAsked) {
        lastAsked = live.question
        candidate = null
        frames = 0
        shown = null
        paintMeter(null)
      }
      const { freq, clarity } = reader.read()
      const valid = clarity >= MIN_CLARITY && freq >= MIN_FREQ && freq <= MAX_FREQ
      if (!valid) {
        blocked = null
        candidate = null
        frames = 0
        if (shown !== null && now - heardAt > HOLD_MS && !live.result) {
          shown = null
          paintMeter(null)
        }
      } else if (live.question && !live.result && now >= mutedUntilRef.current) {
        heardAt = now
        const played = frequencyToMidi(freq, a4) // com fração: 61,3 = um pouco acima de C#4
        // Distância até a nota pedida mais próxima nesta corda
        const targets = live.validFrets.map((fret) => midiAt(OPEN, live.question.string, fret))
        const diff = 100 * targets.reduce((best, m) => (Math.abs(played - m) < Math.abs(best) ? played - m : best), Infinity)
        shown = shown === null ? diff : shown + (diff - shown) * 0.35
        const midi = Math.round(played)
        paintMeter({ cents: shown, near: Math.abs(diff) <= NEAR_CENTS, name: noteName(pcOf(midi)) })

        // Vale quando a mesma nota fica estável por alguns quadros
        if (midi === blocked || Math.abs(played - midi) * 100 > NEAR_CENTS) {
          frames = 0
        } else if (midi === candidate) {
          frames++
          if (frames === STABLE_FRAMES) {
            blocked = midi
            const q = live.question
            const playedFret = live.validFrets.find((fret) => midiAt(OPEN, q.string, fret) === midi)
            if (playedFret !== undefined) {
              live.finish(true, { playedFret }, { string: q.string, fret: playedFret }, live.misses === 0)
            } else if (pcOf(midi) === pcOf(q.midi)) {
              live.setOctaveHint(true) // nota certa, oitava errada: não conta como erro (pode ser leitura do microfone)
            } else {
              live.miss()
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

  // ---------- Textos ----------
  const note = question ? noteName(askedPc) : ''
  const n = question ? stringNumber(question.string) : 0
  const tone = !result ? 'ask' : result.correct ? 'correct' : 'wrong'
  const where = validFrets
    .map((fret) => (fret === 0 ? t('fretboard.openString') : t('fretboard.fretN', { n: fret })))
    .join(t('fretboard.or'))

  // O que o leitor de tela anuncia (na tela, o retorno é visual: cores, onda e som)
  let spoken = ''
  if (question && result) {
    if (result.correct) spoken = t('fretboard.srCorrect', { note })
    else if (result.revealed) spoken = t('fretboard.whereIs', { where })
    else spoken = t('fretboard.srWrong', { note })
  } else if (question && mode === 'guitar') spoken = t('fretboard.askGuitar', { note, n, open: openName(question.string) })

  let marks = []
  let boardLabel = ''
  if (question && mode === 'screen') {
    marks = [{ string: question.string, fret: question.fret, tone, text: result ? note : '?' }]
    boardLabel = question.fret === 0 ? t('fretboard.boardAskOpen', { n }) : t('fretboard.boardAsk', { n, fret: question.fret })
  }
  // Nome das cordas soltas; o da corda perguntada some se a pergunta for a própria corda solta
  const stringLabels = OPEN.map((_, s) =>
    question && !result && question.fret === 0 && question.string === s ? null : openName(s),
  )

  const seconds = (ms) => new Intl.NumberFormat(language, { maximumFractionDigits: 1 }).format(ms / 1000)
  const practicedMin = Math.floor(progress.practiceMs / 60000)

  const nextButton = result && !result.correct && (
    <button type="button" ref={nextRef} className="btn btn--primary fbt__next" onClick={nextQuestion}>
      {t('fretboard.next')}
    </button>
  )

  return (
    <section className="container fbt">
      <header className="fbt__head">
        <div>
          <h1 className="fbt__title">{t('tools.fretboard.name')}</h1>
          <p className="fbt__intro">{t('fretboard.intro')}</p>
        </div>

        <div className="fbt__modes seg" role="group" aria-label={t('fretboard.modeLabel')}>
          {['screen', 'guitar'].map((m) => (
            <button key={m} type="button" className="fbt__chip" aria-pressed={mode === m} onClick={() => update({ mode: m })}>
              <Icon name={m === 'screen' ? 'fretboard' : 'mic'} size={18} />
              {t(m === 'screen' ? 'fretboard.modeScreen' : 'fretboard.modeGuitar')}
            </button>
          ))}
        </div>
      </header>
      {tabs}


      {mode === 'screen' ? (
        <>
          <div className="fbt__board" ref={boardRef} data-flash={result ? tone : undefined}>
            <FretboardView
              openNotes={OPEN}
              frets={maxFret}
              vertical={vertical}
              leftHanded={settings.leftHanded}
              stringLabels={stringLabels}
              marks={marks}
              pluck={pluck}
              label={boardLabel}
            />
          </div>

          {/* No celular este painel fica preso no rodapé, para o braço e as respostas caberem juntos */}
          <div className="fbt__pad" ref={padRef} data-sticky="true">
            <p className="fbt__prompt">{t('fretboard.askScreen')}</p>
            <div
              className="fbt__answers"
              role="group"
              aria-label={t('fretboard.notes')}
              style={{ '--count': pcs.length, '--cols': pcs.length === 12 ? 6 : pcs.length }}
            >
              {pcs.map((pc) => {
                let state
                if (result && pc === result.chosen) state = result.correct ? 'correct' : 'wrong'
                else if (result && !result.correct && pc === askedPc) state = 'answer' // mostra qual era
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
            {nextButton}
          </div>
        </>
      ) : (
        <div className="fbt__guitar">
          {/* Sem desenho: só a nota pedida e a corda, grandes */}
          {question && (
            <div className="fbt__target" data-tone={tone} aria-hidden="true">
              <span className="fbt__target-label">{t('fretboard.playLabel')}</span>
              <span className="fbt__target-note" key={`${cellKey(question)}-${misses}`} data-missed={misses > 0 || undefined}>
                {note}
              </span>
              <span className="fbt__target-string">{t('fretboard.onString', { n, open: openName(question.string) })}</span>
            </div>
          )}

          {mic === 'on' ? (
            <>
              {/* Barra de proximidade: o centro é a nota pedida; laranja = longe, verde = é essa */}
              <div className="fbt__meter" ref={meterRef} aria-hidden="true">
                <div className="fbt__meter-track">
                  <span className="fbt__meter-fill" />
                  <span className="fbt__meter-center" />
                  <span className="fbt__meter-chip" ref={chipRef} />
                </div>
                <div className="fbt__meter-scale">
                  <span>{t('fretboard.lower')}</span>
                  <span className="fbt__meter-idle">{t('fretboard.listening')}</span>
                  <span>{t('fretboard.higher')}</span>
                </div>
              </div>

              {octaveHint && !result && <p className="fbt__line">{t('fretboard.wrongOctave', { n })}</p>}
              {result?.revealed && <p className="fbt__line fbt__line--where">{t('fretboard.whereIs', { where })}</p>}

              <div className="fbt__actions">
                {!result && (
                  <button type="button" className="btn btn--ghost" onClick={() => finish(false, { revealed: true })}>
                    {t('fretboard.reveal')}
                  </button>
                )}
                {nextButton}
              </div>
              <button type="button" className="btn btn--ghost fbt__mic-off" onClick={stopMic}>
                <Icon name="mic" size={20} />
                {t('tuner.micStop')}
              </button>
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

      <p className="sr-only" aria-live="polite">
        {spoken}
      </p>

      <div className="fbt__footer">
        {session.total > 0 && (
          <p className="fbt__stats">
            {t('fretboard.session', session)}
            {session.timed > 0 && ` ${t('fretboard.avgTime', { s: seconds(session.timeSum / session.timed) })}`}
            {practicedMin > 0 && ` ${t('fretboard.practiced', { min: practicedMin })}`}
          </p>
        )}

        <div className="fbt__options">
          <div className="fbt__range seg" role="group" aria-label={t('fretboard.rangeLabel')}>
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
          {mode === 'screen' && (
            <label className="fbt__toggle">
              <input
                type="checkbox"
                checked={settings.leftHanded}
                onChange={(e) => update({ leftHanded: e.target.checked })}
              />
              {t('fretboard.leftHanded')}
            </label>
          )}
        </div>
        {mode === 'screen' && <p className="fbt__hint">{t('fretboard.keyboardHint')}</p>}
      </div>
    </section>
  )
}
