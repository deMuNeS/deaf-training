import { useEffect, useState } from 'react'
import { playNotes, stopNotes } from '../../audio/referenceTone.js'
import Icon from '../../components/Icon.jsx'
import ProficiencyTest from '../../components/ProficiencyTest.jsx'
import { EAR_TOOL } from '../../config.js'
import { useI18n } from '../../i18n/I18nContext.jsx'
import { CHORD_ORDER, chordNotes, INTERVALS, intervalNotes, pickHeight, pickRoot } from '../../music/ear.js'
import { FLAT_NAMES, SHARP_NAMES } from '../../music/notes.js'
import { shuffle } from '../../progress/proficiency.js'

// Teste de nível do ouvido: as 12 notas (com o Dó de referência antes, como no treino com referência),
// os 12 intervalos (subindo, descendo ou juntos, sorteado) e os 9 tipos de acorde. Cada um aparece uma vez,
// nessa ordem de partes. O tempo conta a partir do som da pergunta. Ouvido absoluto fica de fora:
// é um desafio raro, não faz parte do domínio esperado de um músico.

const PCS = Array.from({ length: 12 }, (_, pc) => pc)
const pretty = (name) => name.replace('#', '♯').replace(/^([A-G])b/, '$1♭')
const noteName = (pc) => pretty(SHARP_NAMES[pc])
const flatName = (pc) => (FLAT_NAMES[pc] !== SHARP_NAMES[pc] ? pretty(FLAT_NAMES[pc]) : null)

function makeQuestions(t) {
  const notes = shuffle(PCS).map((pc) => ({
    key: `note-${pc}`,
    part: 'note',
    answer: pc,
    sound: [EAR_TOOL.referenceMidi, pickHeight(pc)],
    options: { gap: EAR_TOOL.gapSeconds, length: EAR_TOOL.noteSeconds },
    prompt: t('ear.note.ask'),
    choices: PCS.map((p) => ({ id: p, label: noteName(p), alt: flatName(p) })),
  }))
  const intervals = shuffle(INTERVALS).map((n) => ({
    key: `interval-${n}`,
    part: 'interval',
    answer: n,
    sound: intervalNotes(n, 'mixed').notes,
    options: { gap: 1, length: 2 },
    prompt: t('ear.interval.ask'),
    choiceWidth: '4.5rem',
    choices: INTERVALS.map((i, k) => ({ id: i, label: t(`ear.interval.short.${i}`), key: k < 9 ? String(k + 1) : undefined })),
  }))
  const chords = shuffle(CHORD_ORDER).map((id) => ({
    key: `chord-${id}`,
    part: 'chord',
    answer: id,
    sound: [chordNotes(id, pickRoot())],
    options: { gap: 1, length: 2.5 },
    prompt: t('ear.chord.ask'),
    choiceWidth: '5.5rem', // nomes maiores (Maior, Menor…): botões mais largos
    choices: CHORD_ORDER.map((c, k) => ({ id: c, label: t(`ear.chord.short.${c}`), key: String(k + 1) })),
  }))
  return [...notes, ...intervals, ...chords]
}

// Teclado: nas notas, A a G (com Shift, sustenido); nos intervalos e acordes, os números na ordem dos botões
function keyFor(e, question) {
  if (question.part === 'note') {
    const letter = e.key.toUpperCase()
    if (letter.length !== 1 || !'CDEFGAB'.includes(letter)) return null
    return (SHARP_NAMES.indexOf(letter) + (e.shiftKey ? 1 : 0)) % 12
  }
  return question.choices.find((c) => c.key === e.key)?.id
}

const present = (question) => playNotes(question.sound, question.options)

export default function EarTest({ onExit }) {
  const { t } = useI18n()
  const [questions] = useState(() => makeQuestions(t))

  useEffect(() => stopNotes, []) // sair do teste cala o som

  function renderStage({ question, waiting, replay }) {
    return (
      <div className="ear__stage">
        <p className="pft__part">{t(`test.ear.sections.${question.part}`)}</p>
        <button
          type="button"
          className="ear__play"
          onClick={replay}
          data-waiting={waiting || undefined}
          aria-label={t('test.ear.replay')}
        >
          <Icon name="sound" size={34} />
        </button>
        <span className="ear__play-label" aria-live="polite">
          {waiting ? t('test.ear.wait') : t('test.ear.replay')}
        </span>
      </div>
    )
  }

  const itemLabel = (key) => {
    const [part, id] = key.split('-')
    if (part === 'note') return t('test.ear.note', { name: noteName(Number(id)) })
    if (part === 'interval') return t('test.ear.interval', { name: t(`ear.interval.names.${id}`) })
    return t('test.ear.chord', { name: t(`ear.chord.names.${id}`) })
  }

  return (
    <ProficiencyTest
      skill="ear"
      questions={questions}
      renderStage={renderStage}
      present={present}
      keyFor={keyFor}
      itemLabel={itemLabel}
      onExit={onExit}
    />
  )
}
