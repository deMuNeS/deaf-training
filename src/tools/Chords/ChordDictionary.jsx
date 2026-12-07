import { useEffect, useMemo, useRef, useState } from 'react'
import { playNotes, stopNotes } from '../../audio/referenceTone.js'
import FretboardView from '../../components/FretboardView.jsx'
import Icon from '../../components/Icon.jsx'
import { CHORD_TOOL } from '../../config.js'
import useMediaQuery from '../../hooks/useMediaQuery.js'
import useShortcuts from '../../hooks/useShortcuts.js'
import { useI18n } from '../../i18n/I18nContext.jsx'
import {
  CHORD_GROUPS,
  CHORD_TYPES,
  chordPitchClasses,
  chordVoicings,
  spellChord,
  voicingMidis,
  voicingPosition,
} from '../../music/chords.js'
import { midiAt, STANDARD_GUITAR } from '../../music/fretboard.js'
import { ROOT_NAMES } from '../../music/scales.js'
import { chordSymbol, chordTitle, pretty, prettyDegree } from './chordLabels.js'

// Dicionário de acordes: escolha a tônica e o tipo e veja cada desenho no braço (dedos, pestana e cordas
// abafadas), ou todas as notas do acorde no braço todo. Ouve em batida ou arpejo, com as cordas vibrando.

const OPEN = STANDARD_GUITAR
const STRING_LABELS = ['E', 'A', 'D', 'G', 'B', 'E']
const ROOTS = Array.from({ length: 12 }, (_, pc) => pc)
const TIPS = ['t1', 't2', 't3', 't4', 't5', 't6']
const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1)

export default function ChordDictionary({ settings, update }) {
  const { t } = useI18n()
  const { root, type, view, labels, leftHanded } = settings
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

  // ---------- O acorde ----------
  const { steps, degrees } = CHORD_TYPES[type]
  const names = spellChord(ROOT_NAMES[root], type)
  const pcs = chordPitchClasses(root, type)
  const symbol = chordSymbol(t, root, type)
  const title = chordTitle(t, root, type)
  const nameOfPc = (pc) => pretty(names[pcs.indexOf(pc)])
  const degreeOfPc = (pc) => prettyDegree(degrees[pcs.indexOf(pc)])

  const voicings = useMemo(() => chordVoicings(root, type), [root, type])
  const index = Math.min(settings.voicing, voicings.length - 1)
  const voicing = voicings[index]
  const all = view === 'all'
  const frets = CHORD_TOOL.frets

  // Trocar a tônica ou o tipo: fica no mesmo desenho (de Lá, de Mi…) se o acorde novo tiver um
  function changeChord(changes) {
    const next = { root, type, ...changes }
    const list = chordVoicings(next.root, next.type)
    const same = list.findIndex((v) => v.shape === voicing.shape)
    update({ ...changes, voicing: Math.max(0, same) })
  }

  // ---------- No braço ----------
  const textOf = (pc, finger) =>
    labels === 'degrees' ? degreeOfPc(pc) : labels === 'fingers' && !all ? (finger ? String(finger) : null) : nameOfPc(pc)

  const marks = all
    ? OPEN.flatMap((_, string) =>
        Array.from({ length: frets + 1 }, (_, fret) => ({ string, fret, pc: midiAt(OPEN, string, fret) % 12 }))
          .filter((c) => pcs.includes(c.pc))
          .map((c) => ({ string: c.string, fret: c.fret, tone: c.pc === root ? 'root' : 'note', text: textOf(c.pc) })),
      )
    : voicing.frets.flatMap((fret, string) => {
        if (fret === null) return []
        const pc = midiAt(OPEN, string, fret) % 12
        return [{ string, fret, tone: pc === root ? 'root' : 'note', text: textOf(pc, voicing.fingers[string]) }]
      })
  const muted = all ? [] : voicing.frets.flatMap((f, s) => (f === null ? [s] : []))
  const barres = all ? [] : voicing.barres
  const played = voicing.frets.flatMap((f, s) => (f === null ? [] : [s])) // cordas tocadas, da grave para a aguda

  // ---------- Som ----------
  async function listen(kind) {
    setLoadError(false)
    const midis = voicingMidis(voicing)
    const arpeggio = kind === 'arpeggio'
    const gap = arpeggio ? CHORD_TOOL.arpeggio : 0
    const at = await playNotes(arpeggio ? midis : [midis], { gap, length: 2.6, strum: CHORD_TOOL.strum })
    if (!mounted.current) return
    if (at === null) return setLoadError(true)
    setPluck({ strings: played, at: performance.now(), tone: 'play', gap: (arpeggio ? gap : CHORD_TOOL.strum) * 1000 })
  }

  // Clicar numa nota da lista: ouve essa nota, na altura em que ela aparece no desenho (ou perto do Dó central)
  function hearNote(pc) {
    const midi = voicingMidis(voicing).find((m) => m % 12 === pc) ?? 48 + pc
    playNotes([midi], { length: 1.6 }).then((at) => mounted.current && at === null && setLoadError(true))
  }

  // Teclado: Espaço = batida, A = arpejo, ← → = desenho, ↑ ↓ = tônica
  useShortcuts((e) => {
    const key = e.key.toLowerCase()
    if (key === ' ') listen('strum')
    else if (key === 'a') listen('arpeggio')
    else if (key === 'arrowleft' || key === 'arrowright') {
      if (all) {
        if (key === 'arrowright') update({ view: 'shape', voicing: 0 })
        return true
      }
      const next = index + (key === 'arrowright' ? 1 : -1)
      if (next < 0) update({ view: 'all' })
      else if (next < voicings.length) update({ voicing: next })
    } else if (key === 'arrowup' || key === 'arrowdown') changeChord({ root: (root + (key === 'arrowup' ? 1 : 11)) % 12 })
    else return false
    return true
  })

  const shapeName = (v) => t(`chords.shapes.${v.shape}`)
  const rootFret = !all && voicing.shape !== 'open' ? voicing.frets.find((f) => f !== null) : null
  const rootString = voicing.frets.findIndex((f) => f !== null)
  const mainBarre = voicing.barres.reduce((wide, b) => (!wide || b.to - b.from > wide.to - wide.from ? b : wide), null)

  return (
    <>
      <div className="scl__controls">
        <label className="scl__field">
          <span>{t('chords.root')}</span>
          <select value={root} onChange={(e) => changeChord({ root: Number(e.target.value) })}>
            {ROOTS.map((pc) => (
              <option key={pc} value={pc}>
                {pretty(ROOT_NAMES[pc])}
              </option>
            ))}
          </select>
        </label>
        <label className="scl__field scl__field--scale">
          <span>{t('chords.type')}</span>
          <select value={type} onChange={(e) => changeChord({ type: e.target.value })}>
            {CHORD_GROUPS.map((group) => (
              <optgroup key={group.id} label={t(`chords.groups.${group.id}`)}>
                {group.types.map((id) => (
                  <option key={id} value={id}>
                    {chordSymbol(t, root, id)} ({t(`chords.types.${id}`)})
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <div className="scl__field">
          <span id="chd-show">{t('chords.show')}</span>
          <div className="scl__seg seg" role="group" aria-labelledby="chd-show">
            {['notes', 'degrees', 'fingers'].map((value) => (
              <button
                key={value}
                type="button"
                className="scl__chip"
                aria-pressed={labels === value}
                disabled={value === 'fingers' && all}
                onClick={() => update({ labels: value })}
              >
                {t(`chords.show${capitalize(value)}`)}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="scl__positions chd__shapes">
        <span id="chd-shape">{t('chords.shape')}</span>
        <div className="scl__seg chd__shape-list" role="group" aria-labelledby="chd-shape">
          <button type="button" className="scl__chip" aria-pressed={all} onClick={() => update({ view: 'all' })}>
            {t('chords.all')}
          </button>
          {voicings.map((v, i) => (
            <button
              key={v.frets.join()}
              type="button"
              className="scl__chip chd__shape"
              aria-pressed={!all && index === i}
              aria-label={t('chords.shapeN', { n: i + 1, name: shapeName(v) })}
              onClick={() => update({ view: 'shape', voicing: i })}
            >
              <span>{t(`chords.shapeShort.${v.shape}`)}</span>
              {v.shape !== 'open' && <small>{voicingPosition(v)}</small>}
            </button>
          ))}
        </div>
      </div>

      <div className="scl__board chd__board">
        <span className="chd__symbol" aria-hidden="true">
          {symbol}
        </span>
        <FretboardView
          openNotes={OPEN}
          frets={frets}
          vertical={vertical}
          leftHanded={leftHanded}
          stringLabels={STRING_LABELS}
          marks={marks}
          barres={barres}
          muted={muted}
          pluck={pluck}
          label={t('chords.boardLabel', { chord: title })}
        />
      </div>

      <div className="scl__under">
        <p className="scl__where">
          {all && t('chords.whereAll', { chord: symbol, frets })}
          {!all && voicing.shape === 'open' && t('chords.whereOpen')}
          {!all &&
            voicing.shape !== 'open' &&
            t('chords.whereMovable', { shape: shapeName(voicing), string: 6 - rootString, fret: rootFret })}
          {!all && mainBarre && (
            <> {t('chords.whereBarre', { fret: mainBarre.fret, finger: t(`chords.fingerNames.${mainBarre.finger}`) })}</>
          )}
        </p>
        <ul className="scl__legend" aria-hidden="true">
          <li data-tone="root">{t('chords.legendRoot')}</li>
          <li data-tone="note">{t('chords.legendNote')}</li>
          {barres.length > 0 && <li data-tone="barre">{t('chords.legendBarre')}</li>}
          {muted.length > 0 && <li data-tone="muted">{t('chords.legendMuted')}</li>}
        </ul>
        <label className="scl__toggle">
          <input type="checkbox" checked={leftHanded} onChange={(e) => update({ leftHanded: e.target.checked })} />
          {t('chords.leftHanded')}
        </label>
      </div>
      {labels === 'fingers' && !all && <p className="scl__hint chd__fingers">{t('chords.fingersHint')}</p>}

      <div className="scl__panels">
        <section className="scl__panel" aria-labelledby="chd-about">
          <h2 id="chd-about" className="scl__panel-title">
            <span className="chd__panel-symbol">{symbol}</span> {capitalize(title)}
          </h2>
          <ol className="scl__notes">
            {pcs.map((pc, i) => (
              <li key={pc}>
                <button
                  type="button"
                  className="scl__note"
                  data-tone={i === 0 ? 'root' : 'note'}
                  onClick={() => hearNote(pc)}
                  aria-label={t('chords.hearNote', { note: pretty(names[i]), degree: prettyDegree(degrees[i]) })}
                >
                  <span className="scl__note-name">{pretty(names[i])}</span>
                  <span className="scl__note-degree">{prettyDegree(degrees[i])}</span>
                </button>
              </li>
            ))}
          </ol>
          <p className="scl__formula">
            <span className="scl__label">{t('chords.formula')}</span>
            <span className="scl__steps">
              {degrees.map((d, i) => (
                <span key={i}>{prettyDegree(d)}</span>
              ))}
            </span>
          </p>
          <p className="scl__hint">{t('chords.formulaHint')}</p>
          <p className="scl__text">{t(`chords.about.${type}`)}</p>
        </section>

        <section className="scl__panel scl__train" aria-labelledby="chd-listen">
          <h2 id="chd-listen" className="scl__panel-title">
            {t('chords.listenTitle')}
          </h2>
          <p className="scl__hint">{t('chords.listenHint')}</p>
          <div className="scl__actions">
            <button type="button" className="btn btn--primary" onClick={() => listen('strum')}>
              <Icon name="sound" size={20} />
              {t('chords.strum')}
            </button>
            <button type="button" className="btn btn--ghost" onClick={() => listen('arpeggio')}>
              <Icon name="sound" size={20} />
              {t('chords.arpeggio')}
            </button>
          </div>
          {loadError && (
            <p className="scl__error" role="alert">
              {t('chords.loadError')}
            </p>
          )}
          <p className="scl__hint scl__keys">{t('chords.shortcuts')}</p>
        </section>
      </div>

      <details className="scl__tips">
        <summary>{t('chords.howTo')}</summary>
        <ol>
          {TIPS.map((id) => (
            <li key={id}>{t(`chords.tips.${id}`)}</li>
          ))}
        </ol>
      </details>
    </>
  )
}
