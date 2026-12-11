import { useEffect, useRef, useState } from 'react'
import { STORAGE_KEYS } from '../config.js'
import { useI18n } from '../i18n/I18nContext.jsx'
import { readPlayer, XP_EVENT } from '../progress/player.js'
import { streakSummary, streakTier } from '../progress/streak.js'
import Icon from './Icon.jsx'

const SHOW_MS = 3600 // tempo na tela (numa marca nova, um pouco mais)
const MARK_MS = 5200
const LEAVE_MS = 400 // animação de saída

function readSeen() {
  try {
    return Number(localStorage.getItem(STORAGE_KEYS.streakSeen)) || 0
  } catch {
    return 0
  }
}
function writeSeen(n) {
  try {
    localStorage.setItem(STORAGE_KEYS.streakSeen, String(n))
  } catch {
    // sem armazenamento: o aviso pode repetir, sem problema
  }
}

// Aviso da ofensiva: depois que o site carrega, se a ofensiva subiu desde a última vez, a chama
// acende e o número troca do valor antigo para o novo. Cada marca (semana, mês, 3 e 6 meses, ano)
// tem uma cor de chama e um texto próprio.
export default function StreakPop() {
  const { t, language } = useI18n()
  const [pop, setPop] = useState(null) // { from, to, tier, mark, id, leaving }
  const timers = useRef([])

  useEffect(() => {
    const clear = () => timers.current.forEach(clearTimeout)
    const check = () => {
      const { streak } = streakSummary(readPlayer(), Date.now())
      const seen = readSeen()
      writeSeen(streak)
      if (streak <= seen) return // não subiu (ou zerou): nada a comemorar
      const tier = streakTier(streak)
      const mark = tier.days > 0 && streakTier(seen).id !== tier.id // passou de uma marca agora
      clear()
      setPop({ from: seen, to: streak, tier: tier.id, mark, id: Date.now(), leaving: false })
      const stay = mark ? MARK_MS : SHOW_MS
      timers.current = [
        setTimeout(() => setPop((p) => p && { ...p, leaving: true }), stay),
        setTimeout(() => setPop(null), stay + LEAVE_MS),
      ]
    }

    // Espera a tela de carregamento sair (html.is-ready) para a pessoa ver a animação
    let tries = 0
    let wait
    const whenReady = () => {
      if (document.documentElement.classList.contains('is-ready')) wait = setTimeout(check, 1300)
      else if (++tries < 80) wait = setTimeout(whenReady, 250)
    }
    whenReady()
    // A ofensiva também pode subir com o site aberto (passou da meia-noite e a pessoa voltou para a aba)
    window.addEventListener(XP_EVENT, check)
    return () => {
      clearTimeout(wait)
      clear()
      window.removeEventListener(XP_EVENT, check)
    }
  }, [])

  const number = new Intl.NumberFormat(language)
  const aria = pop ? (pop.to === 1 ? t('streak.popAriaOne') : t('streak.popAria', { n: number.format(pop.to) })) : ''

  return (
    <div className="streak-pop" role="status" aria-live="polite">
      {pop && (
        <div className="streak-pop__card" key={pop.id} data-tier={pop.tier} data-mark={pop.mark || undefined} data-leaving={pop.leaving || undefined}>
          <span className="sr-only">{pop.mark ? `${aria}. ${t(`streak.tiers.${pop.tier}`)}` : aria}</span>
          <span className="streak-pop__flame" aria-hidden="true">
            <span className="streak-pop__burst" />
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <span key={i} className="streak-pop__spark" style={{ '--a': `${i * 60 + 30}deg` }} />
            ))}
            <Icon name="flame" size={38} />
          </span>
          <span className="streak-pop__count" aria-hidden="true">
            {pop.from > 0 && <span className="streak-pop__old">{number.format(pop.from)}</span>}
            <span className="streak-pop__new">{number.format(pop.to)}</span>
          </span>
          <span className="streak-pop__text" aria-hidden="true">
            <span className="streak-pop__title">{t('streak.popTitle')}</span>
            <span className="streak-pop__label">
              {pop.mark ? t(`streak.tiers.${pop.tier}`) : t(pop.to === 1 ? 'streak.dayUnit' : 'streak.daysUnit')}
            </span>
          </span>
        </div>
      )}
    </div>
  )
}
