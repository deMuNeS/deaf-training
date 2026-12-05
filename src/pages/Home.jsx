import { useRef } from 'react'
import { Link } from 'react-router'
import HeroBackdrop from '../components/HeroBackdrop.jsx'
import Icon from '../components/Icon.jsx'
import { GAME_NAME, TOOLS } from '../config.js'
import useReveal from '../hooks/useReveal.js'
import { useI18n } from '../i18n/I18nContext.jsx'

export default function Home() {
  const { t } = useI18n()
  const toolsRef = useRef(null)
  useReveal(toolsRef)

  // Rola até as ferramentas (sem animação para quem pediu menos movimento) e leva o foco junto
  const goToTools = () => {
    const el = toolsRef.current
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
          <button type="button" className="btn btn--primary hero__cta" onClick={goToTools}>
            {t('hero.cta')}
            <Icon name="down" size={20} />
          </button>
        </div>
      </section>

      <section className="tools" id="tools" ref={toolsRef} tabIndex={-1} aria-labelledby="tools-title">
        <div className="container">
          <div data-reveal="">
            <h2 className="tools__title" id="tools-title">
              {t('home.toolsTitle')}
            </h2>
            <p className="tools__lead">{t('home.toolsLead')}</p>
          </div>
          <ul className="tool-grid">
            {TOOLS.map((tool) => (
              <li key={tool.id} data-reveal="">
                <Link to={tool.path} className="tool-card">
                  <span className="tool-card__icon">
                    <Icon name={tool.id} size={28} />
                  </span>
                  <span className="tool-card__text">
                    <h3 className="tool-card__name">{t(`tools.${tool.id}.name`)}</h3>
                    <p className="tool-card__desc">{t(`tools.${tool.id}.desc`)}</p>
                  </span>
                  <span className="tool-card__arrow">
                    <Icon name="arrow" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  )
}
