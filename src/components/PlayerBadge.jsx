import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useI18n } from '../i18n/I18nContext.jsx'
import { levelOf, readPlayer, XP_EVENT } from '../progress/player.js'

const R = 19 // raio do anel (o SVG tem 44 × 44)
const LENGTH = 2 * Math.PI * R

// Nível do jogador no cabeçalho: o número dentro de um anel que enche com o XP.
// Ganhou XP: "+8 XP" sobe do anel. Subiu de nível: o anel acende e o leitor de tela anuncia.
// Clicar abre as estatísticas.
export default function PlayerBadge() {
  const { t, language } = useI18n()
  const [xp, setXp] = useState(() => readPlayer().xp)
  const [pop, setPop] = useState(null) // { text, id, up }
  const timer = useRef(0)

  useEffect(() => {
    const onXp = (e) => {
      const { gained, xp: total, levelUp, goalBonus } = e.detail
      setXp(total)
      const level = levelOf(total).level
      // Subir de nível e bater a meta do dia são anunciados (e ficam mais tempo); o resto só aparece
      let text = t('player.gained', { xp: gained })
      if (levelUp) text = t('player.levelUp', { level })
      else if (goalBonus) text = t('player.goalMet', { xp: gained })
      const big = levelUp || Boolean(goalBonus)
      setPop({ id: performance.now(), up: big, text })
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setPop(null), big ? 2400 : 1200)
    }
    window.addEventListener(XP_EVENT, onXp)
    return () => {
      window.removeEventListener(XP_EVENT, onXp)
      clearTimeout(timer.current)
    }
  }, [t])

  const { level, into, need } = levelOf(xp)
  const format = new Intl.NumberFormat(language)
  const label = t('player.label', { level, into: format.format(into), need: format.format(need), next: level + 1 })

  return (
    <Link className="xpb" to="/stats" aria-label={`${label} ${t('stats.open')}`} title={label} data-up={pop?.up || undefined}>
      <svg className="xpb__ring" viewBox="0 0 44 44" aria-hidden="true">
        <circle className="xpb__track" cx="22" cy="22" r={R} />
        <circle
          className="xpb__fill"
          cx="22"
          cy="22"
          r={R}
          strokeDasharray={LENGTH}
          strokeDashoffset={LENGTH * (1 - into / need)}
        />
      </svg>
      <span className="xpb__level" aria-hidden="true">
        {level}
      </span>
      <span className="xpb__pop" key={pop?.id} data-show={pop ? '' : undefined} aria-hidden="true">
        {pop?.text}
      </span>
      {/* Só a subida de nível é anunciada (cada XP seria barulho demais) */}
      <span className="sr-only" aria-live="polite">
        {pop?.up ? pop.text : ''}
      </span>
    </Link>
  )
}
