import { useState } from 'react'
import { Link } from 'react-router'
import { SKILLS } from '../config.js'
import { useI18n } from '../i18n/I18nContext.jsx'
import { angleOf, CX, CY, H, LABEL_GAP, pointAt, polygonOf, R, RINGS, W } from './radarGeometry.js'
import RadarParticles from './RadarParticles.jsx'

const polygonPoints = (radiusOf) =>
  polygonOf(radiusOf)
    .map((point) => point.map((v) => v.toFixed(1)).join(','))
    .join(' ')
const percent = (level) => Math.round(level * 100)

// Partículas só se a pessoa não pediu menos movimento e o navegador desenha em canvas.
// Senão fica o radar normal em SVG.
function canUseParticles() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  return Boolean(document.createElement('canvas').getContext?.('2d'))
}

export default function SkillRadar({ levels }) {
  const { t } = useI18n()
  const [particles] = useState(canUseParticles)
  const summary = SKILLS.map((s) => `${t(`tools.${s.id}.name`)} ${percent(levels[s.id])}%`).join(', ')

  return (
    // data-reveal: o radar aparece por partes quando entra na tela (grade, desenho crescendo, rótulos)
    <div className={particles ? 'radar radar--particles' : 'radar'} data-reveal="">
      {/* O canvas desenha o radar em pontinhos; o SVG continua (invisível) para o leitor de tela */}
      {particles && <RadarParticles levels={levels} />}
      <svg viewBox={`0 0 ${W} ${H}`} className="radar__chart" role="img" aria-label={`${t('home.chartLabel')}: ${summary}`}>
        <defs>
          <radialGradient id="radar-glow" gradientUnits="userSpaceOnUse" cx={CX} cy={CY} r={R}>
            {/* a cor vem do tema (stop-color aceita a variável do CSS) */}
            <stop offset="0" style={{ stopColor: 'var(--color-primary)' }} stopOpacity="0.12" />
            <stop offset="1" style={{ stopColor: 'var(--color-primary)' }} stopOpacity="0.02" />
          </radialGradient>
        </defs>

        {/* Grade: pentágonos de 25%, 50%, 75% e 100%, e um eixo para cada habilidade */}
        <g className="radar__grid">
          <polygon points={polygonPoints(() => R)} fill="url(#radar-glow)" />
          {RINGS.map((ring) => (
            <polygon
              key={ring}
              points={polygonPoints(() => ring * R)}
              className={ring === 1 ? 'radar__ring radar__ring--outer' : 'radar__ring'}
            />
          ))}
          {SKILLS.map((skill, i) => {
            const [x, y] = pointAt(i, R)
            return <line key={skill.id} x1={CX} y1={CY} x2={x} y2={y} className="radar__axis" />
          })}
        </g>

        {/* O desenho do progresso: cresce conforme cada nível sobe (e cresce do centro ao aparecer) */}
        <polygon
          points={polygonPoints((s) => levels[s.id] * R)}
          className="radar__area"
          style={{ transformOrigin: `${CX}px ${CY}px` }}
        />
        {SKILLS.map((skill, i) => {
          if (!levels[skill.id]) return null
          const [x, y] = pointAt(i, levels[skill.id] * R)
          return <circle key={skill.id} cx={x} cy={y} r="4.5" className="radar__dot" />
        })}
        <circle cx={CX} cy={CY} r="3" className="radar__center" />
      </svg>

      {/* Rótulos em HTML (texto nítido, quebra de linha e área de toque grande). Cada um leva à ferramenta. */}
      <ul className="radar__labels">
        {SKILLS.map((skill, i) => {
          const [x, y] = pointAt(i, R + LABEL_GAP)
          const cos = Math.cos(angleOf(i))
          const sin = Math.sin(angleOf(i))
          const align = cos > 0.3 ? 'start' : cos < -0.3 ? 'end' : 'center'
          return (
            <li
              key={skill.id}
              className={`radar__label radar__label--${align}`}
              style={{
                '--i': i, // ordem de entrada da animação
                left: `${(x / W) * 100}%`,
                top: `${(y / H) * 100}%`,
                // empurra o rótulo para fora do gráfico, na direção da ponta
                transform: `translate(${(-50 + 50 * cos).toFixed(1)}%, ${(-50 + 50 * sin).toFixed(1)}%)`,
              }}
            >
              {/* No celular aparece o nome curto; o leitor de tela sempre ouve o nome completo */}
              <Link
                to={skill.path}
                className="radar__link"
                aria-label={`${t(`tools.${skill.id}.name`)}, ${percent(levels[skill.id])}%`}
              >
                <span className="radar__name" aria-hidden="true">
                  <span className="radar__name-full">{t(`tools.${skill.id}.name`)}</span>
                  <span className="radar__name-short">{t(`tools.${skill.id}.short`)}</span>
                </span>
                <span className="radar__value" aria-hidden="true">
                  {percent(levels[skill.id])}%
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
