import { useEffect, useState } from 'react'
import { CHORD_TOOL, STORAGE_KEYS } from '../../config.js'
import { useI18n } from '../../i18n/I18nContext.jsx'
import { CHORD_TYPES } from '../../music/chords.js'
import ChordDictionary from './ChordDictionary.jsx'

// Acordes: dicionário (desenhos no braço), progressões (campo harmônico e tocar junto) e treino.
// As opções ficam salvas no aparelho.

const SECTIONS = { dictionary: ChordDictionary }

function readSettings() {
  let saved = {}
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.chords)) ?? {}
  } catch {
    saved = {}
  }
  const d = CHORD_TOOL.defaults
  const s = { ...d, ...saved }
  return {
    ...s,
    section: s.section in SECTIONS ? s.section : d.section,
    root: Number.isInteger(s.root) && s.root >= 0 && s.root < 12 ? s.root : d.root,
    type: s.type in CHORD_TYPES ? s.type : d.type,
    voicing: Number.isInteger(s.voicing) && s.voicing >= 0 ? s.voicing : d.voicing,
    view: s.view === 'all' ? 'all' : 'shape',
    labels: ['notes', 'degrees', 'fingers'].includes(s.labels) ? s.labels : d.labels,
    leftHanded: Boolean(s.leftHanded),
  }
}

export default function Chords() {
  const { t } = useI18n()
  const [settings, setSettings] = useState(readSettings)
  const update = (changes) => setSettings((s) => ({ ...s, ...changes }))

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.chords, JSON.stringify(settings))
    } catch {
      // sem espaço ou modo privado: segue sem salvar
    }
  }, [settings])

  const sections = CHORD_TOOL.sections.filter((id) => id in SECTIONS)
  const Section = SECTIONS[settings.section]

  return (
    <section className="container scl chd">
      <header className="scl__head">
        <h1 className="scl__title">{t('tools.chords.name')}</h1>
        <p className="scl__intro">{t('chords.intro')}</p>
      </header>

      {sections.length > 1 && (
        <div className="chd__sections" role="group" aria-label={t('tools.chords.name')}>
          {sections.map((id) => (
            <button
              key={id}
              type="button"
              className="fbt__chip"
              aria-pressed={settings.section === id}
              onClick={() => update({ section: id })}
            >
              {t(`chords.sections.${id}`)}
            </button>
          ))}
        </div>
      )}

      <Section settings={settings} update={update} />
    </section>
  )
}
