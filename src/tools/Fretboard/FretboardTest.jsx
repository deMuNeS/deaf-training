import { useState } from 'react'
import FretboardView from '../../components/FretboardView.jsx'
import ProficiencyTest from '../../components/ProficiencyTest.jsx'
import { PROFICIENCY } from '../../config.js'
import useMediaQuery from '../../hooks/useMediaQuery.js'
import { useI18n } from '../../i18n/I18nContext.jsx'
import { cellKey, cellsInRange, FULL_NECK, midiAt, pcOf, STANDARD_GUITAR } from '../../music/fretboard.js'
import { FLAT_NAMES, SHARP_NAMES } from '../../music/notes.js'
import { shuffle } from '../../progress/proficiency.js'

// Teste de nível do braço: as 78 casas (0 a 12, nas 6 cordas), cada uma uma vez, em ordem sorteada.
// Uma casa acende e a pessoa escolhe a nota entre as 12. Sem opções: sustenidos e bemóis sempre entram.

const OPEN = STANDARD_GUITAR
const PCS = Array.from({ length: 12 }, (_, pc) => pc)
const pretty = (name) => name.replace('#', '♯').replace(/^([A-G])b/, '$1♭')
const noteName = (pc) => pretty(SHARP_NAMES[pc])
const flatName = (pc) => (FLAT_NAMES[pc] !== SHARP_NAMES[pc] ? pretty(FLAT_NAMES[pc]) : null)
const openName = (string) => noteName(pcOf(midiAt(OPEN, string, 0)))
const fromKey = (key) => {
  const [string, fret] = key.split('-').map(Number)
  return { string, fret }
}

function makeQuestions(prompt) {
  const choices = PCS.map((pc) => ({ id: pc, label: noteName(pc), alt: flatName(pc) }))
  return shuffle(cellsInRange(OPEN, FULL_NECK)).map((cell) => ({
    key: cellKey(cell),
    cell,
    answer: pcOf(midiAt(OPEN, cell.string, cell.fret)),
    choices,
    prompt,
  }))
}

// Teclado: A a G respondem; com Shift, sustenido (igual ao treino)
function keyFor(e) {
  const letter = e.key.toUpperCase()
  if (letter.length !== 1 || !'CDEFGAB'.includes(letter)) return null
  return (SHARP_NAMES.indexOf(letter) + (e.shiftKey ? 1 : 0)) % 12
}

export default function FretboardTest({ leftHanded, onExit }) {
  const { t } = useI18n()
  const vertical = useMediaQuery('(max-width: 599px)')
  const [questions] = useState(() => makeQuestions(t('fretboard.askScreen')))
  const labels = OPEN.map((_, s) => openName(s))

  function renderStage({ question }) {
    const { string, fret } = question.cell
    const n = OPEN.length - string
    return (
      <div className="fbt__board">
        <FretboardView
          openNotes={OPEN}
          frets={FULL_NECK}
          vertical={vertical}
          leftHanded={leftHanded}
          // A corda solta perguntada não mostra o próprio nome
          stringLabels={labels.map((label, s) => (fret === 0 && s === string ? null : label))}
          marks={[{ string, fret, tone: 'ask', text: '?' }]}
          label={fret === 0 ? t('fretboard.boardAskOpen', { n }) : t('fretboard.boardAsk', { n, fret })}
        />
      </div>
    )
  }

  // Resultado: o braço inteiro pintado (verde = rápida, âmbar = certa mas devagar, vermelho = errou ou pulou)
  function renderSummary(items) {
    const marks = Object.entries(items).map(([key, credit]) => {
      const cell = fromKey(key)
      const tone = credit >= 1 ? 'correct' : credit > 0 ? 'root' : 'wrong'
      return { ...cell, tone, text: noteName(pcOf(midiAt(OPEN, cell.string, cell.fret))) }
    })
    return (
      <figure className="pft__map">
        <div className="fbt__board">
          <FretboardView
            openNotes={OPEN}
            frets={FULL_NECK}
            vertical={vertical}
            leftHanded={leftHanded}
            stringLabels={labels}
            marks={marks}
            label={t('test.fretboard.mapLabel')}
          />
        </div>
        <figcaption className="scl__legend pft__legend">
          <span data-tone="correct">{t('test.legend.fast', { s: PROFICIENCY.fast / 1000 })}</span>
          <span data-tone="root">{t('test.legend.slow')}</span>
          <span data-tone="wrong">{t('test.legend.wrong')}</span>
        </figcaption>
      </figure>
    )
  }

  const itemLabel = (key) => {
    const { string, fret } = fromKey(key)
    const n = OPEN.length - string
    const note = noteName(pcOf(midiAt(OPEN, string, fret)))
    return fret === 0 ? t('test.fretboard.openCell', { n, note }) : t('test.fretboard.cell', { n, fret, note })
  }

  return (
    <ProficiencyTest
      skill="fretboard"
      questions={questions}
      renderStage={renderStage}
      keyFor={keyFor}
      itemLabel={itemLabel}
      renderSummary={renderSummary}
      onExit={onExit}
    />
  )
}
