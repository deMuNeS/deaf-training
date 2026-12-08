import { useRef, useState } from 'react'
import { Link } from 'react-router'
import HeroBackdrop from '../components/HeroBackdrop.jsx'
import Icon from '../components/Icon.jsx'
import SkillRadar from '../components/SkillRadar.jsx'
import { GAME_NAME, SKILLS } from '../config.js'
import useReveal from '../hooks/useReveal.js'
import { useI18n } from '../i18n/I18nContext.jsx'
import { levelOf, readPlayer } from '../progress/player.js'
import { readSkillLevels } from '../progress/skillLevels.js'
import { scrollToElement } from '../scroll/smoothScroll.js'

export default function Home() {
  const { t, language } = useI18n()
  const skillsRef = useRef(null)
  const [levels] = useState(readSkillLevels)
  const [xp] = useState(() => readPlayer().xp)
  const player = levelOf(xp)
  const format = new Intl.NumberFormat(language)
  const isEmpty = SKILLS.every((skill) => levels[skill.id] === 0)
  useReveal(skillsRef)

  // Rola (suave) até o mapa de habilidades, descontando o cabeçalho fixo, e leva o foco junto
  const goToSkills = () => {
    const el = skillsRef.current
    const headerHeight = document.querySelector('.header')?.offsetHeight ?? 0
    scrollToElement(el, -headerHeight)
    el.focus({ preventScroll: true })
  }

  return (
    <>
      <section className="hero">
        <HeroBackdrop />
        <div className="hero__content">
          {/* Cada letra aparece em sequência; o leitor de tela lê só o nome inteiro */}
          <h1 className="hero__title" aria-label={GAME_NAME}>
            {[...GAME_NAME].map((letter, i) => (
              <span key={i} aria-hidden="true" style={{ '--i': i }}>
                {letter}
              </span>
            ))}
          </h1>
          <span className="hero__rule" aria-hidden="true" />
          <p className="hero__subtitle">{t('hero.subtitle')}</p>
          <button type="button" className="btn btn--primary hero__cta" onClick={goToSkills}>
            {t('hero.cta')}
            <Icon name="down" size={20} />
          </button>
        </div>
      </section>

      <section className="skills" id="skills" ref={skillsRef} tabIndex={-1} aria-labelledby="skills-title">
        <div className="container skills__inner">
          <div className="skills__intro">
            {/* data-reveal: aparece quando entra na tela (ver useReveal e motion.css) */}
            <h2 className="skills__title" id="skills-title" data-reveal="">
              {t('home.skillsTitle')}
            </h2>
            <p className="skills__lead" data-reveal="" style={{ '--reveal-delay': '100ms' }}>
              {t('home.skillsLead')}
            </p>
            {isEmpty && (
              <p className="skills__empty" data-reveal="" style={{ '--reveal-delay': '200ms' }}>
                {t('home.skillsEmpty')}
              </p>
            )}
            {/* Nível do jogador: o esforço (XP). O mapa ao lado mostra o quanto a pessoa sabe */}
            <div className="player" data-reveal="" style={{ '--reveal-delay': '250ms' }}>
              <div className="player__top">
                <p className="player__title">{t('player.title', { level: player.level })}</p>
                <p className="player__total">{t('player.total', { xp: format.format(xp) })}</p>
              </div>
              <div className="meter" aria-hidden="true">
                <span style={{ '--done': player.into / player.need }} />
              </div>
              <div className="player__row">
                <span>{t('player.progress', { into: format.format(player.into), need: format.format(player.need) })}</span>
                <span>{t('player.remaining', { n: format.format(player.need - player.into), next: player.level + 1 })}</span>
              </div>
              <Link className="player__link" to="/stats">
                {t('stats.open')}
              </Link>
            </div>
            <p className="skills__privacy" data-reveal="" style={{ '--reveal-delay': '300ms' }}>
              {t('home.privacy')}
            </p>
          </div>

          <div className="skills__chart">
            <SkillRadar levels={levels} />
          </div>
        </div>
      </section>
    </>
  )
}
