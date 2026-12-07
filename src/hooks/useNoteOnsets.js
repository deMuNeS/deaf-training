import { useEffect, useRef } from 'react'

const SILENCE_MS = 350 // silêncio de verdade: menos que isso é só um buraco do detector

// Chama onNote(midi) a cada nota nova que a pessoa toca, lendo o noteRef do useMicNote.
// - A nota que já soava quando começou a ouvir (active virou true) não conta.
// - A mesma nota só conta de novo depois de um silêncio de verdade: quando a nota muda ou o detector
//   salta de oitava, ele fica sem nota por um instante, e isso não pode virar uma nota repetida.
// - samePc: compara só o nome da nota (Mi grave e Mi agudo contam como a mesma).
export default function useNoteOnsets(noteRef, active, onNote, { samePc = false } = {}) {
  const onNoteRef = useRef(onNote)
  onNoteRef.current = onNote

  useEffect(() => {
    if (!active) return
    const key = (midi) => (samePc ? midi % 12 : midi)
    let last = noteRef.current === null ? null : key(noteRef.current)
    let silentSince = null
    const timer = setInterval(() => {
      const midi = noteRef.current
      const now = performance.now()
      if (midi === null) {
        silentSince ??= now
        if (now - silentSince >= SILENCE_MS) last = null
        return
      }
      silentSince = null
      if (key(midi) === last) return
      last = key(midi)
      onNoteRef.current(midi)
    }, 40)
    return () => clearInterval(timer)
  }, [active, noteRef, samePc])
}
