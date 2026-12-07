import { useI18n } from '../../i18n/I18nContext.jsx'
import ChordChanges from './ChordChanges.jsx'
import ChordQuiz from './ChordQuiz.jsx'

// Treino de acordes: "que acorde é esse?" (ler o desenho no braço) e trocas de 1 minuto.
// Os dois alimentam o nível de acordes do radar (src/progress/chordsProgress.js).

const EXERCISES = { quiz: ChordQuiz, changes: ChordChanges }

export default function ChordPractice({ settings, update, simple = false }) {
  const { t } = useI18n()
  const practice = settings.practice
  const updatePractice = (changes) => update({ practice: { ...practice, ...changes } })
  const Exercise = EXERCISES[practice.exercise]

  return (
    <>
      <div className="scl__field">
        <span id="chq-exercise">{t('chords.practice.exercise')}</span>
        <div className="scl__seg seg" role="group" aria-labelledby="chq-exercise">
          {Object.keys(EXERCISES).map((id) => (
            <button
              key={id}
              type="button"
              className="scl__chip"
              aria-pressed={practice.exercise === id}
              onClick={() => updatePractice({ exercise: id })}
            >
              {t(`chords.practice.exercises.${id}`)}
            </button>
          ))}
        </div>
        <p className="scl__hint">{t(`chords.practice.about.${practice.exercise}`)}</p>
      </div>

      <Exercise
        key={practice.exercise}
        options={practice[practice.exercise]}
        setOptions={(changes) => updatePractice({ [practice.exercise]: { ...practice[practice.exercise], ...changes } })}
        leftHanded={settings.leftHanded}
        simple={simple}
      />
    </>
  )
}
