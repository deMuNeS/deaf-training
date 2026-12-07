import { useEffect, useRef, useState } from 'react'
import { playNotes, stopNotes } from '../../audio/referenceTone.js'
import FretboardView from '../../components/FretboardView.jsx'
import Icon from '../../components/Icon.jsx'
import { CHORD_TOOL } from '../../config.js'
import useMediaQuery from '../../hooks/useMediaQuery.js'
import { useI18n } from '../../i18n/I18nContext.jsx'
import { chordVoicings, voicingMidis } from '../../music/chords.js'
import { STANDARD_GUITAR } from '../../music/fretboard.js'
import { ROOT_NAMES } from '../../music/scales.js'
import { chordSymbol, fretsFor } from './chordLabels.js'

// Dicionário no modo iniciante: os 8 primeiros acordes como botões, o desenho aberto com os dedos,
// e ouvir. Sem teoria (graus, fórmula, outros desenhos): isso fica no modo avançado.

const OPEN = STANDARD_GUITAR
const STRING_LABELS = ['E', 'A', 'D', 'G', 'B', 'E']
const TIPS = ['t1', 't2', 't3', 't4']

export default function SimpleDictionary({ settings, update }) {
  const { t } = useI18n()
  const { root, type, leftHanded } = settings
  const [pluck, setPluck] = useState(null)
  const [loadError, setLoadError] = useState(false)
  const vertical = useMediaQuery('(max-width: 599px)')
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      stopNotes()
    }
  }, [])

  // Sempre o primeiro desenho: o aberto, quando o acorde tem um
  const voicing = chordVoicings(root, type)[0]
  const nameOf = (pc, kind) =>
    t('chords.simple.chordName', { note: t(`chords.simple.notes.${ROOT_NAMES[pc][0]}`), kind: t(`chords.simple.kinds.${kind}`) })
  const known = type in { maj: 1, min: 1, dom7: 1 }

  // Bolinhas: o número do dedo (corda solta fica sem número), todas da mesma cor
  const marks = voicing.frets.flatMap((fret, string) =>
    fret === null ? [] : [{ string, fret, tone: 'note', text: voicing.fingers[string] ? String(voicing.fingers[string]) : null }],
  )
  const muted = voicing.frets.flatMap((f, s) => (f === null ? [s] : []))
  const played = voicing.frets.flatMap((f, s) => (f === null ? [] : [s]))

  async function listen(slow) {
    setLoadError(false)
    const midis = voicingMidis(voicing)
    const gap = slow ? CHORD_TOOL.arpeggio : 0
    const at = await playNotes(slow ? midis : [midis], { gap, length: 2.6, strum: CHORD_TOOL.strum })
    if (!mounted.current) return
    if (at === null) return setLoadError(true)
    setPluck({ strings: played, at: performance.now(), tone: 'play', gap: (slow ? gap : CHORD_TOOL.strum) * 1000 })
  }

  return (
    <>
      <div className="chs__pick" role="group" aria-labelledby="chs-pick">
        <span id="chs-pick" className="chp__label">
          {t('chords.simple.pick')}
        </span>
        <div className="chs__chords">
          {CHORD_TOOL.easyChords.map(([pc, kind]) => (
            <button
              key={`${pc}${kind}`}
              type="button"
              className="chp__chord"
              aria-pressed={root === pc && type === kind}
              aria-label={nameOf(pc, kind)}
              onClick={() => update({ root: pc, type: kind, voicing: 0, view: 'shape' })}
            >
              <span className="chp__symbol">{chordSymbol(t, pc, kind)}</span>
              <span className="chp__roman">{nameOf(pc, kind)}</span>
            </button>
          ))}
        </div>
        <p className="scl__hint">{t('chords.simple.letters')}</p>
      </div>

      <div className="scl__board chd__board">
        <div className="chp__now">
          <span className="chd__symbol">{chordSymbol(t, root, type)}</span>
          {known && <span className="chp__next">{nameOf(root, type)}</span>}
        </div>
        <FretboardView
          openNotes={OPEN}
          frets={vertical ? fretsFor([voicing]) : 12}
          vertical={vertical}
          leftHanded={leftHanded}
          stringLabels={STRING_LABELS}
          marks={marks}
          barres={voicing.barres}
          muted={muted}
          pluck={pluck}
          label={t('chords.boardLabel', { chord: chordSymbol(t, root, type) })}
        />
      </div>

      <div className="scl__under">
        <ul className="chs__legend">
          <li>{t('chords.simple.legendFingers')}</li>
          <li>{t('chords.simple.legendOpen')}</li>
          <li>{t('chords.simple.legendMuted')}</li>
        </ul>
        <label className="scl__toggle">
          <input type="checkbox" checked={leftHanded} onChange={(e) => update({ leftHanded: e.target.checked })} />
          {t('chords.leftHanded')}
        </label>
      </div>

      <div className="scl__actions chq__actions">
        <button type="button" className="btn btn--primary" onClick={() => listen(false)}>
          <Icon name="sound" size={20} />
          {t('chords.simple.listen')}
        </button>
        <button type="button" className="btn btn--ghost" onClick={() => listen(true)}>
          <Icon name="sound" size={20} />
          {t('chords.simple.listenSlow')}
        </button>
      </div>
      {known && <p className="chs__about">{t(`chords.simple.about.${type}`)}</p>}
      {loadError && (
        <p className="scl__error" role="alert">
          {t('chords.loadError')}
        </p>
      )}

      <details className="scl__tips">
        <summary>{t('chords.howTo')}</summary>
        <ol>
          {TIPS.map((id) => (
            <li key={id}>{t(`chords.simple.tips.${id}`)}</li>
          ))}
        </ol>
      </details>
      <p className="scl__hint">{t('chords.simple.more')}</p>
    </>
  )
}
