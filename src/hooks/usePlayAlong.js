import { useEffect, useRef, useState } from 'react'
import { createScalePlayer } from '../audio/scalePlayer.js'
import { COUNT_IN } from '../config.js'
import { countInBeats, countInSeconds } from '../music/countIn.js'

const LATE_MS = 300 // o microfone leva um instante para firmar a nota: cada nota vale até um pouco depois da próxima
const HIT_MS = 30 // quanto tempo (somado) o microfone precisa ouvir a nota certa para ela valer

// Tocar uma lista de casas com as gravações do violão: ouvir (uma vez) ou tocar junto (com clique,
// contagem e repetindo até parar). Usado nas escalas (Teoria) e nos exercícios de Técnica.
// Acende a casa da vez e faz a corda vibrar no instante em que o som sai da caixa.
// Com o microfone (useMicNote), confere cada nota e avisa o fim de cada volta (onPass).
// noteRef: a nota firme (para o "ouvindo"); rawRef: o que o microfone ouve a cada quadro, sem esperar firmar.
// A conferência usa o rawRef: num andamento rápido cada nota dura pouco, e esperar ela firmar
// fazia a nota acabar antes de valer.
export default function usePlayAlong({ noteRef, rawRef }) {
  const [play, setPlay] = useState(null) // null | 'listen' (ouvir) | 'along' (tocar junto)
  const [current, setCurrent] = useState(-1) // posição da nota tocando agora
  const [count, setCount] = useState(0) // contagem antes de começar, em segundos: 3, 2, 1
  const [pluck, setPluck] = useState(null)
  const [loadError, setLoadError] = useState(false)
  const [hitNow, setHitNow] = useState(false) // o microfone já ouviu a nota da vez
  const [score, setScore] = useState(null) // { hits, total, last }: placar do treino conferido
  const playerRef = useRef(null)
  const runRef = useRef([]) // as casas que estão tocando
  const judgeRef = useRef(null) // conferência em andamento (notas esperando o microfone)
  const hearingRef = useRef(null) // "ouvindo A": escrito direto na tela, muda a cada quadro
  const mountedRef = useRef(true)
  const bpmRef = useRef(60)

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
  // A contagem antes de tocar junto dura de 3 a 5 segundos em qualquer andamento (src/music/countIn.js).
  async function start(kind, { cells, bpm, perBeat = 1, guide = true, check = false, onPass, hearing, keepScore = false }) {
    playerRef.current ??= createScalePlayer()
    runRef.current = cells
    bpmRef.current = bpm
    setLoadError(false)
    setPlay(kind)
    setCurrent(-1)
    setCount(0)
    const along = kind === 'along'
    const old = judgeRef.current
    judgeRef.current = check
      ? {
          pending: [], // notas tocadas que ainda podem ser ouvidas: { index, midi, end, heardMs, hit }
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
      countIn: along ? countInBeats(bpm, COUNT_IN) : 0,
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
    // porque o microfone às vezes erra a oitava) por HIT_MS, somando os pedaços, entre o clique dela
    // e um pouco depois do próximo. Somar (e não exigir seguido) faz o clique do metrônomo ou um
    // quadro ruim não apagarem o que já foi ouvido.
    let lastNow = performance.now()
    const judge = (j, now) => {
      const raw = rawRef.current
      const dt = Math.min(now - lastNow, 50) // quadro muito longo (aba em segundo plano) não vale tudo
      lastNow = now
      const newest = j.pending.at(-1)
      for (const p of j.pending) {
        if (p.hit || raw === null || (raw !== p.midi && Math.abs(raw - p.midi) !== 12)) continue
        p.heardMs += dt
        if (p.heardMs >= HIT_MS) {
          p.hit = true
          if (p === newest) setHitNow(true)
        }
      }
      const heard = noteRef.current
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
          setCount(countInSeconds(event.count, bpmRef.current))
        } else {
          const cell = runRef.current[event.index]
          setCount(0)
          setCurrent(event.index)
          setHitNow(false)
          setPluck({ string: cell.string, at: now, tone: 'play' })
          j?.pending.push({ index: event.index, midi: cell.midi, end: now + j.stepMs + LATE_MS, heardMs: 0, hit: false })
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
