import { useEffect, useRef, useState } from 'react'
import useShortcuts from '../../hooks/useShortcuts.js'
import { MAX_FREQ, MIN_FREQ, openMicrophone } from '../../audio/pitchInput.js'
import { playReference } from '../../audio/referenceTone.js'
import Icon from '../../components/Icon.jsx'
import { STORAGE_KEYS, TUNER } from '../../config.js'
import { useI18n } from '../../i18n/I18nContext.jsx'
import { centsBetween, midiToFrequency, midiToName, nearestNote, noteToMidi } from '../../music/notes.js'
import { pretty } from '../Chords/chordLabels.js'
import { closestString, CUSTOM_TUNING, getInstrument, getTuning, INSTRUMENTS, shiftNote } from '../../music/tunings.js'

// Cada corda é uma linha; a corda tocada vibra com a forma de onda real que chega pelo microfone.
const ROW_W = 400
const ROW_H = 36
const POINTS = 80
const FLAT = `M0,${ROW_H / 2} L${ROW_W},${ROW_H / 2}`
const MIN_CLARITY = 0.9 // abaixo disso o som não parece uma nota limpa (ruído, batida, duas cordas)
const HISTORY = 5 // usa a mediana das últimas leituras: uma leitura errada sozinha não mexe na agulha
const HOLD_MS = 700 // a leitura continua na tela um pouco depois que o som some

const pitchClass = (note) => pretty(note.replace(/-?\d+$/, '')) // "Eb2" → "E♭" (ou "Mi♭")
const octaveOf = (note) => note.match(/-?\d+$/)?.[0] ?? ''
const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]
const clampA4 = (hz) => Math.min(TUNER.maxA4, Math.max(TUNER.minA4, Math.round(hz)))

function readSettings() {
  try {
    const saved = { ...TUNER.defaults, ...JSON.parse(localStorage.getItem(STORAGE_KEYS.tuner)) }
    const instrument = getInstrument(saved.instrumentId)
    const tuningOk = saved.tuningId === CUSTOM_TUNING || instrument.tunings.some((tu) => tu.id === saved.tuningId)
    return {
      instrumentId: instrument.id,
      tuningId: tuningOk ? saved.tuningId : instrument.tunings[0].id,
      a4: clampA4(Number(saved.a4) || TUNER.defaults.a4),
      custom: saved.custom && typeof saved.custom === 'object' ? saved.custom : {},
    }
  } catch {
    return { ...TUNER.defaults }
  }
}

// A forma de onda do microfone vira o desenho da corda (as pontas ficam presas, como numa corda de verdade)
function wavePath(buffer, level) {
  const n = Math.min(buffer.length, 1200)
  let peak = 0
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(buffer[i]))
  const amp = peak > 0 ? (Math.min(1, level * 12) * ROW_H * 0.42) / peak : 0
  let d = ''
  for (let i = 0; i <= POINTS; i++) {
    const x = i / POINTS
    const y = ROW_H / 2 + buffer[Math.floor(x * (n - 1))] * amp * Math.sin(Math.PI * x)
    d += `${i ? 'L' : 'M'}${(x * ROW_W).toFixed(1)},${y.toFixed(2)} `
  }
  return d
}

// A corda vibrando sozinha (depois do botão de ouvir): modo fundamental e um pouco do 2º harmônico,
// apagando com o tempo como uma corda de verdade
const RING_SECONDS = 2.4
function ringPath(t, hz) {
  const amp = ROW_H * 0.36 * Math.exp(-t / 0.7)
  const phase = 2 * Math.PI * hz * t
  let d = ''
  for (let i = 0; i <= POINTS; i++) {
    const x = i / POINTS
    const shape = Math.sin(Math.PI * x) * Math.sin(phase) + 0.3 * Math.sin(2 * Math.PI * x) * Math.sin(2 * phase + 1)
    d += `${i ? 'L' : 'M'}${(x * ROW_W).toFixed(1)},${(ROW_H / 2 + amp * shape).toFixed(2)} `
  }
  return d
}

export default function Tuner() {
  const { t } = useI18n()
  const [settings, setSettings] = useState(readSettings)
  const [mic, setMic] = useState('idle') // idle | starting | on | denied | error | unsupported
  const [locked, setLocked] = useState(null) // índice da corda escolhida; null = automático
  const [reading, setReading] = useState(null) // { index, status, heard } enquanto há som

  const micRef = useRef(null)
  const loopRef = useRef(0)
  const mountedRef = useRef(true)
  const pathRefs = useRef([])
  const needleRef = useRef(null)
  const centsRef = useRef(null)
  const liveRef = useRef(null) // o que o loop precisa saber, sem depender de re-render
  const ringRef = useRef(null) // corda vibrando depois do botão de ouvir: { path, row, frame }

  const instrument = getInstrument(settings.instrumentId)
  const isCustom = settings.tuningId === CUSTOM_TUNING
  const notes = isCustom
    ? (settings.custom[instrument.id] ?? instrument.tunings[0].notes)
    : getTuning(instrument, settings.tuningId).notes
  const midis = notes.map(noteToMidi)
  liveRef.current = { notes, a4: settings.a4, locked }
  pathRefs.current.length = notes.length

  // Baixo precisa de uma janela de som maior para achar notas tão graves
  const lowest = Math.min(...midis.map((m) => midiToFrequency(m, settings.a4)))
  const windowSize = lowest < 50 ? 8192 : 4096
  useEffect(() => micRef.current?.resize(windowSize), [windowSize])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.tuner, JSON.stringify(settings))
    } catch {
      // sem problema: só não lembra na próxima visita
    }
  }, [settings])

  // Saiu da página: desliga o microfone (a luz de "em uso" apaga)
  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      cancelAnimationFrame(loopRef.current)
      cancelAnimationFrame(ringRef.current?.frame)
      micRef.current?.close()
      micRef.current = null
    }
  }, [])

  // Loop de leitura: roda a cada quadro enquanto o microfone está ligado.
  // Agulha, cents e cordas mudam direto no DOM; o React só re-renderiza quando a corda ou o estado mudam.
  function runLoop() {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const history = []
    let lastHeard = -Infinity
    let shown = 0 // cents mostrados (suavizados)
    let shownIndex = -1
    let status = null
    let lastKey = ''

    const frame = (now) => {
      const reader = micRef.current
      if (!reader) return
      const live = liveRef.current
      const { freq, clarity, level } = reader.read()
      if (clarity >= MIN_CLARITY && freq >= MIN_FREQ && freq <= MAX_FREQ) {
        history.push(freq)
        if (history.length > HISTORY) history.shift()
        lastHeard = now
      }

      let active = -1
      if (history.length && now - lastHeard < HOLD_MS) {
        const freqNow = median(history)
        const index = live.locked ?? closestString(freqNow, live.notes, live.a4).index
        const cents = centsBetween(freqNow, midiToFrequency(noteToMidi(live.notes[index]), live.a4))
        if (index !== shownIndex) {
          shown = cents // corda nova: começa do zero, sem herdar a suavização nem o "afinada" da anterior
          shownIndex = index
          status = null
        } else {
          shown += (cents - shown) * 0.25
        }
        // Histerese: vira "afinada" com ±5 cents e só deixa de ser com ±8 (assim não fica piscando)
        const off = Math.abs(shown)
        const limit = status === 'inTune' ? TUNER.inTuneCents + 3 : TUNER.inTuneCents
        status = off <= limit ? 'inTune' : shown < 0 ? 'tighten' : 'loosen'

        needleRef.current?.style.setProperty('--c', (Math.max(-50, Math.min(50, shown)) / 50).toFixed(3))
        if (centsRef.current) centsRef.current.textContent = `${shown > 0.5 ? '+' : ''}${Math.round(shown)}`
        active = index
        const heard = nearestNote(freqNow, live.a4).midi
        const key = `${index}|${status}|${heard}`
        if (key !== lastKey) {
          lastKey = key
          setReading({ index, status, heard })
        }
      } else if (lastKey) {
        lastKey = ''
        history.length = 0
        shownIndex = -1
        status = null
        needleRef.current?.style.setProperty('--c', '0')
        setReading(null)
      }

      // A corda tocada (e a gêmea, nas cordas em uníssono do 12 cordas) vibra; as outras ficam retas
      const target = active >= 0 ? noteToMidi(live.notes[active]) : null
      pathRefs.current.forEach((path, i) => {
        if (!path) return
        const on = target !== null && (i === active || noteToMidi(live.notes[i]) === target)
        path.setAttribute('d', on && !reduce ? wavePath(reader.buffer, level) : FLAT)
      })
      loopRef.current = requestAnimationFrame(frame)
    }
    loopRef.current = requestAnimationFrame(frame)
  }

  // Ao ouvir a nota de referência, a corda desenhada vibra junto. Com o microfone ligado não precisa:
  // as linhas já mostram o som que ele capta.
  function stopRing() {
    const ring = ringRef.current
    if (!ring) return
    cancelAnimationFrame(ring.frame)
    ring.path.setAttribute('d', FLAT)
    ring.row.removeAttribute('data-ringing')
    ringRef.current = null
  }
  function ringString(i) {
    stopRing()
    const path = pathRefs.current[i]
    if (!path || micRef.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const ring = { path, row: path.closest('li'), frame: 0 }
    const hz = 4 + (midis[i] - 24) / 8 // cordas graves balançam mais devagar (só para o olho)
    const start = performance.now()
    const frame = (now) => {
      const t = (now - start) / 1000
      if (t > RING_SECONDS) return stopRing()
      path.setAttribute('d', ringPath(t, hz))
      ring.frame = requestAnimationFrame(frame)
    }
    ring.row.setAttribute('data-ringing', '')
    ring.frame = requestAnimationFrame(frame)
    ringRef.current = ring
  }

  async function startMic() {
    stopRing()
    setMic('starting')
    try {
      const reader = await openMicrophone({ windowSize })
      if (!mountedRef.current) return reader.close() // saiu da página enquanto esperava a permissão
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
    pathRefs.current.forEach((path) => path?.setAttribute('d', FLAT))
    setReading(null)
    setMic('idle')
  }

  const update = (changes) => setSettings((s) => ({ ...s, ...changes }))

  // Ouve a nota de referência de uma corda (e a corda desenhada vibra junto)
  function listenString(i) {
    playReference(midiToFrequency(midis[i], settings.a4), instrument.id)
    ringString(i)
  }

  // Teclado: 1 a 9 tocam a corda com esse número, Espaço liga e desliga o microfone, A volta ao automático
  useShortcuts((e) => {
    const n = Number(e.key)
    if (n >= 1 && n <= notes.length) listenString(notes.length - n) // a corda 1 é a mais aguda (a última da lista)
    else if (e.key === ' ') {
      if (mic === 'on') stopMic()
      else if (mic === 'idle' || mic === 'error') startMic()
      else return false
    } else if (e.key.toLowerCase() === 'a') setLocked(null)
    else return false
    return true
  })

  function changeInstrument(id) {
    setLocked(null)
    setReading(null)
    update({ instrumentId: id, tuningId: getInstrument(id).tunings[0].id })
  }

  function changeTuning(id) {
    setLocked(null)
    setReading(null)
    // Afinação livre começa igual à afinação que estava na tela
    if (id === CUSTOM_TUNING && !settings.custom[instrument.id]) {
      update({ tuningId: id, custom: { ...settings.custom, [instrument.id]: notes } })
    } else {
      update({ tuningId: id })
    }
  }

  // Usa sempre a versão mais nova das notas (dois cliques rápidos = dois semitons)
  function shiftString(index, semitones) {
    setSettings((s) => {
      const current = s.custom[s.instrumentId] ?? notes
      const next = current.map((note, i) => (i === index ? shiftNote(note, semitones) : note))
      return { ...s, custom: { ...s.custom, [s.instrumentId]: next } }
    })
  }

  const toggleLock = (index) => setLocked((current) => (current === index ? null : index))

  // Espessura de cada corda: as graves são mais grossas
  const minMidi = Math.min(...midis)
  const maxMidi = Math.max(...midis)
  const thickness = (midi) => 1.2 + (2.6 * (maxMidi - midi)) / (maxMidi - minMidi || 1)

  const target = reading ? notes[reading.index] : null
  const hint = mic !== 'on' ? t('tuner.noMic') : reading ? t(`tuner.${reading.status}`) : t('tuner.playString')
  const showHearing = reading && reading.heard !== midis[reading.index]

  return (
    <section className="container tuner">
      <header className="tuner__head">
        <h1 className="tuner__title">{t('tools.tuner.name')}</h1>
        <p className="tuner__intro">{t('tuner.intro')}</p>
      </header>

      <div className="tuner__controls">
        <label className="tuner__field">
          <span>{t('tuner.instrument')}</span>
          <select value={instrument.id} onChange={(e) => changeInstrument(e.target.value)}>
            {INSTRUMENTS.map((inst) => (
              <option key={inst.id} value={inst.id}>
                {t(`tuner.instruments.${inst.id}`)}
              </option>
            ))}
          </select>
        </label>

        <label className="tuner__field">
          <span>{t('tuner.tuning')}</span>
          <select value={settings.tuningId} onChange={(e) => changeTuning(e.target.value)}>
            {instrument.tunings.map((tuning) => (
              <option key={tuning.id} value={tuning.id}>
                {t(`tuner.tunings.${tuning.id}`)}
              </option>
            ))}
            <option value={CUSTOM_TUNING}>{t('tuner.tunings.custom')}</option>
          </select>
        </label>

        <div className="tuner__field">
          <span id="tuner-a4">{t('tuner.reference')}</span>
          <div className="tuner__stepper" role="group" aria-labelledby="tuner-a4">
            <button type="button" onClick={() => update({ a4: clampA4(settings.a4 - 1) })} aria-label={t('tuner.a4Lower')}>
              <Icon name="minus" size={18} />
            </button>
            <output aria-live="polite">{settings.a4} Hz</output>
            <button type="button" onClick={() => update({ a4: clampA4(settings.a4 + 1) })} aria-label={t('tuner.a4Higher')}>
              <Icon name="plus" size={18} />
            </button>
          </div>
        </div>
      </div>

      <div className="tuner__main">
        {/* Leitura: nota alvo, agulha de -50 a +50 cents e o que fazer com a tarraxa */}
        <div className="tuner__display" data-status={reading?.status ?? 'idle'}>
          <p className="tuner__target">
            {target ? (
              <>
                {pitchClass(target)}
                <sub>{octaveOf(target)}</sub>
              </>
            ) : (
              '—'
            )}
          </p>

          <div className="tuner__meter" aria-hidden="true">
            <span className="tuner__scale" />
            <span className="tuner__needle" ref={needleRef} />
          </div>
          <p className="tuner__cents" aria-hidden={!reading}>
            <span ref={centsRef}>0</span> cents
          </p>

          <p className="tuner__hint" aria-live="polite">
            {hint}
          </p>
          <p className="tuner__hearing">{showHearing ? t('tuner.hearing', { note: pretty(midiToName(reading.heard)) }) : ' '}</p>

          {mic === 'on' ? (
            <button type="button" className="btn btn--ghost tuner__mic-off" onClick={stopMic}>
              <Icon name="mic" size={20} />
              {t('tuner.micStop')}
            </button>
          ) : (
            <div className="tuner__mic">
              <p>{t('tuner.micText')}</p>
              {mic === 'denied' && <p className="tuner__error">{t('tuner.micDenied')}</p>}
              {mic === 'error' && <p className="tuner__error">{t('tuner.micError')}</p>}
              {mic === 'unsupported' && <p className="tuner__error">{t('tuner.micUnsupported')}</p>}
              {mic !== 'unsupported' && (
                <button type="button" className="btn btn--primary" onClick={startMic} disabled={mic === 'starting'}>
                  <Icon name="mic" size={20} />
                  {mic === 'starting' ? t('tuner.micStarting') : t('tuner.micStart')}
                </button>
              )}
            </div>
          )}
        </div>

        {/* As cordas: a 1ª fica em cima, como numa tablatura */}
        <div className="tuner__strings-wrap">
          <div className="tuner__strings-head">
            <h2 className="tuner__strings-title">{t('tuner.strings')}</h2>
            <button
              type="button"
              className="tuner__auto"
              aria-pressed={locked === null}
              onClick={() => setLocked(null)}
            >
              {t('tuner.auto')}
            </button>
          </div>
          {isCustom && <p className="tuner__custom-hint">{t('tuner.customHint')}</p>}

          <ol className={`tuner__strings${instrument.pairs ? ' tuner__strings--pairs' : ''}`}>
            {notes
              .map((note, i) => ({ note, i }))
              .reverse()
              .map(({ note, i }) => {
                const number = notes.length - i
                const active = reading !== null && midis[i] === midis[reading.index]
                return (
                  <li
                    key={i}
                    className="tuner__string"
                    data-active={active || undefined}
                    data-status={active ? reading.status : undefined}
                    style={{ '--thick': thickness(midis[i]) }}
                  >
                    {isCustom && (
                      <button
                        type="button"
                        className="tuner__shift"
                        onClick={() => shiftString(i, -1)}
                        aria-label={t('tuner.noteDown', { n: number })}
                      >
                        <Icon name="minus" size={16} />
                      </button>
                    )}
                    <button
                      type="button"
                      className="tuner__note"
                      aria-pressed={locked === i}
                      onClick={() => toggleLock(i)}
                      aria-label={t('tuner.stringLabel', { n: number, note: pretty(note) })}
                    >
                      {pitchClass(note)}
                      <sub>{octaveOf(note)}</sub>
                    </button>
                    {isCustom && (
                      <button
                        type="button"
                        className="tuner__shift"
                        onClick={() => shiftString(i, 1)}
                        aria-label={t('tuner.noteUp', { n: number })}
                      >
                        <Icon name="plus" size={16} />
                      </button>
                    )}
                    <svg className="tuner__line" viewBox={`0 0 ${ROW_W} ${ROW_H}`} preserveAspectRatio="none" aria-hidden="true">
                      <path ref={(el) => (pathRefs.current[i] = el)} d={FLAT} vectorEffect="non-scaling-stroke" />
                    </svg>
                    <button
                      type="button"
                      className="tuner__listen"
                      onClick={() => listenString(i)}
                      aria-label={t('tuner.listen', { note: pretty(note) })}
                    >
                      <Icon name="sound" size={20} />
                    </button>
                  </li>
                )
              })}
          </ol>
          <p className="tuner__keys">{t('tuner.shortcuts', { n: Math.min(9, notes.length) })}</p>
        </div>
      </div>
    </section>
  )
}
