import { useEffect, useRef, useState } from 'react'
import { bpmFromTaps, beatStrength, createMetronome } from '../../audio/metronomeEngine.js'
import Icon from '../../components/Icon.jsx'
import { METRONOME, STORAGE_KEYS } from '../../config.js'
import { useI18n } from '../../i18n/I18nContext.jsx'

// A corda (mesmo desenho do loader "afinando"): cada tempo dá um puxão nela.
const STRING_W = 400
const STRING_H = 64
const POINTS = 90
const AMPLITUDE = 22
const DECAY = 7 // quão rápido a vibração morre (a 300 BPM um tempo dura só 0,2 s)
const PLUCK = [0.5, 0.75, 1] // força do puxão: normal, meio forte, acento
const FLAT = `M0,${STRING_H / 2} L${STRING_W},${STRING_H / 2}`
const TAP_RESET_MS = 2000 // pausa maior que isso começa um tap novo

const clampBpm = (bpm) => Math.min(METRONOME.maxBpm, Math.max(METRONOME.minBpm, Math.round(bpm)))
const clampBeats = (n) => Math.min(METRONOME.maxBeats, Math.max(1, Math.round(Number(n) || METRONOME.defaults.beatsPerBar)))

// Formato da corda "sec" segundos depois do puxão (dois modos de vibração somados)
function stringPath(sec, amp) {
  let d = ''
  for (let i = 0; i <= POINTS; i++) {
    const x = i / POINTS
    const wave = Math.sin(Math.PI * x) * Math.cos(sec * 38) + 0.4 * Math.sin(2 * Math.PI * x) * Math.cos(sec * 61 + 1)
    const y = STRING_H / 2 + wave * AMPLITUDE * amp
    d += `${i ? 'L' : 'M'}${(x * STRING_W).toFixed(1)},${y.toFixed(2)} `
  }
  return d
}

// Configurações salvas no aparelho (BPM, compasso, acento, volume)
function readSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.metronome)) ?? {}
    const merged = { ...METRONOME.defaults, ...saved }
    return {
      bpm: clampBpm(Number(merged.bpm) || METRONOME.defaults.bpm),
      beatsPerBar: clampBeats(merged.beatsPerBar),
      noteValue: METRONOME.noteValues.includes(merged.noteValue) ? merged.noteValue : METRONOME.defaults.noteValue,
      accent: Boolean(merged.accent),
      volume: Math.min(1, Math.max(0, Number(merged.volume) || 0)),
    }
  } catch {
    return { ...METRONOME.defaults }
  }
}

export default function Metronome() {
  const { t } = useI18n()
  const [settings, setSettings] = useState(readSettings)
  const [playing, setPlaying] = useState(false)
  const engineRef = useRef(null)
  const playingRef = useRef(false)
  const loopRef = useRef(0)
  const tapsRef = useRef([])
  const baseRef = useRef(null)
  const glowRef = useRef(null)
  const beatsRef = useRef(null)

  const update = (changes) => setSettings((s) => ({ ...s, ...changes }))
  const setBpm = (bpm) => update({ bpm: clampBpm(bpm) })

  // O motor de áudio vive enquanto a página está aberta
  useEffect(() => {
    const engine = createMetronome()
    engineRef.current = engine
    return () => {
      cancelAnimationFrame(loopRef.current)
      engine.close()
    }
  }, [])

  // Toda mudança vai para o motor (vale na hora, mesmo tocando) e fica salva no aparelho
  useEffect(() => {
    engineRef.current.set(settings)
    try {
      localStorage.setItem(STORAGE_KEYS.metronome, JSON.stringify(settings))
    } catch {
      // sem problema: só não lembra na próxima visita
    }
  }, [settings])

  // Animação da corda e das bolinhas, fora do React (nada re-renderiza a cada quadro).
  // Ela reage aos cliques que o motor diz que já estão saindo da caixa de som.
  function animate() {
    cancelAnimationFrame(loopRef.current)
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let pluckAt = -1e6 // "muito tempo atrás": corda parada até o primeiro tempo
    let strength = 0
    let current = -1

    const frame = (now) => {
      for (const beat of engineRef.current.takeHeardBeats()) {
        pluckAt = now
        strength = beat.strength
        current = beat.beat
      }
      const sec = (now - pluckAt) / 1000
      const amp = PLUCK[strength] * Math.exp(-sec * DECAY)
      const stopped = !playingRef.current

      ;[...beatsRef.current.children].forEach((dot, i) => {
        dot.dataset.on = String(!stopped && i === current)
      })
      // Com "menos movimento" a corda não balança: só acende
      const d = reduce ? FLAT : stringPath(sec, amp)
      baseRef.current.setAttribute('d', d)
      glowRef.current.setAttribute('d', d)
      glowRef.current.style.opacity = amp.toFixed(3)
      glowRef.current.dataset.strength = strength

      if (stopped && amp < 0.01) return // parou e a corda já sossegou
      loopRef.current = requestAnimationFrame(frame)
    }
    loopRef.current = requestAnimationFrame(frame)
  }

  async function togglePlay() {
    const engine = engineRef.current
    if (playingRef.current) {
      engine.stop()
      playingRef.current = false
      setPlaying(false)
      return
    }
    playingRef.current = true
    setPlaying(true)
    await engine.start()
    animate()
  }

  function tap() {
    const now = performance.now()
    const last = tapsRef.current.at(-1)
    const taps = last && now - last < TAP_RESET_MS ? tapsRef.current : []
    tapsRef.current = [...taps, now].slice(-6) // média das últimas batidas
    const bpm = bpmFromTaps(tapsRef.current)
    if (bpm) setBpm(bpm)
  }

  // Atalhos de teclado (só quando o foco não está num botão ou controle, para não apertar duas vezes)
  const keysRef = useRef(null)
  keysRef.current = { togglePlay, tap, nudge: (n) => setBpm(settings.bpm + n) }
  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.target.closest?.('button, input, select, textarea, a')) return
      const keys = keysRef.current
      if (e.key === ' ') {
        e.preventDefault() // senão a página rola
        keys.togglePlay()
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault()
        keys.nudge((e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 5 : 1))
      } else if (e.key.toLowerCase() === 't') {
        keys.tap()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const { bpm, beatsPerBar, noteValue, accent, volume } = settings

  // BPM digitado: o texto pode ficar "pela metade" enquanto a pessoa digita; vale ao sair do campo ou no Enter
  const [bpmDraft, setBpmDraft] = useState(String(bpm))
  useEffect(() => setBpmDraft(String(bpm)), [bpm])
  const commitBpm = () => {
    const typed = parseInt(bpmDraft, 10)
    if (Number.isNaN(typed)) setBpmDraft(String(bpm))
    else if (clampBpm(typed) === bpm) setBpmDraft(String(bpm)) // fora do limite e já no limite: só mostra de novo
    else setBpm(typed)
  }
  // O número desliza um pouco na direção da mudança: vem de baixo ao acelerar, de cima ao desacelerar
  const bpmInputRef = useRef(null)
  const lastBpm = useRef(bpm)
  useEffect(() => {
    const el = bpmInputRef.current
    const dir = Math.sign(bpm - lastBpm.current)
    lastBpm.current = bpm
    if (!el || !dir || document.activeElement === el) return // digitando: nada de animação
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    el.getAnimations().forEach((a) => a.cancel()) // arrastando o controle: só a última vale
    el.animate([{ transform: `translateY(${dir * 0.14}em)`, opacity: 0.35 }, { transform: 'none', opacity: 1 }], {
      duration: 220,
      easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
    })
  }, [bpm])

  const onBpmKey = (e) => {
    if (e.key === 'Enter') e.currentTarget.blur()
    if (e.key === 'Escape') {
      setBpmDraft(String(bpm))
      requestAnimationFrame(() => e.target.blur())
    }
  }

  return (
    <section className="container metro">
      <header className="metro__head">
        <h1 className="metro__title">{t('tools.metronome.name')}</h1>
        <p className="metro__intro">{t('metronome.intro')}</p>
      </header>

      <div className="metro__stage">
        {/* Um ponto por tempo do compasso; o que está tocando acende. Os tempos fortes ficam em âmbar. */}
        <ol className="metro__beats" ref={beatsRef} aria-hidden="true">
          {Array.from({ length: beatsPerBar }, (_, i) => (
            <li key={i} className="metro__beat" data-strength={beatStrength(i, beatsPerBar, noteValue, accent)} />
          ))}
        </ol>

        <svg className="metro__string" viewBox={`0 0 ${STRING_W} ${STRING_H}`} aria-hidden="true">
          <path ref={baseRef} className="metro__string-base" d={FLAT} />
          <path ref={glowRef} className="metro__string-glow" d={FLAT} style={{ opacity: 0 }} />
        </svg>

        <p className="metro__bpm">
          {/* O número grande também é um campo: clique e digite o BPM */}
          <input
            ref={bpmInputRef}
            className="metro__bpm-value"
            type="text"
            inputMode="numeric"
            maxLength={3}
            value={bpmDraft}
            onChange={(e) => setBpmDraft(e.target.value.replace(/\D/g, ''))}
            onBlur={commitBpm}
            onKeyDown={onBpmKey}
            onFocus={(e) => e.target.select()}
            aria-label={t('metronome.bpmInput', { min: METRONOME.minBpm, max: METRONOME.maxBpm })}
          />
          <span className="metro__bpm-unit" aria-hidden="true">
            BPM
          </span>
        </p>
      </div>

      <div className="metro__transport">
        <button type="button" className="metro__step" onClick={() => setBpm(bpm - 1)} aria-label={t('metronome.slower')}>
          <Icon name="minus" size={26} />
        </button>
        <button
          type="button"
          className={`metro__play${playing ? ' is-playing' : ''}`}
          onClick={togglePlay}
          aria-label={playing ? t('metronome.stop') : t('metronome.play')}
        >
          {/* key: o ícone novo monta de novo e entra girando (ver motion.css) */}
          <Icon key={playing ? 'stop' : 'play'} name={playing ? 'stop' : 'play'} size={34} />
        </button>
        <button type="button" className="metro__step" onClick={() => setBpm(bpm + 1)} aria-label={t('metronome.faster')}>
          <Icon name="plus" size={26} />
        </button>
      </div>

      <input
        type="range"
        className="metro__slider"
        min={METRONOME.minBpm}
        max={METRONOME.maxBpm}
        value={bpm}
        onChange={(e) => setBpm(Number(e.target.value))}
        aria-label={t('metronome.tempo')}
        aria-valuetext={`${bpm} BPM`}
      />

      <div className="metro__options">
        <div className="metro__meters seg" role="group" aria-label={t('metronome.meter')}>
          {METRONOME.meters.map(([beats, value]) => (
            <button
              key={`${beats}/${value}`}
              type="button"
              className="metro__chip"
              aria-pressed={beatsPerBar === beats && noteValue === value}
              onClick={() => update({ beatsPerBar: beats, noteValue: value })}
            >
              {beats}/{value}
            </button>
          ))}
        </div>

        {/* Compasso livre: qualquer número de tempos (1 a 16) sobre 2, 4, 8 ou 16 */}
        <div className="metro__custom" role="group" aria-label={t('metronome.customMeter')}>
          <input
            type="number"
            min="1"
            max={METRONOME.maxBeats}
            value={beatsPerBar}
            onChange={(e) => e.target.value !== '' && update({ beatsPerBar: clampBeats(e.target.value) })}
            aria-label={t('metronome.beatsPerBar')}
          />
          <span aria-hidden="true">/</span>
          <select
            value={noteValue}
            onChange={(e) => update({ noteValue: Number(e.target.value) })}
            aria-label={t('metronome.noteValue')}
          >
            {METRONOME.noteValues.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
        </div>

        <button type="button" className="metro__chip metro__tap" onClick={tap} aria-label={t('metronome.tapLabel')}>
          {t('metronome.tap')}
        </button>

        <label className="metro__toggle">
          <input type="checkbox" checked={accent} onChange={(e) => update({ accent: e.target.checked })} />
          <span>{t('metronome.accent')}</span>
        </label>

        <label className="metro__volume">
          <span>{t('metronome.volume')}</span>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={volume}
            onChange={(e) => update({ volume: Number(e.target.value) })}
            aria-valuetext={`${Math.round(volume * 100)}%`}
          />
        </label>
      </div>

      <p className="metro__hint">{t('metronome.shortcuts')}</p>
    </section>
  )
}
