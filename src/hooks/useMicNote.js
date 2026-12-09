import { useEffect, useRef, useState } from 'react'
import { MAX_FREQ, MIN_FREQ, openMicrophone, readA4 } from '../audio/pitchInput.js'
import { frequencyToMidi } from '../music/notes.js'

const NEAR_CENTS = 45 // corda um pouco desafinada ainda vale
// Padrão (treino de ouvido): janela grande e a nota precisa firmar por 0,1 s (o ataque da palheta engana o detector).
// Tocar junto (escalas e técnica) usa FAST_MIC: janela menor e firmar mais curto, para responder num BPM alto.
const SLOW = { windowSize: 4096, stableMs: 100, minClarity: 0.9 }
export const FAST_MIC = { windowSize: 2048, stableMs: 40, minClarity: 0.85 }

// Liga o microfone (só quando a pessoa pede) e guarda em noteRef a nota estável que está soando agora:
// um número MIDI inteiro, ou null no silêncio. É um ref, e não um estado, porque muda a cada quadro.
// rawRef: a nota lida neste quadro, sem esperar firmar (quem confere o tempo de cada nota usa esta).
// O som só é analisado aqui no aparelho (veja pitchInput.js).
export default function useMicNote(options = SLOW) {
  const { windowSize, stableMs, minClarity } = { ...SLOW, ...options }
  const [mic, setMic] = useState('idle') // idle | starting | on | denied | error | unsupported
  const noteRef = useRef(null)
  const rawRef = useRef(null)
  const readerRef = useRef(null)
  const loopRef = useRef(0)
  const mountedRef = useRef(true)

  function listen(reader) {
    const a4 = readA4()
    let candidate = null
    let since = 0 // desde quando a nota candidata está soando (ms)
    const frame = () => {
      const now = performance.now()
      const { freq, clarity } = reader.read()
      const played = clarity >= minClarity && freq >= MIN_FREQ && freq <= MAX_FREQ ? frequencyToMidi(freq, a4) : null
      const near = played !== null && Math.abs(played - Math.round(played)) * 100 <= NEAR_CENTS
      const midi = near ? Math.round(played) : null
      rawRef.current = midi
      if (midi === null) {
        candidate = null
        noteRef.current = null
      } else if (midi === candidate) {
        if (now - since >= stableMs) noteRef.current = midi
      } else {
        candidate = midi // nota nova: espera ela firmar
        since = now
        noteRef.current = null
      }
      loopRef.current = requestAnimationFrame(frame)
    }
    loopRef.current = requestAnimationFrame(frame)
  }

  async function start() {
    setMic('starting')
    try {
      const reader = await openMicrophone({ windowSize })
      if (!mountedRef.current) return reader.close()
      readerRef.current = reader
      setMic('on')
      listen(reader)
    } catch (err) {
      if (mountedRef.current) setMic(err.code ?? 'error')
    }
  }

  function stop() {
    cancelAnimationFrame(loopRef.current)
    readerRef.current?.close()
    readerRef.current = null
    noteRef.current = null
    rawRef.current = null
    setMic('idle')
  }

  // Sair da página desliga o microfone
  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      cancelAnimationFrame(loopRef.current)
      readerRef.current?.close()
      readerRef.current = null
    }
  }, [])

  return { mic, start, stop, noteRef, rawRef }
}
