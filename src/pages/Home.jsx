import { useRef, useState } from 'react'
import { Link } from 'react-router'
import HeroGlow from '../components/HeroGlow.jsx'
import Icon from '../components/Icon.jsx'
import SkillRadar from '../components/SkillRadar.jsx'
import SongsSection from '../components/SongsSection.jsx'
import { CHALLENGE, GAME_NAME, SKILLS, WORKOUT } from '../config.js'
import usePlayer from '../hooks/usePlayer.js'
import useReveal from '../hooks/useReveal.js'
import { useI18n } from '../i18n/I18nContext.jsx'
import { levelOf } from '../progress/player.js'
import { readSkillLevels } from '../progress/skillLevels.js'
import { streakSummary } from '../progress/streak.js'
import { activityOf, readWorkouts, routineBlocks, routineById, workoutMinutes } from '../progress/workout.js'

export default function Home() {
  const { t, language } = useI18n()
  const skillsRef = useRef(null)
  const planRef = useRef(null)
  const [levels] = useState(readSkillLevels)
  const [profile] = usePlayer() // atualiza sozinho (ex.: o XP da primeira visita do dia)
  const { xp } = profile
  const player = levelOf(xp)
  const streak = streakSummary(profile, Date.now())
  const format = new Intl.NumberFormat(language)
  const isEmpty = SKILLS.every((skill) => levels[skill.id] === 0)
  useReveal(skillsRef)
  useReveal(planRef)

  // Treinos para começar: os que a pessoa salvou primeiro, depois as rotinas prontas (3 no máximo)
  const [sets] = useState(() => [
    ...readWorkouts().saved.map((w) => ({ id: `saved-${w.id}`, name: w.name, blocks: w.blocks, to: `/workout?saved=${w.id}` })),
    ...WORKOUT.home.map((id) => ({ id, name: null, blocks: routineBlocks(routineById(id)), to: `/workout?routine=${id}` })),
  ].slice(0, 3))
  const amountText = (b) => {
    const { unit } = activityOf(b.activity)
    return t(unit === 'rounds' && b.amount === 1 ? 'workout.units.round' : `workout.units.${unit}`, { n: b.amount })
  }

  // "Ver habilidades": desce até o mapa das habilidades
  const seeSkills = () => {
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    skillsRef.current?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto' })
    skillsRef.current?.focus({ preventScroll: true })
  }

  return (
    <>
      <section className="hero">
        <HeroGlow />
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
          <div className="hero__actions">
            <Link className="btn btn--primary" to={CHALLENGE.path}>
              <Icon name="star" size={20} />
              {t('hero.challenge')}
            </Link>
            <button type="button" className="btn btn--ghost hero__cta" onClick={seeSkills}>
              {t('hero.cta')}
              <Icon name="down" size={20} />
            </button>
          </div>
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
                <span>{t('player.remaining', { n: format.format(player.need - player.into), next: player.level + 1 })}</span>
              </div>
              {/* Ofensiva: dias seguidos e a meta do dia */}
              <div className="player__streak">
                <p className="player__streak-days" data-tier={streak.tier.id}>
                  <Icon name="flame" size={18} />
                  {streak.streak === 1 ? t('streak.oneDay') : t('streak.days', { n: format.format(streak.streak) })}
                </p>
                <p className="player__streak-goal" data-done={streak.goalDone || undefined}>
                  {streak.goalDone
                    ? t('streak.goalDone')
                    : t('streak.today', { xp: format.format(streak.xpToday), goal: format.format(streak.goal.xp) })}
                </p>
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

      {/* Monte seu treino: blocos de várias habilidades, um depois do outro (página /workout) */}
      <section className="plan" ref={planRef} aria-labelledby="plan-title">
        <div className="container">
          <div className="plan__intro">
            <h2 className="plan__title" id="plan-title" data-reveal="">
              {t('home.planTitle')}
            </h2>
            <p className="plan__lead" data-reveal="" style={{ '--reveal-delay': '100ms' }}>
              {t('home.planLead')}
            </p>
            <Link className="btn btn--primary plan__cta" to="/workout" data-reveal="" style={{ '--reveal-delay': '200ms' }}>
              <Icon name="workout" size={20} />
              {t('home.planCta')}
            </Link>
          </div>

          {/* Cada treino como o setlist de um show: os blocos em ordem, com a meta de cada um */}
          <ul className="plan__sets">
            {sets.map((set, i) => (
              <li key={set.id} className="plan__set" data-reveal="" style={{ '--reveal-delay': `${150 + i * 100}ms` }}>
                <h3 className="plan__set-name">
                  <Link to={set.to}>{set.name ?? t(`workout.routines.${set.id}.name`)}</Link>
                </h3>
                <p className="plan__set-meta">{t(set.blocks.length === 1 ? 'workout.metaOne' : 'workout.meta', { blocks: set.blocks.length, minutes: workoutMinutes(set.blocks) })}</p>
                <ol className="plan__set-list">
                  {set.blocks.map((b, j) => (
                    <li key={j}>
                      <span className="plan__set-num" aria-hidden="true">
                        {j + 1}
                      </span>
                      <span className="plan__set-block">{t(`workout.activities.${b.activity}`)}</span>
                      <span className="plan__set-amount">{amountText(b)}</span>
                    </li>
                  ))}
                </ol>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Aprenda uma música: cifra e tab nos sites deles, vídeos do YouTube aqui mesmo */}
      <SongsSection />
    </>
  )
}
