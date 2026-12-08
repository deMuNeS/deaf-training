import { useState } from 'react'
import { Link } from 'react-router'
import { SKILLS } from '../config.js'
import { useI18n } from '../i18n/I18nContext.jsx'
import { midiAt, pcOf, STANDARD_GUITAR } from '../music/fretboard.js'
import { keyName } from '../music/theory.js'
import { readPlayer } from '../progress/player.js'
import { readProficiency, skillRecord } from '../progress/proficiency.js'
import { MEASURED_SKILLS, noteMastery, overview, recentChanges, skillSummary, splitDuration } from '../progress/stats.js'
import { chordSymbol, pretty } from '../tools/Chords/chordLabels.js'
import { noteName } from '../tools/EarTraining/noteNames.js'

// Painel de estatísticas: nível e XP, o que a pessoa já treinou, o domínio de cada habilidade,
// o domínio de cada nota no braço e o que ela esqueceu ou aprendeu por último.
// Lê tudo uma vez ao abrir (aqui não se treina, então nada muda enquanto a página está aberta).

const pathOf = (skill) => SKILLS.find((s) => s.id === skill).path
const MAJOR_ROMANS = ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°']

function readStats() {
  const now = Date.now()
  const player = readPlayer()
  const all = readProficiency()
  return {
    now,
    summary: overview(player, now),
    skills: MEASURED_SKILLS.map((skill) => skillSummary(all, player, skill)),
    notes: noteMastery(skillRecord(all, 'fretboard')),
    changes: recentChanges(all),
  }
}

export default function Stats() {
  const { t, language } = useI18n()
  const [data] = useState(readStats)
  const { summary, skills, notes, changes } = data

  const number = new Intl.NumberFormat(language)
  const percent = new Intl.NumberFormat(language, { style: 'percent', maximumFractionDigits: 0 })
  const pct = (x) => (x === null ? t('stats.none') : percent.format(x))
  const duration = (ms) => {
    const { h, m } = splitDuration(ms)
    return h ? t('stats.hours', { h, m }) : t('stats.minutes', { m })
  }
  const relative = new Intl.RelativeTimeFormat(language, { numeric: 'auto' })
  const daysAgo = (at) => {
    const day = (time) => Math.floor((time - new Date(time).getTimezoneOffset() * 60000) / 86400000)
    return relative.format(day(at) - day(data.now), 'day')
  }

  // Nome legível de um item do domínio (a chave salva é curta, como "5-3" ou "quiz-9-min"), com maiúscula
  function itemName(skill, key) {
    const name = rawItemName(skill, key)
    return name.charAt(0).toUpperCase() + name.slice(1)
  }

  function rawItemName(skill, key) {
    const parts = key.split('-')
    if (skill === 'fretboard') {
      const [string, fret] = parts.map(Number)
      const note = noteName(pcOf(midiAt(STANDARD_GUITAR, string, fret)))
      const n = STANDARD_GUITAR.length - string // índice 0 (Mi grave) = 6ª corda
      return fret === 0 ? t('stats.cellOpen', { note, n }) : t('stats.cell', { note, n, fret })
    }
    if (skill === 'ear') {
      const [kind, id] = parts
      if (kind === 'note') return t('stats.earNote', { note: noteName(Number(id)) })
      if (kind === 'interval') return t(`ear.interval.names.${id}`)
      return t('stats.earChord', { name: t(`ear.chord.names.${id}`).replace(/ \(.*\)$/, '') })
    }
    if (skill === 'chords') {
      if (parts[0] === 'quiz') return chordSymbol(t, Number(parts[1]), parts[2])
      return t('stats.barre', { shape: t(`chords.shapes.${parts[1]}`), type: t(`chords.types.${parts[2]}`) })
    }
    if (skill === 'theory') return theoryItemName(parts)
    return techniqueItemName(parts)
  }

  // Itens de técnica: "scale-blues-2" (desenho de escala), "ex-chromatic-1324", "ex-legato-13", "ex-spider"
  function techniqueItemName([kind, id, extra]) {
    if (kind === 'scale') return t('stats.scaleShape', { name: t(`scales.names.${id}`), n: extra })
    const name = t(`technique.exercises.${id}.name`)
    if (id === 'chromatic') return t('technique.nameOrder', { name, order: [...extra].join('-') })
    if (id === 'legato') return t('technique.namePair', { name, a: extra[0], b: extra[1] })
    return name
  }

  // Itens de teoria (src/music/theoryQuiz.js): "interval-4", "fret-7", "key-2", "degree-1", "chord-min7", "scale-dorian"
  function theoryItemName([kind, value]) {
    if (kind === 'interval') return t('stats.theoryInterval', { name: t(`ear.interval.names.${value}`) })
    if (kind === 'fret') return t('stats.theoryFret', { name: t(`ear.interval.names.${value}`) })
    if (kind === 'key') return t('stats.theoryKey', { key: t('theory.majorKey', { name: pretty(keyName(Number(value))) }) })
    if (kind === 'degree') return t('stats.theoryDegree', { roman: MAJOR_ROMANS[Number(value)] })
    if (kind === 'chord') return t('stats.theoryChord', { name: t(`chords.types.${value}`) })
    return t(`scales.names.${value}`)
  }

  const kpis = [
    ['time', duration(summary.ms)],
    ['answers', number.format(summary.answers)],
    ['accuracy', pct(summary.accuracy)],
    ['streak', number.format(summary.streak)],
    ['days', number.format(summary.daysPracticed)],
    ['xpToday', number.format(summary.xpToday)],
    ['xpWeek', number.format(summary.xpWeek)],
  ]

  return (
    <section className="container stats">
      <header className="fbt__head">
        <div>
          <h1 className="fbt__title">{t('stats.title')}</h1>
          <p className="fbt__intro">{t('stats.intro')}</p>
        </div>
      </header>

      {/* Nível: o número grande da página, e o quanto falta para o próximo */}
      <div className="stats__level">
        <p className="stats__hero">{t('player.title', { level: summary.level })}</p>
        <div className="stats__level-body">
          <div className="meter" aria-hidden="true">
            <span style={{ '--done': summary.into / summary.need }} />
          </div>
          <div className="player__row">
            <span>{t('player.progress', { into: number.format(summary.into), need: number.format(summary.need) })}</span>
            <span>{t('player.remaining', { n: number.format(summary.need - summary.into), next: summary.level + 1 })}</span>
          </div>
          <p className="player__total">{t('player.total', { xp: number.format(summary.xp) })}</p>
        </div>
      </div>

      <dl className="stats__kpis" aria-label={t('stats.summaryLabel')}>
        {kpis.map(([id, value]) => (
          <div className="stats__kpi" key={id}>
            <dt>{t(`stats.${id}`)}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      <section className="stats__block" aria-labelledby="stats-skills">
        <h2 id="stats-skills" className="stats__title">
          {t('stats.skillsTitle')}
        </h2>
        <p className="stats__lead">{t('stats.skillsLead')}</p>
        <ul className="stats__skills">
          {skills.map((s) => (
            <li className="stats__skill" key={s.id}>
              <Link className="stats__skill-name" to={pathOf(s.id)}>
                {t(`tools.${s.id}.name`)}
              </Link>
              <div className="stats__bar" aria-hidden="true">
                <span style={{ '--done': s.score }} />
              </div>
              <span className="stats__skill-value">{percent.format(s.score)}</span>
              <p className="stats__facts">
                <span>{t('stats.measured', { n: number.format(s.measured), total: number.format(s.total) })}</span>
                <span>{t('stats.answered', { n: number.format(s.answers) })}</span>
                <span>{t('stats.correct', { pct: pct(s.accuracy) })}</span>
                <span>{t('stats.practiced', { time: duration(s.ms) })}</span>
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className="stats__block" aria-labelledby="stats-notes">
        <h2 id="stats-notes" className="stats__title">
          {t('stats.notesTitle')}
        </h2>
        <p className="stats__lead">{t('stats.notesLead')}</p>
        {/* Uma coluna por nota (altura = domínio). O valor aparece ao passar o mouse ou focar com o teclado */}
        <ul className="stats__notes" aria-label={t('stats.notesLabel')}>
          {notes.map((note) => {
            const label = t('stats.noteValue', {
              note: noteName(note.pc),
              pct: percent.format(note.score),
              n: note.measured,
              total: note.total,
            })
            return (
              <li className="stats__note" key={note.pc} tabIndex={0} aria-label={label}>
                <span className="stats__note-tip" aria-hidden="true">
                  {percent.format(note.score)}
                </span>
                <span className="stats__note-col" aria-hidden="true">
                  <span style={{ '--done': note.score }} />
                </span>
                <span className="stats__note-name" aria-hidden="true">
                  {noteName(note.pc)}
                </span>
              </li>
            )
          })}
        </ul>
      </section>

      <section className="stats__block" aria-labelledby="stats-changes">
        <h2 id="stats-changes" className="stats__title">
          {t('stats.changesTitle')}
        </h2>
        <p className="stats__lead">{t('stats.changesLead')}</p>
        <div className="stats__changes">
          {['forgotten', 'learned'].map((kind) => (
            <div className="stats__change-list" data-kind={kind} key={kind}>
              <h3 className="stats__change-title">{t(`stats.${kind}`)}</h3>
              {changes[kind].length ? (
                <ul>
                  {changes[kind].map((c) => (
                    <li key={`${c.skill}:${c.key}`}>
                      <span className="stats__change-item">{itemName(c.skill, c.key)}</span>
                      <span className="stats__change-when">
                        {t('stats.when', { skill: t(`tools.${c.skill}.short`), date: daysAgo(c.at) })}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="stats__empty">{t('stats.emptyList')}</p>
              )}
            </div>
          ))}
        </div>
      </section>
    </section>
  )
}
