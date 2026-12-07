import { playNotes } from '../../audio/referenceTone.js'
import { useI18n } from '../../i18n/I18nContext.jsx'
import { INTERVAL_DIRECTIONS, INTERVAL_ORDER, intervalNotes, INTERVALS, START_COUNT } from '../../music/ear.js'
import EarQuiz from './EarQuiz.jsx'
import { numberKey } from './noteNames.js'

// Intervalos: o violão toca duas notas e a pessoa diz a distância entre elas (2ª menor, 5ª justa…).
// É a base para tirar música de ouvido. As duas notas podem vir subindo, descendo ou juntas.
const PRESETS = [
  { id: 'basic', items: [4, 7, 12] },
  { id: 'upToFifth', items: [1, 2, 3, 4, 5, 6, 7] },
  { id: 'all', items: INTERVALS },
]

export default function Intervals({ settings, update, autoStart, onStart }) {
  const { t } = useI18n()
  const { direction } = settings

  const label = (n) => ({
    name: t(`ear.interval.short.${n}`),
    alt: n === 1 ? t('ear.interval.fret') : t('ear.interval.frets', { n }),
    full: t(`ear.interval.names.${n}`),
  })

  // Errou: o intervalo que respondeu e depois o certo, saindo da mesma nota (um silêncio entre os dois)
  const compare = (q, chosen) => {
    const mine = intervalNotes(chosen, q.dir, Math.random, q.low).notes
    playNotes([...mine, [], ...q.notes], { gap: 0.9, length: 1.8 })
  }

  // Intervalo novo: subindo e depois junto, a partir do Dó
  const hearNew = (n) => {
    const up = intervalNotes(n, 'up', Math.random, 48).notes
    playNotes([...up, [], [up]], { gap: 0.9, length: 2 })
  }

  return (
    <>
      <div className="ear__setup">
        <div className="fbt__modes ear__seg-wrap" role="group" aria-label={t('ear.interval.directionLabel')}>
          {INTERVAL_DIRECTIONS.map((d) => (
            <button key={d} type="button" className="fbt__chip" aria-pressed={direction === d} onClick={() => update({ direction: d })}>
              {t(`ear.interval.directions.${d}`)}
            </button>
          ))}
        </div>
      </div>

      <EarQuiz
        prefix="interval"
        track="interval"
        order={INTERVAL_ORDER}
        start={START_COUNT}
        allItems={INTERVALS}
        label={label}
        wordy
        makeQuestion={(n) => ({ item: n, ...intervalNotes(n, direction) })}
        playQuestion={(q) => playNotes(q.notes, { gap: 1, length: 2 })}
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
