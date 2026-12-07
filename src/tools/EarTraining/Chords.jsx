import { playNotes } from '../../audio/referenceTone.js'
import { useI18n } from '../../i18n/I18nContext.jsx'
import { CHORD_ORDER, CHORD_START, chordNotes, pickRoot } from '../../music/ear.js'
import EarQuiz from './EarQuiz.jsx'
import { numberKey } from './noteNames.js'

// Tipo de acorde: o violão toca um acorde e a pessoa diz se é maior, menor, diminuto…
// Batida: as notas juntas (como nas músicas). Arpejo: nota por nota e depois juntas.
const STYLES = ['strum', 'arpeggio']
// Fórmula de cada acorde (graus da escala maior), mostrada embaixo do nome no botão
const FORMULAS = {
  maj: '1 3 5',
  min: '1 ♭3 5',
  dim: '1 ♭3 ♭5',
  aug: '1 3 ♯5',
  sus4: '1 4 5',
  sus2: '1 2 5',
  dom7: '1 3 5 ♭7',
  maj7: '1 3 5 7',
  min7: '1 ♭3 5 ♭7',
}
const PRESETS = [
  { id: 'triads', items: ['maj', 'min', 'dim', 'aug'] },
  { id: 'sevenths', items: ['dom7', 'maj7', 'min7'] },
  { id: 'all', items: CHORD_ORDER },
]
const ARPEGGIO_GAP = 0.45

export default function Chords({ settings, update, autoStart, onStart }) {
  const { t } = useI18n()
  const { style } = settings

  const label = (id) => ({ name: t(`ear.chord.short.${id}`), alt: FORMULAS[id], full: t(`ear.chord.names.${id}`) })

  // Arpejo: cada nota e depois o acorde inteiro
  const sequence = (notes, arpeggio) => (arpeggio ? [...notes, notes] : [notes])
  const playChord = (notes, arpeggio) =>
    playNotes(sequence(notes, arpeggio), { gap: arpeggio ? ARPEGGIO_GAP : 1, length: 2.5 })

  // Errou: o acorde que respondeu e depois o certo, na mesma tônica (sempre em batida, para comparar rápido)
  const compare = (q, chosen) =>
    playNotes([chordNotes(chosen, q.root), [], chordNotes(q.item, q.root)], { gap: 1.1, length: 2.5 })

  const hearNew = (id) => playChord(chordNotes(id, 48), true)

  return (
    <>
      <div className="ear__setup">
        <div className="fbt__modes seg" role="group" aria-label={t('ear.chord.styleLabel')}>
          {STYLES.map((s) => (
            <button key={s} type="button" className="fbt__chip" aria-pressed={style === s} onClick={() => update({ style: s })}>
              {t(`ear.chord.styles.${s}`)}
            </button>
          ))}
        </div>
      </div>

      <EarQuiz
        prefix="chord"
        track="chord"
        order={CHORD_ORDER}
        start={CHORD_START}
        allItems={CHORD_ORDER}
        label={label}
        wordy
        makeQuestion={(id) => {
          const root = pickRoot()
          return { item: id, root, notes: chordNotes(id, root) }
        }}
        playQuestion={(q) => playChord(q.notes, style === 'arpeggio')}
        compare={compare}
        hearNew={hearNew}
        keyToItem={numberKey}
        settings={settings}
        update={update}
        presets={PRESETS}
        autoStart={autoStart}
        onStart={onStart}
      />
    </>
  )
}
