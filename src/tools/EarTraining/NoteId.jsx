import { playNotes } from '../../audio/referenceTone.js'
import { EAR_TOOL } from '../../config.js'
import { useI18n } from '../../i18n/I18nContext.jsx'
import { EAR_ORDER, EAR_RANGE, pickHeight, START_COUNT } from '../../music/ear.js'
import { EAR_MODES } from '../../progress/earProgress.js'
import EarQuiz from './EarQuiz.jsx'
import { noteLabel, NOTE_PRESETS, PCS, letterToPc } from './noteNames.js'

// "Que nota é essa?": o violão toca uma nota e a pessoa diz qual é.
// - Com referência: um Dó toca antes, e a pessoa compara (ouvido relativo, o que os músicos mais usam).
// - Sem referência: só a nota (ouvido absoluto, bem mais difícil).
export default function NoteId({ settings, update, autoStart, onStart }) {
  const { t } = useI18n()
  const { mode } = settings
  const withRef = mode === 'reference'

  const playQuestion = (q) =>
    playNotes(withRef ? [EAR_TOOL.referenceMidi, q.midi] : [q.midi], {
      gap: EAR_TOOL.gapSeconds,
      length: EAR_TOOL.noteSeconds,
    })

  // Errou: ouve a nota que respondeu (na altura mais perto) e depois a certa
  const compare = (q, chosen) => {
    let diff = (((chosen - q.midi) % 12) + 12) % 12
    if (diff > 6) diff -= 12
    playNotes([q.midi + diff, q.midi], { gap: 1.2, length: 1.8 })
  }

  // A nota nova em duas alturas (com o Dó antes, no modo com referência)
  const hearNew = (pc) => {
    const heights = [48, 60].map((c) => c + pc).filter((m) => m >= EAR_RANGE.low && m <= EAR_RANGE.high)
    playNotes(withRef ? [EAR_TOOL.referenceMidi, ...heights] : heights, { gap: 1.1, length: 1.8 })
  }

  return (
    <>
      <div className="ear__setup">
        <div className="fbt__modes seg" role="group" aria-label={t('ear.note.modeLabel')}>
          {EAR_MODES.map((m) => (
            <button key={m} type="button" className="fbt__chip" aria-pressed={mode === m} onClick={() => update({ mode: m })}>
              {t(m === 'reference' ? 'ear.note.modeReference' : 'ear.note.modePure')}
            </button>
          ))}
        </div>
        <p className="ear__muted">{t(withRef ? 'ear.note.modeReferenceHint' : 'ear.note.modePureHint')}</p>
      </div>

      {/* Trocar o modo recomeça o exercício (key), porque cada modo tem o seu progresso */}
      <EarQuiz
        key={mode}
        prefix="note"
        track={mode}
        order={EAR_ORDER}
        start={START_COUNT}
        allItems={PCS}
        label={noteLabel}
        makeQuestion={(pc) => ({ item: pc, midi: pickHeight(pc) })}
        playQuestion={playQuestion}
        compare={compare}
        hearNew={hearNew}
        keyToItem={letterToPc}
        settings={settings}
        update={update}
        presets={NOTE_PRESETS}
        autoStart={autoStart}
        onStart={onStart}
      />
    </>
  )
}
