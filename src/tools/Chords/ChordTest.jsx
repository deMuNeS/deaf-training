import { useState } from 'react'
import FretboardView from '../../components/FretboardView.jsx'
import ProficiencyTest from '../../components/ProficiencyTest.jsx'
import { CHORD_TOOL, PROFICIENCY } from '../../config.js'
import useMediaQuery from '../../hooks/useMediaQuery.js'
import { useI18n } from '../../i18n/I18nContext.jsx'
import { chordChoices, chordVoicings } from '../../music/chords.js'
import { STANDARD_GUITAR } from '../../music/fretboard.js'
import { CORE_CHORDS, quizKey } from '../../progress/chordsProgress.js'
import { shuffle } from '../../progress/proficiency.js'
import { chordSymbol, chordTitle, fretsFor } from './chordLabels.js'

// Teste de nível dos acordes: o braço mostra um desenho e a pessoa escolhe o nome entre 6.
// Entram os 14 acordes abertos básicos e 8 com pestana (maior, menor, 7 e m7, nos desenhos de Mi e de Lá,
// numa tônica sorteada). Sem som: o teste é ler o desenho.

const OPEN = STANDARD_GUITAR
const STRING_LABELS = ['E', 'A', 'D', 'G', 'B', 'E']
const TYPES = ['maj', 'min', 'dom7', 'min7', 'maj7'] // as opções erradas saem destes tipos
const BARRE = ['E', 'A'].flatMap((shape) => ['maj', 'min', 'dom7', 'min7'].map((type) => ({ shape, type })))

function makeQuestions(t) {
  const open = CORE_CHORDS.map(([root, type]) => ({
    key: quizKey(root, type),
    root,
    type,
    voicing: chordVoicings(root, type).find((v) => v.shape === 'open'),
  }))
  const barre = BARRE.map(({ shape, type }) => {
    // Tônica sorteada entre as que têm esse desenho com pestana
    const roots = shuffle(Array.from({ length: 12 }, (_, pc) => pc))
    const root = roots.find((pc) => chordVoicings(pc, type).some((v) => v.shape === shape && v.barres.length))
    return { key: `barre-${shape}-${type}`, root, type, voicing: chordVoicings(root, type).find((v) => v.shape === shape) }
  })
  return shuffle([...open, ...barre]).map((q) => ({
    ...q,
    answer: `${q.root}-${q.type}`,
    prompt: t('chords.practice.ask'),
    choices: chordChoices({ root: q.root, type: q.type }, TYPES, PROFICIENCY.chordChoices).map((c, i) => ({
      id: `${c.root}-${c.type}`,
      label: chordSymbol(t, c.root, c.type),
      alt: t(`chords.types.${c.type}`),
      key: String(i + 1),
    })),
  }))
}

// Teclado: 1 a 6 escolhem, na ordem dos botões
const keyFor = (e, question) => question.choices[Number(e.key) - 1]?.id

export default function ChordTest({ leftHanded, onExit }) {
  const { t } = useI18n()
  const vertical = useMediaQuery('(max-width: 599px)')
  const [questions] = useState(() => makeQuestions(t))

  function renderStage({ question }) {
    const { voicing } = question
    return (
      <div className="scl__board chd__board">
        <FretboardView
          openNotes={OPEN}
          frets={vertical ? fretsFor([voicing]) : CHORD_TOOL.frets}
          vertical={vertical}
          leftHanded={leftHanded}
          stringLabels={STRING_LABELS}
          marks={voicing.frets.flatMap((fret, string) => (fret === null ? [] : [{ string, fret, tone: 'note', text: null }]))}
          barres={voicing.barres}
          muted={voicing.frets.flatMap((f, s) => (f === null ? [s] : []))}
          label={t('chords.practice.boardAsk')}
        />
      </div>
    )
  }

  // Nome de cada item nas listas do resultado (o acorde que apareceu neste teste)
  const labels = Object.fromEntries(
    questions.map((q) => [q.key, q.key.startsWith('barre') ? t('test.chords.barreItem', { chord: chordTitle(t, q.root, q.type) }) : chordTitle(t, q.root, q.type)]),
  )

  return (
    <ProficiencyTest
      skill="chords"
      questions={questions}
      renderStage={renderStage}
      keyFor={keyFor}
      itemLabel={(key) => labels[key] ?? key}
      choiceWidth="7.5rem"
      onExit={onExit}
    />
  )
}
