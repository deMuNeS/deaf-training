import { Link } from 'react-router'
import { COLORS, SKILLS } from '../config.js'
import { useI18n } from '../i18n/I18nContext.jsx'

// Geometria do radar, em unidades do viewBox (o SVG escala com a largura da tela).
// Mais largo que alto porque as pontas laterais precisam de espaço para os nomes.
const W = 520
const H = 460
const CX = 260
const CY = 236 // um pouco abaixo do meio: em cima há 1 rótulo, embaixo há 2
const R = 140 // raio do nível 100%
const LABEL_GAP = 16 // distância entre a ponta e o rótulo
const RINGS = [0.25, 0.5, 0.75, 1]

// A primeira habilidade fica no topo; as outras seguem no sentido horário
const angleOf = (i) => -Math.PI / 2 + (i * 2 * Math.PI) / SKILLS.length
const pointAt = (i, r) => [CX + r * Math.cos(angleOf(i)), CY + r * Math.sin(angleOf(i))]
const polygonPoints = (radiusOf) =>
  SKILLS.map((skill, i) => pointAt(i, radiusOf(skill)).map((v) => v.toFixed(1)).join(',')).join(' ')
const percent = (level) => Math.round(level * 100)

export default function SkillRadar({ levels }) {
  const { t } = useI18n()
  const summary = SKILLS.map((s) => `${t(`tools.${s.id}.name`)} ${percent(levels[s.id])}%`).join(', ')

  return (
    // data-reveal: o radar aparece por partes quando entra na tela (grade, desenho crescendo, rótulos)
    <div className="radar" data-reveal="">
      <svg viewBox={`0 0 ${W} ${H}`} className="radar__chart" role="img" aria-label={`${t('home.chartLabel')}: ${summary}`}>
        <defs>
          <radialGradient id="radar-glow" gradientUnits="userSpaceOnUse" cx={CX} cy={CY} r={R}>
            <stop offset="0" stopColor={COLORS.primary} stopOpacity="0.12" />
            <stop offset="1" stopColor={COLORS.primary} stopOpacity="0.02" />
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
