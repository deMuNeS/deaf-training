import { useEffect, useState } from 'react'
import { EAR_TOOL, STORAGE_KEYS } from '../../config.js'
import ProficiencyCard from '../../components/ProficiencyCard.jsx'
import { useI18n } from '../../i18n/I18nContext.jsx'
import Chords from './Chords.jsx'
import EarTest from './EarTest.jsx'
import FindNote from './FindNote.jsx'
import Intervals from './Intervals.jsx'
import MelodyEcho from './MelodyEcho.jsx'
import NoteId from './NoteId.jsx'

// Treino de ouvido: uma página com vários exercícios (a lista fica em EXERCISES, na ordem dos botões).
// Cada exercício recebe as próprias opções (settings[exercício]) e update para mudá-las.
const EXERCISES = { note: NoteId, find: FindNote, interval: Intervals, chord: Chords, melody: MelodyEcho }
const TIPS = {
  note: ['t1', 't2', 't3', 't4', 't5', 't6'],
  find: ['t1', 't2', 't3', 't4', 't5'],
  interval: ['t1', 't2', 't3', 't4', 't5'],
  chord: ['t1', 't2', 't3', 't4', 't5'],
  melody: ['t1', 't2', 't3', 't4'],
}

// Opções salvas, completando com os valores padrão (de src/config.js) o que faltar
function readSettings() {
  let saved = {}
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.ear)) ?? {}
  } catch {
    saved = {}
  }
  const { defaults } = EAR_TOOL
  const settings = { exercise: EXERCISES[saved.exercise] ? saved.exercise : defaults.exercise }
  for (const id of Object.keys(EXERCISES)) settings[id] = { ...defaults[id], ...saved[id] }
  return settings
}

// A página: o treino, ou o teste de nível (que troca a tela inteira enquanto dura)
export default function EarTraining() {
  const [testing, setTesting] = useState(false)
  if (testing) return <EarTest onExit={() => setTesting(false)} />
  return <EarTrainingPractice onTest={() => setTesting(true)} />
}

function EarTrainingPractice({ onTest }) {
  const { t } = useI18n()
  const [settings, setSettings] = useState(readSettings)
  const [started, setStarted] = useState(false) // a pessoa já apertou para ouvir nesta visita
  const { exercise } = settings
  const Exercise = EXERCISES[exercise]

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.ear, JSON.stringify(settings))
    } catch {
      // sem espaço ou modo privado: segue sem salvar
    }
  }, [settings])

  const update = (changes) => setSettings((s) => ({ ...s, [s.exercise]: { ...s[s.exercise], ...changes } }))

  return (
    <section className="container fbt ear">
      <header className="fbt__head">
        <div>
          <h1 className="fbt__title">{t('tools.ear.name')}</h1>
          <p className="fbt__intro">{t('ear.intro')}</p>
        </div>
      </header>

      <ProficiencyCard skill="ear" onStart={onTest} />

      <div className="ear__exercises" role="group" aria-label={t('ear.exerciseLabel')}>
        {Object.keys(EXERCISES).map((id) => (
          <button
            key={id}
            type="button"
            className="fbt__chip"
            aria-pressed={exercise === id}
            onClick={() => setSettings((s) => ({ ...s, exercise: id }))}
          >
            {t(`ear.exercises.${id}`)}
          </button>
        ))}
      </div>

      <Exercise key={exercise} settings={settings[exercise]} update={update} autoStart={started} onStart={() => setStarted(true)} />

      <details className="scl__tips">
        <summary>{t('ear.howTo')}</summary>
        <ol>
          {(TIPS[exercise] ?? []).map((id) => (
            <li key={id}>{t(`ear.${exercise}.tips.${id}`)}</li>
          ))}
        </ol>
      </details>
    </section>
  )
}
