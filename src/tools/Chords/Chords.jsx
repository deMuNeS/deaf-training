import { useEffect, useState } from 'react'
import { CHORD_TOOL, STORAGE_KEYS } from '../../config.js'
import ProficiencyCard from '../../components/ProficiencyCard.jsx'
import { useI18n } from '../../i18n/I18nContext.jsx'
import { CHORD_TYPES, PROGRESSIONS } from '../../music/chords.js'
import ChordDictionary from './ChordDictionary.jsx'
import ChordPractice from './ChordPractice.jsx'
import ChordProgressions from './ChordProgressions.jsx'
import ChordTest from './ChordTest.jsx'
import SimpleDictionary from './SimpleDictionary.jsx'

// Acordes: dicionário (desenhos no braço), progressões (campo harmônico e tocar junto) e treino.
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
    leftHanded: Boolean(s.leftHanded),
    prog: readProg(s.prog),
    practice: readPractice(s.practice),
  }
}

// Opções das progressões: confere cada uma (um valor estranho volta ao padrão)
function readProg(saved) {
  const d = CHORD_TOOL.defaults.prog
  const p = { ...d, ...(saved && typeof saved === 'object' ? saved : {}) }
  const degrees = Array.isArray(p.custom) ? p.custom.filter((n) => Number.isInteger(n) && n >= 0 && n < 7) : d.custom
  return {
    root: Number.isInteger(p.root) && p.root >= 0 && p.root < 12 ? p.root : d.root,
    mode: p.mode === 'minor' ? 'minor' : 'major',
    sevenths: Boolean(p.sevenths),
    preset: p.preset === 'custom' || PROGRESSIONS.some((x) => x.id === p.preset) ? p.preset : d.preset,
    custom: degrees.slice(0, CHORD_TOOL.maxSteps),
    voicing: CHORD_TOOL.voicings.includes(p.voicing) ? p.voicing : d.voicing,
    bpm: Number.isFinite(p.bpm) ? Math.min(CHORD_TOOL.maxBpm, Math.max(CHORD_TOOL.minBpm, Math.round(p.bpm))) : d.bpm,
    beats: CHORD_TOOL.beats.includes(p.beats) ? p.beats : d.beats,
    pattern: CHORD_TOOL.patterns.includes(p.pattern) ? p.pattern : d.pattern,
    clicks: p.clicks !== false,
    guide: p.guide !== false,
    ghost: p.ghost !== false,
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

// A página: o treino, ou o teste de nível (que troca a tela inteira enquanto dura)
export default function Chords() {
  const [testing, setTesting] = useState(false)
  if (testing) return <ChordTest leftHanded={readSettings().leftHanded} onExit={() => setTesting(false)} />
  return <ChordsPractice onTest={() => setTesting(true)} />
}

function ChordsPractice({ onTest }) {
  const { t } = useI18n()
  const [settings, setSettings] = useState(readSettings)
  const update = (changes) => setSettings((s) => ({ ...s, ...changes }))

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.chords, JSON.stringify(settings))
    } catch {
      // sem espaço ou modo privado: segue sem salvar
    }
  }, [settings])

  const sections = CHORD_TOOL.sections.filter((id) => id in SECTIONS)
  // Iniciante: só o essencial, com palavras simples. Avançado: tudo (tipos, teoria e opções)
  const simple = settings.level === 'beginner'
  const Section = simple && settings.section === 'dictionary' ? SimpleDictionary : SECTIONS[settings.section]
  const words = simple ? 'chords.simple.sections' : 'chords.sections'

  return (
    <section className="container scl chd">
      <header className="scl__head">
        <h1 className="scl__title">{t('tools.chords.name')}</h1>
        <p className="scl__intro">{t(simple ? 'chords.simple.intro' : 'chords.intro')}</p>
      </header>

      <ProficiencyCard skill="chords" onStart={onTest} />

      <div className="chd__top">
        <div className="chd__sections" role="group" aria-label={t('tools.chords.name')}>
          {sections.map((id) => (
            <button
              key={id}
              type="button"
              className="fbt__chip"
              aria-pressed={settings.section === id}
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
