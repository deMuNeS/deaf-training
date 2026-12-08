import { useEffect, useState } from 'react'
import { playNotes, stopNotes } from '../../audio/referenceTone.js'
import FretboardView from '../../components/FretboardView.jsx'
import Icon from '../../components/Icon.jsx'
import useMediaQuery from '../../hooks/useMediaQuery.js'
import { useI18n } from '../../i18n/I18nContext.jsx'
import { midiAt, STANDARD_GUITAR } from '../../music/fretboard.js'
import { noteToMidi } from '../../music/notes.js'
import { ROOT_NAMES } from '../../music/scales.js'
import { pcOfName, spellInterval } from '../../music/theory.js'
import { pretty } from '../Chords/chordLabels.js'

// Intervalos: a tabela dos 12 (nome, semitons, exemplo a partir da nota escolhida, som)
// e o desenho de cada um no braço, a partir da tônica na 6ª e na 5ª corda.

const SIZES = Array.from({ length: 12 }, (_, i) => i + 1)
const ROOT_STRINGS = [0, 1] // a tônica na 6ª e na 5ª corda

// Onde fica a outra nota do intervalo perto de cada tônica (mesma corda ou até duas acima, numa mão)
function intervalMarks(rootPc, n, shortName) {
  const marks = []
  for (const string of ROOT_STRINGS) {
    const fret = (rootPc - (midiAt(STANDARD_GUITAR, string, 0) % 12) + 12) % 12 || 12
    const root = midiAt(STANDARD_GUITAR, string, fret)
    marks.push({ string, fret, tone: 'root', text: '1' })
    for (let s = string; s <= Math.min(string + 2, 5); s++) {
      for (let f = Math.max(0, fret - 3); f <= Math.min(12, fret + 4); f++) {
        if (midiAt(STANDARD_GUITAR, s, f) - root === n) marks.push({ string: s, fret: f, tone: 'note', text: shortName })
      }
    }
  }
  // Sem repetir a mesma casa (a tônica da 5ª corda pode cair num desenho da 6ª)
  return marks.filter((m, i) => marks.findIndex((x) => x.string === m.string && x.fret === m.fret) === i)
}

export default function TheoryIntervals() {
  const { t } = useI18n()
  const vertical = useMediaQuery('(max-width: 599px)')
  const [root, setRoot] = useState('C')
  const [size, setSize] = useState(4)
  useEffect(() => () => stopNotes(), [])

  const low = noteToMidi(`${root}3`)
  const hear = (n) => playNotes([low, low + n, [low, low + n]], { gap: 0.8, length: 1.8 })
  const marks = intervalMarks(pcOfName(root), size, t(`ear.interval.short.${size}`))

  return (
    <div className="thy__section">
      <p className="scl__intro">{t('theory.intervals.intro')}</p>

      <label className="scl__field thi__root">
        <span>{t('theory.intervals.from')}</span>
        <select value={root} onChange={(e) => setRoot(e.target.value)}>
          {ROOT_NAMES.map((name) => (
            <option key={name} value={name}>
              {pretty(name)}
            </option>
          ))}
        </select>
      </label>

      <div className="thi__layout">
        <table className="thi__table">
          <caption className="sr-only">{t('theory.intervals.tableLabel')}</caption>
          <thead>
            <tr>
              <th scope="col">{t('theory.intervals.name')}</th>
              <th scope="col">{t('theory.intervals.semitones')}</th>
              <th scope="col">{t('theory.intervals.example')}</th>
              <th scope="col">
                <span className="sr-only">{t('theory.practice.hear')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {SIZES.map((n) => (
              <tr key={n} data-selected={n === size || undefined}>
                <th scope="row">
                  <button type="button" className="thi__pick" aria-pressed={n === size} onClick={() => setSize(n)}>
                    {t(`ear.interval.names.${n}`)}
                  </button>
                </th>
                <td>{n}</td>
                <td>
                  {pretty(root)} → {pretty(spellInterval(root, n))}
                </td>
                <td>
                  <button
                    type="button"
                    className="thi__hear"
                    onClick={() => hear(n)}
                    aria-label={t('theory.intervals.hearOne', { name: t(`ear.interval.names.${n}`) })}
                  >
                    <Icon name="sound" size={18} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <figure className="thi__board">
          <FretboardView
            openNotes={STANDARD_GUITAR}
            frets={12}
            vertical={vertical}
            marks={marks}
            label={t('theory.intervals.boardLabel', { name: t(`ear.interval.names.${size}`), root: pretty(root) })}
          />
          <figcaption className="scl__hint">{t('theory.intervals.boardHint', { name: t(`ear.interval.names.${size}`) })}</figcaption>
        </figure>
      </div>
    </div>
  )
}
