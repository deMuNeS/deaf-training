import { useEffect, useState } from 'react'
import { CHORD_TOOL, STORAGE_KEYS } from '../../config.js'
import { isLeftHanded, setLeftHanded } from '../../settings/settings.js'
import { useI18n } from '../../i18n/I18nContext.jsx'
import { CHORD_TYPES } from '../../music/chords.js'
import ChordDictionary from './ChordDictionary.jsx'
import ChordPractice from './ChordPractice.jsx'
import ChordProgressions, { readProg } from './ChordProgressions.jsx'
import SimpleDictionary from './SimpleDictionary.jsx'

// Acordes: dicionário (desenhos no braço) e treino. No iniciante, também as sequências prontas em tom fácil
// (as progressões completas, com o campo harmônico, ficam na página de Teoria).
// As opções ficam salvas no aparelho.

const SECTIONS = { dictionary: ChordDictionary, progressions: ChordProgressions, practice: ChordPractice }

function readSettings() {
  let saved = {}
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.chords)) ?? {}
  } catch {
    saved = {}
  }
  const d = CHORD_TOOL.defaults
  const s = { ...d, ...saved }
  return {
    ...s,
    level: s.level === 'advanced' ? 'advanced' : 'beginner',
    easySong: CHORD_TOOL.easySongs.some((x) => x.id === s.easySong) ? s.easySong : d.easySong,
    section: s.section in SECTIONS ? s.section : d.section,
    root: Number.isInteger(s.root) && s.root >= 0 && s.root < 12 ? s.root : d.root,
    type: s.type in CHORD_TYPES ? s.type : d.type,
    voicing: Number.isInteger(s.voicing) && s.voicing >= 0 ? s.voicing : d.voicing,
    view: s.view === 'all' ? 'all' : 'shape',
    labels: ['notes', 'degrees', 'fingers'].includes(s.labels) ? s.labels : d.labels,
    leftHanded: isLeftHanded(), // vem de Configurações (Mão que toca)
    prog: readProg(s.prog),
    practice: readPractice(s.practice),
  }
}

// Opções do treino
function readPractice(saved) {
  const d = CHORD_TOOL.defaults.practice
  const p = saved && typeof saved === 'object' ? saved : {}
  const q = { ...d.quiz, ...p.quiz }
  const c = { ...d.changes, ...p.changes }
  const chord = (x, fallback) =>
    Array.isArray(x) && Number.isInteger(x[0]) && x[0] >= 0 && x[0] < 12 && x[1] in CHORD_TYPES ? x : fallback
  const types = Array.isArray(q.types) ? q.types.filter((t) => t in CHORD_TYPES) : []
  return {
    exercise: p.exercise === 'changes' ? 'changes' : 'quiz',
    quiz: {
      types: types.length ? types : d.quiz.types,
      shapes: ['open', 'movable', 'all'].includes(q.shapes) ? q.shapes : d.quiz.shapes,
      sound: q.sound !== false,
    },
    changes: {
      a: chord(c.a, d.changes.a),
      b: chord(c.b, d.changes.b),
      seconds: CHORD_TOOL.changeSeconds.includes(c.seconds) ? c.seconds : d.changes.seconds,
    },
  }
}

// preset: opções forçadas ao abrir (o treino montado abre a parte e o exercício do bloco, src/pages/Workout.jsx)
export default function Chords({ preset }) {
  const { t } = useI18n()
  const [settings, setSettings] = useState(() => {
    const s = readSettings()
    return preset ? { ...s, ...preset, practice: { ...s.practice, ...preset.practice } } : s
  })
  const update = (changes) => setSettings((s) => ({ ...s, ...changes }))

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.chords, JSON.stringify(settings))
    } catch {
      // sem espaço ou modo privado: segue sem salvar
    }
    setLeftHanded(settings.leftHanded)
  }, [settings])

  // Iniciante: só o essencial, com palavras simples. Avançado: tudo (tipos, teoria e opções)
  const simple = settings.level === 'beginner'
  const sections = CHORD_TOOL.sections.filter((id) => id in SECTIONS && (simple || id !== 'progressions'))
  const section = sections.includes(settings.section) ? settings.section : sections[0]
  const Section = simple && section === 'dictionary' ? SimpleDictionary : SECTIONS[section]
  const words = simple ? 'chords.simple.sections' : 'chords.sections'

  return (
    <section className="container scl chd">
      <header className="scl__head">
        <h1 className="scl__title">{t('tools.chords.name')}</h1>
        <p className="scl__intro">{t(simple ? 'chords.simple.intro' : 'chords.intro')}</p>
      </header>

      <div className="chd__top">
        <div className="chd__sections" role="group" aria-label={t('tools.chords.name')}>
          {sections.map((id) => (
            <button
              key={id}
              type="button"
              className="fbt__chip"
              aria-pressed={section === id}
              onClick={() => update({ section: id })}
            >
              {t(`${words}.${id}`)}
            </button>
          ))}
        </div>
        <div className="chd__level">
          <span id="chd-level">{t('chords.simple.level')}</span>
          <div className="scl__seg seg" role="group" aria-labelledby="chd-level" title={t('chords.simple.levelHint')}>
            {['beginner', 'advanced'].map((level) => (
              <button
                key={level}
                type="button"
                className="scl__chip"
                aria-pressed={settings.level === level}
                onClick={() => update({ level })}
              >
                {t(`chords.simple.levels.${level}`)}
              </button>
            ))}
          </div>
        </div>
      </div>

      <Section key={settings.level} settings={settings} update={update} simple={simple} />
    </section>
  )
}
