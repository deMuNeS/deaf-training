import { useState } from 'react'
import FretboardView from '../../components/FretboardView.jsx'
import ProficiencyTest from '../../components/ProficiencyTest.jsx'
import useMediaQuery from '../../hooks/useMediaQuery.js'
import { useI18n } from '../../i18n/I18nContext.jsx'
import { STANDARD_GUITAR } from '../../music/fretboard.js'
import { scalePositions, SCALES } from '../../music/scales.js'
import { shuffle } from '../../progress/proficiency.js'
import { scaleItemKey } from '../../progress/scalesProgress.js'

// Teste de nível das escalas: o braço mostra um desenho de escala com a tônica em âmbar e a pessoa
// diz que escala é, entre as 11. Cada escala aparece 2 vezes, em desenhos e tônicas sorteados.
// Para acertar é preciso saber a fórmula de cada escala a partir da tônica (não dá para decorar um desenho só).

const OPEN = STANDARD_GUITAR
const STRING_LABELS = ['E', 'A', 'D', 'G', 'B', 'E']
const PER_SCALE = 2
const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1)

function makeQuestions(t) {
  const ids = Object.keys(SCALES)
  const choices = ids.map((id) => ({ id, label: capitalize(t(`scales.names.${id}`)) }))
  const questions = ids.flatMap((scale) => {
    const root = Math.floor(Math.random() * 12)
    const count = scalePositions(OPEN, root, scale).length
    // Desenhos diferentes para a mesma escala (e tônicas diferentes)
    return shuffle(Array.from({ length: count }, (_, i) => i))
      .slice(0, PER_SCALE)
      .map((shape, i) => {
        const r = (root + i * 5) % 12
        return { key: scaleItemKey(scale, shape + 1), scale, shape, cells: scalePositions(OPEN, r, scale)[shape] }
      })
  })
  return shuffle(questions).map((q) => ({ ...q, answer: q.scale, choices, prompt: t('test.scales.prompt') }))
}

export default function ScaleTest({ leftHanded, onExit }) {
  const { t } = useI18n()
  const vertical = useMediaQuery('(max-width: 599px)')
  const [questions] = useState(() => makeQuestions(t))

  function renderStage({ question }) {
    const frets = Math.max(15, ...question.cells.map((c) => c.fret))
    return (
      <div className="scl__board">
        <FretboardView
          openNotes={OPEN}
          frets={frets}
          vertical={vertical}
          leftHanded={leftHanded}
          stringLabels={STRING_LABELS}
          marks={question.cells.map((c) => ({ string: c.string, fret: c.fret, tone: c.step === 0 ? 'root' : 'note', text: null }))}
          label={t('test.scales.prompt')}
        />
      </div>
    )
  }

  const itemLabel = (key) => {
    const cut = key.lastIndexOf('-')
    return t('test.scales.item', { scale: capitalize(t(`scales.names.${key.slice(0, cut)}`)), n: key.slice(cut + 1) })
  }

  return (
    <ProficiencyTest
      skill="scales"
      questions={questions}
      renderStage={renderStage}
      itemLabel={itemLabel}
      choiceWidth="7.5rem"
      onExit={onExit}
    />
  )
}
