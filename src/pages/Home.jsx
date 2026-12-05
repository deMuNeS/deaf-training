import { useRef, useState } from 'react'
import { Link } from 'react-router'
import HeroBackdrop from '../components/HeroBackdrop.jsx'
import Icon from '../components/Icon.jsx'
import SkillRadar from '../components/SkillRadar.jsx'
import { GAME_NAME, SKILLS, UTILITIES } from '../config.js'
import { useI18n } from '../i18n/I18nContext.jsx'
import { readSkillLevels } from '../progress/skillLevels.js'

export default function Home() {
  const { t } = useI18n()
  const skillsRef = useRef(null)
  const [levels] = useState(readSkillLevels)
  const isEmpty = SKILLS.every((skill) => levels[skill.id] === 0)

  // Rola até o mapa de habilidades (sem animação para quem pediu menos movimento) e leva o foco junto
  const goToSkills = () => {
    const el = skillsRef.current
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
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
            <h2 className="skills__title" id="skills-title">
              {t('home.skillsTitle')}
            </h2>
            <p className="skills__lead">{t('home.skillsLead')}</p>
            {isEmpty && <p className="skills__empty">{t('home.skillsEmpty')}</p>}
          </div>

          <div className="skills__chart">
            <SkillRadar levels={levels} />
          </div>

          <div className="skills__aside">
            <h3 className="eyebrow">{t('home.utilitiesTitle')}</h3>
            <ul className="utility-list">
              {UTILITIES.map((tool) => (
                <li key={tool.id}>
                  <Link to={tool.path} className="utility-card">
                    <span className="utility-card__icon">
                      <Icon name={tool.id} />
                    </span>
                    <span>
                      <span className="utility-card__name">{t(`tools.${tool.id}.name`)}</span>
                      <span className="utility-card__desc">{t(`tools.${tool.id}.desc`)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <p className="skills__privacy">{t('home.privacy')}</p>
          </div>
        </div>
      </section>
    </>
  )
}
