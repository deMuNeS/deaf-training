import { useEffect, useRef, useState } from 'react'
import { MAX_FREQ, MIN_FREQ, openMicrophone, readA4 } from '../audio/pitchInput.js'
import { frequencyToMidi } from '../music/notes.js'

const STABLE_FRAMES = 6 // a mesma nota por ~0,1 s antes de valer (o ataque da palheta engana o detector)
const MIN_CLARITY = 0.9
const NEAR_CENTS = 45 // corda um pouco desafinada ainda vale

// Liga o microfone (só quando a pessoa pede) e guarda em noteRef a nota estável que está soando agora:
// um número MIDI inteiro, ou null no silêncio. É um ref, e não um estado, porque muda a cada quadro.
// O som só é analisado aqui no aparelho (veja pitchInput.js).
export default function useMicNote() {
  const [mic, setMic] = useState('idle') // idle | starting | on | denied | error | unsupported
  const noteRef = useRef(null)
  const readerRef = useRef(null)
  const loopRef = useRef(0)
  const mountedRef = useRef(true)

  function listen(reader) {
    const a4 = readA4()
    let candidate = null
    let frames = 0
    const frame = () => {
      const { freq, clarity } = reader.read()
      const played = clarity >= MIN_CLARITY && freq >= MIN_FREQ && freq <= MAX_FREQ ? frequencyToMidi(freq, a4) : null
      const midi = played === null ? null : Math.round(played)
      if (midi === null || Math.abs(played - midi) * 100 > NEAR_CENTS) {
        candidate = null
        frames = 0
        noteRef.current = null
      } else if (midi === candidate) {
        frames++
        if (frames >= STABLE_FRAMES) noteRef.current = midi
      } else {
        candidate = midi // nota nova: espera ela firmar
        frames = 1
        noteRef.current = null
      }
      loopRef.current = requestAnimationFrame(frame)
    }
    loopRef.current = requestAnimationFrame(frame)
  }

  async function start() {
    setMic('starting')
    try {
      const reader = await openMicrophone()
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

  return { mic, start, stop, noteRef }
}
