import { useState } from 'react'
import { useI18n } from '../../i18n/I18nContext.jsx'
import { CIRCLE, keyName, keySignature, relativeMajor, relativeMinor, signatureNotes, spelledField } from '../../music/theory.js'
import { pretty, prettyLetters } from '../Chords/chordLabels.js'
import { useTheoryFormat } from './TheoryPractice.jsx'

// Círculo das quintas: os 12 tons maiores por fora e as relativas menores por dentro.
// Escolher um tom mostra a armadura, a relativa, os vizinhos (que soam bem juntos) e o campo harmônico,
// com um atalho para tocar o campo harmônico em Progressões.

const SIZE = 360
const C = SIZE / 2
const RINGS = { major: [104, 156], minor: [58, 104] }

// Armadura curta: 3♯, 2♭ ou 0
const compact = (count) => (count === 0 ? '0' : `${Math.abs(count)}${count > 0 ? '♯' : '♭'}`)

// Ponto no círculo: ângulo 0 = topo, sentido horário
const point = (r, angle) => [C + r * Math.sin(angle), C - r * Math.cos(angle)]

// Fatia de anel (um tom): do raio r0 ao r1, centrada no passo i do círculo
function wedge(i, [r0, r1]) {
  const half = Math.PI / 12
  const a0 = (i * Math.PI) / 6 - half
  const a1 = (i * Math.PI) / 6 + half
  const [x0, y0] = point(r1, a0)
  const [x1, y1] = point(r1, a1)
  const [x2, y2] = point(r0, a1)
  const [x3, y3] = point(r0, a0)
  return `M${x0} ${y0} A${r1} ${r1} 0 0 1 ${x1} ${y1} L${x2} ${y2} A${r0} ${r0} 0 0 0 ${x3} ${y3}Z`
}

export default function TheoryCircle({ settings, update }) {
  const { t } = useI18n()
  const { format } = useTheoryFormat()
  const [selected, setSelected] = useState({ pc: 0, mode: 'major' })
  const { pc, mode } = selected
  const majorPc = mode === 'major' ? pc : relativeMajor(pc)
  const count = keySignature(pc, mode)
  const field = spelledField(pc, mode)
  const step = CIRCLE.indexOf(majorPc)
  // Vizinhos no círculo: anti-horário (IV) e horário (V), no mesmo modo do tom escolhido
  const around = [CIRCLE[(step + 11) % 12], CIRCLE[(step + 1) % 12]]
  const neighbors = mode === 'major' ? around : around.map(relativeMinor)
  const label = (p, m) => format('key', { pc: p, mode: m })

  // Como cada fatia aparece: escolhida, relativa ou vizinha
  function roleOf(p, m) {
    if (p === pc && m === mode) return 'selected'
    if (m === 'major' && p === majorPc) return 'relative'
    if (m === 'minor' && p === relativeMinor(majorPc)) return 'relative'
    if (m === mode && neighbors.includes(p)) return 'neighbor'
    return undefined
  }

  function slice(i, p, m) {
    const [r0, r1] = RINGS[m]
    const [x, y] = point((r0 + r1) / 2, (i * Math.PI) / 6)
    const role = roleOf(p, m)
    const choose = () => setSelected({ pc: p, mode: m })
    return (
      <g
        key={`${m}-${p}`}
        className="thc__key"
        data-role={role}
        data-mode={m}
        role="button"
        tabIndex={0}
        aria-pressed={role === 'selected'}
        aria-label={label(p, m)}
        onClick={choose}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            choose()
          }
        }}
      >
        <path d={wedge(i, [r0, r1])} />
        <text x={x} y={y} dominantBaseline="central" textAnchor="middle">
          {prettyLetters(keyName(p, m)) + (m === 'minor' ? 'm' : '')}
        </text>
      </g>
    )
  }

  const playField = () =>
    update({ section: 'progressions', prog: { ...settings.prog, root: pc, mode, preset: 'custom', custom: [0, 1, 2, 3, 4, 5, 6], sevenths: false } })

  return (
    <div className="thy__section">
      <p className="scl__intro">{t('theory.circle.intro')}</p>
      <div className="thc">
        <svg className="thc__svg" viewBox={`0 0 ${SIZE} ${SIZE}`} role="group" aria-label={t('theory.circle.label')}>
          {CIRCLE.map((p, i) => slice(i, p, 'major'))}
          {CIRCLE.map((p, i) => slice(i, relativeMinor(p), 'minor'))}
          {/* Armadura de cada posição, do lado de fora */}
          {CIRCLE.map((p, i) => {
            const [x, y] = point(171, (i * Math.PI) / 6)
            return (
              <text key={p} className="thc__count" x={x} y={y} dominantBaseline="central" textAnchor="middle" aria-hidden="true">
                {compact(keySignature(p))}
              </text>
            )
          })}
          <text className="thc__center" x={C} y={C} dominantBaseline="central" textAnchor="middle" aria-hidden="true">
            {compact(count)}
          </text>
        </svg>

        <div className="thc__panel" aria-live="polite">
          <h3 className="thc__title">{label(pc, mode)}</h3>
          <dl className="thc__facts">
            <div>
              <dt>{t('theory.circle.signature')}</dt>
              <dd>
                {format('count', count)}
                {count !== 0 && <span className="thc__notes"> ({signatureNotes(count).map(pretty).join(' ')})</span>}
              </dd>
            </div>
            <div>
              <dt>{t(mode === 'major' ? 'theory.circle.relativeMinor' : 'theory.circle.relativeMajor')}</dt>
              <dd>{mode === 'major' ? label(relativeMinor(pc), 'minor') : label(majorPc, 'major')}</dd>
            </div>
            <div>
              <dt>{t('theory.circle.neighbors')}</dt>
              <dd>
                {label(neighbors[0], mode)}, {label(neighbors[1], mode)}
              </dd>
            </div>
          </dl>
          <p className="thc__field-title">{t('theory.circle.field')}</p>
          <ol className="thc__field">
            {field.map((c) => (
              <li key={c.degree}>
                <span className="thc__roman">{c.roman + (c.type === 'dim' ? '°' : '')}</span>
                <span className="thc__chord">{format('chord', { name: c.name, type: c.type })}</span>
              </li>
            ))}
          </ol>
          <button type="button" className="btn btn--ghost" onClick={playField}>
            {t('theory.circle.play')}
          </button>
          <p className="scl__hint">{t('theory.circle.hint')}</p>
        </div>
      </div>
    </div>
  )
}
