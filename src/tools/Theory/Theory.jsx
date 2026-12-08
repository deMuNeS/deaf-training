import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { STORAGE_KEYS, THEORY_TOOL } from '../../config.js'
import { useI18n } from '../../i18n/I18nContext.jsx'
import { THEORY_TOPICS } from '../../music/theoryQuiz.js'
import ChordProgressions, { readProg } from '../Chords/ChordProgressions.jsx'
import TheoryCircle from './TheoryCircle.jsx'
import TheoryIntervals from './TheoryIntervals.jsx'
import TheoryPractice from './TheoryPractice.jsx'
import TheoryScales from './TheoryScales.jsx'

// Teoria musical: treino (perguntas misturadas, com explicação), intervalos, escalas (com o tocar junto),
// campo harmônico e progressões, e o círculo das quintas. As opções ficam salvas no aparelho.

const SECTIONS = {
  practice: TheoryPractice,
  intervals: TheoryIntervals,
  scales: TheoryScales,
  progressions: ChordProgressions,
  circle: TheoryCircle,
}

function readJson(key) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? {}
  } catch {
    return {}
  }
}

function readSettings(asked) {
  const saved = readJson(STORAGE_KEYS.theory)
  const chords = readJson(STORAGE_KEYS.chords) // as progressões moravam em Acordes: aproveita o que já foi escolhido lá
  const d = THEORY_TOOL.defaults
  const topics = Array.isArray(saved.topics) ? saved.topics.filter((x) => THEORY_TOPICS.includes(x)) : []
  const section = [asked, saved.section].find((s) => THEORY_TOOL.sections.includes(s)) ?? d.section
  return {
    section,
    topics: topics.length ? topics : d.topics,
    prog: readProg(saved.prog ?? chords.prog),
    leftHanded: Boolean(chords.leftHanded),
  }
}

// preset: opções forçadas ao abrir (o treino montado abre a parte e o exercício do bloco, src/pages/Workout.jsx)
export default function Theory({ preset }) {
  const { t } = useI18n()
  const [params, setParams] = useSearchParams()
  const [settings, setSettings] = useState(() => readSettings(preset?.section ?? params.get('section')))
  const update = (changes) => setSettings((s) => ({ ...s, ...changes }))

  // O endereço antigo de Escalas chega com ?section=scales: depois de abrir, limpa o endereço
  useEffect(() => {
    if (params.has('section')) setParams({}, { replace: true })
  }, []) // de propósito: só ao abrir

  useEffect(() => {
    const { section, topics, prog } = settings
    try {
      localStorage.setItem(STORAGE_KEYS.theory, JSON.stringify({ section, topics, prog }))
    } catch {
      // sem espaço ou modo privado: segue sem salvar
    }
  }, [settings])

  const Section = SECTIONS[settings.section]

  return (
    <section className="container scl thy">
      <header className="scl__head">
        <h1 className="scl__title">{t('tools.theory.name')}</h1>
        <p className="scl__intro">{t('theory.intro')}</p>
      </header>

      <div className="chd__sections" role="group" aria-label={t('theory.sectionsLabel')}>
        {THEORY_TOOL.sections.map((id) => (
          <button key={id} type="button" className="fbt__chip" aria-pressed={settings.section === id} onClick={() => update({ section: id })}>
            {t(`theory.sections.${id}`)}
          </button>
        ))}
      </div>

      <Section key={settings.section} settings={settings} update={update} />
    </section>
  )
}
