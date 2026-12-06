import { useEffect, useId, useRef } from 'react'
import { DOUBLE_MARKERS, SINGLE_MARKERS } from '../music/fretboard.js'
import { noteToMidi } from '../music/notes.js'

// Braço do instrumento em SVG, gerado a partir dos dados (afinação e número de casas). Reutilizável.
// Deitado no computador (1ª corda em cima, como na tablatura); em pé no celular (corda grave à esquerda,
// como nos diagramas de acorde). Canhoto espelha o desenho.
// Trabalha com "ao longo do braço" (along) e "através das cordas" (across); pt() converte para x/y.

const ALONG = 1000 // comprimento do desenho deitado
const FRET_ALONG = 64 // em pé, o comprimento cresce com o número de casas (5 casas não viram um braço gigante)
const ACROSS = { horizontal: 230, vertical: 330 } // largura do braço
const HEAD = 70 // espaço antes da pestana, onde ficam as cordas soltas (casa 0)
const END_PAD = 14
const EDGE = 26 // da borda do braço até a primeira e a última corda
const NUMBERS = 30 // faixa dos números das casas
const POINTS = 70 // pontos de cada corda (para ela poder vibrar)
const GRAIN = Array.from({ length: 16 }, (_, i) => ({
  // veios da madeira: posições fixas (parecem aleatórias, mas não mudam a cada render)
  at: 0.06 + ((i * 0.618) % 1) * 0.88,
  drift: Math.sin(i * 2.4) * 0.03,
  opacity: 0.05 + ((i * 0.37) % 1) * 0.07,
}))

export default function FretboardView({
  openNotes,
  frets = 12,
  vertical = false,
  leftHanded = false,
  marks = [], // [{ string, fret, tone: 'ask' | 'correct' | 'wrong', text }]
  activeString = null, // corda em destaque (âmbar)
  pluck = null, // { string, at }: muda "at" para fazer a corda vibrar
  label,
}) {
  const id = useId()
  const across = vertical ? ACROSS.vertical : ACROSS.horizontal
  const count = openNotes.length
  const midis = openNotes.map(noteToMidi)
  const length = vertical ? HEAD + frets * FRET_ALONG + END_PAD : ALONG
  const boardEnd = length - END_PAD

  // Espaçamento real dos trastes: cada casa é 2^(1/12) vezes menor que a anterior
  const fretPos = (n) => HEAD + ((boardEnd - HEAD) * (1 - 2 ** (-n / 12))) / (1 - 2 ** (-frets / 12))
  // Onde o dedo fica: um pouco antes do traste. Casa 0 = antes da pestana.
  const cellPos = (n) => (n === 0 ? HEAD / 2 : fretPos(n - 1) + (fretPos(n) - fretPos(n - 1)) * 0.55)
  const gap = (across - EDGE * 2) / (count - 1)
  const acrossOf = (string) => EDGE + (vertical ? string : count - 1 - string) * gap

  // (along, across) → [x, y]
  const pt = (a, c) => {
    if (!vertical) return [leftHanded ? length - a : a, c]
    return [leftHanded ? across - c : c, a]
  }
  const rect = (a1, c1, a2, c2) => {
    const [x1, y1] = pt(a1, c1)
    const [x2, y2] = pt(a2, c2)
    return { x: Math.min(x1, x2), y: Math.min(y1, y2), width: Math.abs(x2 - x1), height: Math.abs(y2 - y1) }
  }
  const line = (a1, c1, a2, c2) => {
    const [x1, y1] = pt(a1, c1)
    const [x2, y2] = pt(a2, c2)
    return { x1, y1, x2, y2 }
  }
  // Números das casas: embaixo (deitado) ou do lado de fora (em pé)
  const numberAt = (a) => {
    if (!vertical) return [leftHanded ? length - a : a, across + NUMBERS * 0.62]
    return [leftHanded ? across + NUMBERS / 2 : -NUMBERS / 2, a]
  }
  const viewBox = vertical
    ? `${leftHanded ? 0 : -NUMBERS} 0 ${across + NUMBERS} ${length}`
    : `0 0 ${length} ${across + NUMBERS}`

  // Corda: reta, ou balançando entre a pestana e o fim do braço (amp = quanto balança)
  const stringPath = (string, amp = 0, sec = 0) => {
    const c = acrossOf(string)
    let d = `M${pt(0, c).join(',')} `
    for (let i = 0; i <= POINTS; i++) {
      const x = i / POINTS
      const wave = Math.sin(Math.PI * x) * Math.cos(sec * 42) + 0.35 * Math.sin(2 * Math.PI * x) * Math.cos(sec * 67 + 1)
      const [px, py] = pt(HEAD + (boardEnd - HEAD) * x, c + wave * amp)
      d += `L${px.toFixed(1)},${py.toFixed(2)} `
    }
    return d
  }

  // Espessura: cordas graves mais grossas; as 3 mais graves (enroladas) em bronze
  const minMidi = Math.min(...midis)
  const maxMidi = Math.max(...midis)
  const thickness = (midi) => 1.1 + (2.4 * (maxMidi - midi)) / (maxMidi - minMidi || 1)

  // Vibração ao acertar (fora do React, direto no SVG)
  const pathRefs = useRef([])
  useEffect(() => {
    if (!pluck) return
    const path = pathRefs.current[pluck.string]
    if (!path || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const start = performance.now()
    let frame = 0
    const tick = (now) => {
      const sec = (now - start) / 1000
      const amp = 7 * Math.exp(-sec * 3.2)
      path.setAttribute('d', stringPath(pluck.string, amp, sec))
      if (amp > 0.05) frame = requestAnimationFrame(tick)
      else path.setAttribute('d', stringPath(pluck.string))
    }
    frame = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frame)
      path.setAttribute('d', stringPath(pluck.string))
    }
  }, [pluck?.at]) // roda só quando chega um novo "puxão"

  const markerFrets = [...SINGLE_MARKERS, ...DOUBLE_MARKERS].filter((n) => n <= frets)
  const woodId = `${id}-wood`
  const glowId = `${id}-glow`

  return (
    <svg
      className={`fretboard${vertical ? ' fretboard--vertical' : ''}`}
      viewBox={viewBox}
      role="img"
      aria-label={label}
    >
      <defs>
        <linearGradient id={woodId} x1="0" y1="0" x2={vertical ? 1 : 0} y2={vertical ? 0 : 1}>
          <stop offset="0" className="fretboard__wood-edge" />
          <stop offset="0.5" className="fretboard__wood-mid" />
          <stop offset="1" className="fretboard__wood-edge" />
        </linearGradient>
        <filter id={glowId} x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Madeira, veios e pestana */}
      <rect {...rect(HEAD, 6, boardEnd, across - 6)} rx="6" fill={`url(#${woodId})`} className="fretboard__board" />
      {GRAIN.map((g, i) => (
        <line
          key={i}
          {...line(HEAD, g.at * across, boardEnd, (g.at + g.drift) * across)}
          className="fretboard__grain"
          style={{ opacity: g.opacity }}
        />
      ))}
      <rect {...rect(HEAD - 7, 4, HEAD, across - 4)} rx="2" className="fretboard__nut" />

      {/* Marcadores (bolinhas de referência), brilhando como as luzes da cidade */}
      {markerFrets.map((n) => {
        const a = (fretPos(n - 1) + fretPos(n)) / 2
        const dots = DOUBLE_MARKERS.includes(n) ? [0.3, 0.7] : [0.5]
        return dots.map((f) => {
          const [cx, cy] = pt(a, across * f)
          return <circle key={`${n}-${f}`} cx={cx} cy={cy} r="6" className="fretboard__inlay" filter={`url(#${glowId})`} />
        })
      })}

      {/* Trastes */}
      {Array.from({ length: frets }, (_, i) => (
        <line key={i} {...line(fretPos(i + 1), 6, fretPos(i + 1), across - 6)} className="fretboard__fret" />
      ))}

      {/* Números das casas */}
      {Array.from({ length: frets }, (_, i) => {
        const n = i + 1
        const [x, y] = numberAt(cellPos(n))
        return (
          <text
            key={n}
            x={x}
            y={y}
            className={markerFrets.includes(n) ? 'fretboard__number is-marker' : 'fretboard__number'}
            textAnchor="middle"
            dominantBaseline="middle"
          >
            {n}
          </text>
        )
      })}

      {/* Cordas */}
      {openNotes.map((note, string) => (
        <path
          key={string}
          ref={(el) => (pathRefs.current[string] = el)}
          d={stringPath(string)}
          className={[
            'fretboard__string',
            midis[string] < 55 ? 'is-wound' : '',
            activeString === string ? 'is-active' : '',
          ].join(' ')}
          style={{ strokeWidth: thickness(midis[string]) }}
        />
      ))}

      {/* Casas marcadas: pergunta, acerto, erro */}
      {marks.map((mark) => {
        const [cx, cy] = pt(cellPos(mark.fret), acrossOf(mark.string))
        return (
          <g key={`${mark.string}-${mark.fret}`} className={`fretboard__mark fretboard__mark--${mark.tone}`}>
            <circle cx={cx} cy={cy} r="15" filter={`url(#${glowId})`} />
            {mark.text && (
              <text x={cx} y={cy} textAnchor="middle" dominantBaseline="central">
                {mark.text}
              </text>
            )}
          </g>
        )
      })}
    </svg>
  )
}
