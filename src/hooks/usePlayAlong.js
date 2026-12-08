import { useEffect, useRef, useState } from 'react'
import { createScalePlayer } from '../audio/scalePlayer.js'

const LATE_MS = 300 // o microfone leva um instante para firmar a nota: cada nota vale até um pouco depois da próxima

// Tocar uma lista de casas com as gravações do violão: ouvir (uma vez) ou tocar junto (com clique,
// contagem e repetindo até parar). Usado nas escalas (Teoria) e nos exercícios de Técnica.
// Acende a casa da vez e faz a corda vibrar no instante em que o som sai da caixa.
// Com o microfone (noteRef de useMicNote), confere cada nota e avisa o fim de cada volta (onPass).
export default function usePlayAlong(noteRef) {
  const [play, setPlay] = useState(null) // null | 'listen' (ouvir) | 'along' (tocar junto)
  const [current, setCurrent] = useState(-1) // posição da nota tocando agora
  const [count, setCount] = useState(0) // contagem antes de começar: 4, 3, 2, 1
  const [pluck, setPluck] = useState(null)
  const [loadError, setLoadError] = useState(false)
  const [hitNow, setHitNow] = useState(false) // o microfone já ouviu a nota da vez
  const [score, setScore] = useState(null) // { hits, total, last }: placar do treino conferido
  const playerRef = useRef(null)
  const runRef = useRef([]) // as casas que estão tocando
  const judgeRef = useRef(null) // conferência em andamento (notas esperando o microfone)
  const hearingRef = useRef(null) // "ouvindo A": escrito direto na tela, muda a cada quadro
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      playerRef.current?.stop()
    }
  }, [])

  function stop() {
    playerRef.current?.stop()
    judgeRef.current = null
    setPlay(null)
    setCurrent(-1)
    setCount(0)
    setHitNow(false)
  }

  // kind: 'listen' ou 'along'. cells: [{ string, midi }] na ordem. check: conferir com o microfone.
  // onPass({ hits, total, msPerNote }): fim de cada volta conferida. hearing(midi): texto de "ouvindo".
  // keepScore: continua o placar (quando o andamento muda no meio do treino).
  async function start(kind, { cells, bpm, perBeat = 1, countIn = 0, guide = true, check = false, onPass, hearing, keepScore = false }) {
    playerRef.current ??= createScalePlayer()
    runRef.current = cells
    setLoadError(false)
    setPlay(kind)
    setCurrent(-1)
    setCount(0)
    const along = kind === 'along'
    const old = judgeRef.current
    judgeRef.current = check
      ? {
          pending: [], // notas tocadas que ainda podem ser ouvidas: { index, midi, end, hit }
          hits: keepScore && old ? old.hits : 0,
          total: keepScore && old ? old.total : 0,
          passHits: 0,
          passTotal: 0,
          last: keepScore && old ? old.last : null,
          stepMs: 60000 / bpm / perBeat,
          onPass,
          hearing,
        }
      : null
    if (!keepScore) setScore(check ? { hits: 0, total: 0, last: null } : null)
    const started = await playerRef.current.start({
      midis: cells.map((c) => c.midi),
      bpm,
      perBeat,
      countIn: along ? countIn : 0,
      clicks: along,
      guide,
      loop: along, // tocar junto repete até a pessoa parar
    })
    if (started === false && mountedRef.current) {
      setPlay(null)
      setLoadError(true)
    }
  }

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
        // Fim de uma volta: quem usa decide o que guardar (progresso, medição, XP)
        if (p.index === runRef.current.length - 1) {
          const pass = { hits: j.passHits, total: j.passTotal, msPerNote: j.stepMs }
          j.last = Math.round((100 * j.passHits) / j.passTotal)
          j.passHits = 0
          j.passTotal = 0
          j.onPass?.(pass)
        }
      }
      if (changed && judgeRef.current === j) setScore({ hits: j.hits, total: j.total, last: j.last })
      const text = heard === null || !j.hearing ? '' : j.hearing(heard)
      if (hearingRef.current && hearingRef.current.textContent !== text) hearingRef.current.textContent = text
    }

    const tick = () => {
      const player = playerRef.current
      const now = performance.now()
      for (const event of player.takeHeard()) {
        const j = judgeRef.current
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
      if (judgeRef.current) judge(judgeRef.current, now)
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
  }, [play]) // de propósito: o resto é lido pelos refs a cada quadro

  return { play, current, count, pluck, hitNow, score, loadError, hearingRef, cells: runRef.current, start, stop }
}
