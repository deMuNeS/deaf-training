import { useEffect, useRef, useState } from 'react'
import FretboardView from '../../components/FretboardView.jsx'
import { FRETBOARD, STORAGE_KEYS } from '../../config.js'
import { useI18n } from '../../i18n/I18nContext.jsx'
import { midiAt, NATURAL_PCS, pcOf, STANDARD_GUITAR } from '../../music/fretboard.js'
import { noteMap, tipCells, TIPS } from '../../music/fretboardTips.js'
import { FLAT_NAMES, SHARP_NAMES } from '../../music/notes.js'
import { scrollToElement } from '../../scroll/smoothScroll.js'

// Mapa das notas no braço: a pessoa escolhe quais notas e cordas aparecem, e cada dica
// para decorar mostra o seu desenho no mesmo braço (src/music/fretboardTips.js).
const OPEN = STANDARD_GUITAR
const ALL_PCS = Array.from({ length: 12 }, (_, pc) => pc)
const ALL_STRINGS = OPEN.map((_, i) => i)
const pretty = (name) => name.replace('#', '♯').replace(/^([A-G])b/, '$1♭')

function readMap() {
  let saved = {}
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.fretboardMap)) ?? {}
  } catch {
    saved = {}
  }
  const d = FRETBOARD.mapDefaults
  const list = (value, all, fallback) => (Array.isArray(value) ? value.filter((v) => all.includes(v)) : fallback)
  return {
    pcs: list(saved.pcs, ALL_PCS, d.naturalsOnly ? NATURAL_PCS : ALL_PCS),
    strings: list(saved.strings, ALL_STRINGS, ALL_STRINGS),
    maxFret: FRETBOARD.ranges.includes(saved.maxFret) ? saved.maxFret : d.maxFret,
    flats: Boolean(saved.flats),
  }
}

export default function FretboardMap({ tabs, vertical, leftHanded, setLeftHanded }) {
  const { t } = useI18n()
  const [map, setMap] = useState(readMap)
  const [tip, setTip] = useState(null) // dica com o desenho no braço (ou null = mapa)
  const boardRef = useRef(null)
  const { pcs, strings, maxFret, flats } = map

  const update = (changes) => setMap((m) => ({ ...m, ...changes }))
  useEffect(() => {
    try {
      // junta com o que já está salvo (a parte aberta, Mapa ou Treinar, fica no mesmo lugar)
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.fretboardMap)) ?? {}
      localStorage.setItem(STORAGE_KEYS.fretboardMap, JSON.stringify({ ...saved, ...map }))
    } catch {
      // sem problema: só não fica salvo
    }
  }, [map])

  const nameOf = (pc) => pretty((flats ? FLAT_NAMES : SHARP_NAMES)[pc])
  const toggle = (list, value) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value].sort((a, b) => a - b))
  const stringNumber = (s) => OPEN.length - s // índice 0 (Mi grave) = 6ª corda
  const openName = (s) => nameOf(pcOf(midiAt(OPEN, s, 0)))

  // No mapa, cada nota escolhida aparece com o nome; numa dica, a nota de partida em âmbar e o destino em ciano
  const frets = tip ? 12 : maxFret
  const marks = tip
    ? tipCells(OPEN, tip).map((c) => ({ string: c.string, fret: c.fret, tone: c.role === 'start' ? 'root' : 'note', text: nameOf(c.pc) }))
    : noteMap(OPEN, maxFret, pcs, strings).map((c) => ({ string: c.string, fret: c.fret, tone: 'note', text: nameOf(c.pc) }))

  const showTip = (id) => {
    setTip(id === tip ? null : id)
    const header = document.querySelector('.header')?.offsetHeight ?? 0
    if (boardRef.current && id !== tip) scrollToElement(boardRef.current, -(header + 16))
  }

  return (
    <section className="container fbt fbm">
      <header className="fbt__head">
        <div>
          <h1 className="fbt__title">{t('tools.fretboard.name')}</h1>
          <p className="fbt__intro">{t('fretboard.map.intro')}</p>
        </div>
      </header>
      {tabs}

      <div className="fbt__board" ref={boardRef}>
        <FretboardView
          openNotes={OPEN}
          frets={frets}
          vertical={vertical}
          leftHanded={leftHanded}
          stringLabels={OPEN.map((_, s) => openName(s))}
          marks={marks}
          label={t('fretboard.map.boardLabel', { count: marks.length })}
        />
      </div>

      {tip ? (
        <div className="fbm__tipbar" role="status">
          <p>
            <strong>{t(`fretboard.map.tips.${tip}.title`)}</strong> {t(`fretboard.map.tips.${tip}.text`)}
          </p>
          <button type="button" className="btn btn--ghost" onClick={() => setTip(null)}>
            {t('fretboard.map.backToMap')}
          </button>
        </div>
      ) : (
        <div className="fbm__controls">
          {marks.length === 0 && <p className="fbm__empty">{t('fretboard.map.empty')}</p>}
          <div className="fbm__group">
            <p className="fbm__label" id="fbm-notes">
              {t('fretboard.map.notesLabel')}
            </p>
            <div className="fbm__chips" role="group" aria-labelledby="fbm-notes">
              {ALL_PCS.map((pc) => (
                <button key={pc} type="button" className="fbt__chip fbm__chip" aria-pressed={pcs.includes(pc)} onClick={() => update({ pcs: toggle(pcs, pc) })}>
                  {nameOf(pc)}
                </button>
              ))}
            </div>
            <div className="fbm__quick">
              <button type="button" className="fbm__link" onClick={() => update({ pcs: ALL_PCS })}>
                {t('fretboard.map.all')}
              </button>
              <button type="button" className="fbm__link" onClick={() => update({ pcs: NATURAL_PCS })}>
                {t('fretboard.map.naturals')}
              </button>
              <button type="button" className="fbm__link" onClick={() => update({ pcs: [] })}>
                {t('fretboard.map.none')}
              </button>
            </div>
          </div>

          <div className="fbm__group">
            <p className="fbm__label" id="fbm-strings">
              {t('fretboard.map.stringsLabel')}
            </p>
            <div className="fbm__chips" role="group" aria-labelledby="fbm-strings">
              {[...ALL_STRINGS].reverse().map((s) => (
                <button
                  key={s}
                  type="button"
                  className="fbt__chip fbm__chip"
                  aria-pressed={strings.includes(s)}
                  aria-label={t('fretboard.map.stringName', { n: stringNumber(s), open: openName(s) })}
                  onClick={() => update({ strings: toggle(strings, s) })}
                >
                  {t('fretboard.map.string', { n: stringNumber(s) })}
                  <span className="fbm__chip-sub" aria-hidden="true">
                    {openName(s)}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="fbt__options">
            <div className="fbt__range seg" role="group" aria-label={t('fretboard.rangeLabel')}>
              <span aria-hidden="true">{t('fretboard.rangeLabel')}</span>
              {FRETBOARD.ranges.map((r) => (
                <button key={r} type="button" className="fbt__chip" aria-pressed={maxFret === r} onClick={() => update({ maxFret: r })}>
                  {t('fretboard.range', { n: r })}
                </button>
              ))}
            </div>
            <label className="fbt__toggle">
              <input type="checkbox" checked={flats} onChange={(e) => update({ flats: e.target.checked })} />
              {t('fretboard.map.flats')}
            </label>
            <label className="fbt__toggle">
              <input type="checkbox" checked={leftHanded} onChange={(e) => setLeftHanded(e.target.checked)} />
              {t('fretboard.leftHanded')}
            </label>
          </div>
        </div>
      )}

      <section className="fbm__tips" aria-labelledby="fbm-tips">
        <h2 className="fbm__tips-title" id="fbm-tips">
          {t('fretboard.map.tipsTitle')}
        </h2>
        <ul className="fbm__tip-list">
          {TIPS.map((id) => (
            <li key={id} className="fbm__tip" data-active={tip === id || undefined}>
              <h3 className="fbm__tip-name">{t(`fretboard.map.tips.${id}.title`)}</h3>
              <p className="fbm__tip-text">{t(`fretboard.map.tips.${id}.text`)}</p>
              <button type="button" className="fbm__link" aria-pressed={tip === id} onClick={() => showTip(id)}>
                {tip === id ? t('fretboard.map.backToMap') : t('fretboard.map.show')}
              </button>
            </li>
          ))}
        </ul>
      </section>
    </section>
  )
}
