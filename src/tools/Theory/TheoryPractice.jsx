import { useEffect, useRef, useState } from 'react'
import { playCorrect, playWrong } from '../../audio/feedbackSounds.js'
import { playNotes, stopNotes } from '../../audio/referenceTone.js'
import FretboardView from '../../components/FretboardView.jsx'
import Icon from '../../components/Icon.jsx'
import { PROFICIENCY, THEORY_TOOL } from '../../config.js'
import useMediaQuery from '../../hooks/useMediaQuery.js'
import useShortcuts from '../../hooks/useShortcuts.js'
import { useI18n } from '../../i18n/I18nContext.jsx'
import { STANDARD_GUITAR } from '../../music/fretboard.js'
import { keyName } from '../../music/theory.js'
import { makeQuestion, randomKey, THEORY_TOPICS, topicKeys } from '../../music/theoryQuiz.js'
import { IDLE_MS } from '../../progress/mastery.js'
import { nextProbe, readSkillRecord, saveAnswer } from '../../progress/proficiency.js'
import { rewardPractice } from '../../progress/rewards.js'
import { pretty, prettyDegree, prettyLetters } from '../Chords/chordLabels.js'

// Treino de teoria: perguntas de múltipla escolha de vários assuntos misturados (misturar ajuda a lembrar
// depois). Toda resposta vem com uma explicação curta. Algumas perguntas medem o domínio sem aviso
// (src/progress/proficiency.js), como nas outras habilidades.

// Texto de um valor de pergunta ou opção, conforme o tipo (src/music/theoryQuiz.js)
export function useTheoryFormat() {
  const { t } = useI18n()
  const chord = (c) => prettyLetters(c.name) + t(`chords.symbols.${c.type}`)
  const formats = {
    note: (v) => pretty(v),
    interval: (v) => t(`ear.interval.names.${v}`),
    // Armadura: 0, 1 (singular) ou mais sustenidos (+) ou bemóis (−)
    count: (v) => {
      if (v === 0) return t('theory.noAccidentals')
      const n = Math.abs(v)
      return t(`theory.${v > 0 ? 'sharp' : 'flat'}${n === 1 ? '' : 's'}`, { n })
    },
    semitones: (v) => t(v === 1 ? 'theory.semitone' : 'theory.semitones', { n: v }),
    key: (v) => t(`theory.${v.mode}Key`, { name: pretty(keyName(v.pc, v.mode)) }),
    chord,
    roman: (v) => v,
    notes: (v) => v.map(pretty).join(' '),
    chords: (v) => v.map(chord).join(' '),
    scale: (v) => t(`scales.names.${v}`),
    degrees: (v) => v.map(prettyDegree).join(' '),
  }
  const format = (kind, value) => formats[kind](value)
  // Parâmetros de um texto: { k: tipo, v: valor } vira texto; números e textos passam direto
  const params = (raw = {}) => Object.fromEntries(Object.entries(raw).map(([name, x]) => [name, x?.k ? format(x.k, x.v) : x]))
  return { format, params }
}

export default function TheoryPractice({ settings, update }) {
  const { t } = useI18n()
  const { format, params } = useTheoryFormat()
  const vertical = useMediaQuery('(max-width: 599px)')
  const { topics } = settings
  const [question, setQuestion] = useState(null)
  const [result, setResult] = useState(null) // { chosen, correct }
  const [session, setSession] = useState({ right: 0, total: 0 })
  const askedAt = useRef(0)
  const timer = useRef(0)
  const nextRef = useRef(null)
  const live = useRef({})

  // Próxima pergunta: às vezes uma medição discreta (um item que não aparece há um tempo);
  // se não, um assunto qualquer dos escolhidos
  function ask() {
    clearTimeout(timer.current)
    stopNotes()
    const probe = nextProbe('theory', topicKeys(topics))
    const key = probe ?? randomKey(topics, Math.random, live.current.question?.key)
    setQuestion({ ...makeQuestion(key), probe: probe === key })
    setResult(null)
  }

  const topicsKey = topics.join(',')
  useEffect(() => {
    ask()
    return () => {
      clearTimeout(timer.current)
      stopNotes()
    }
  }, [topicsKey]) // de propósito: trocar os assuntos começa uma pergunta nova

  // O tempo de resposta conta a partir do momento em que a pergunta aparece
  useEffect(() => {
    askedAt.current = performance.now()
  }, [question])

  function choose(index) {
    if (!question || result) return
    const correct = index === question.answer
    const ms = performance.now() - askedAt.current
    const mastery = Math.max(0, readSkillRecord('theory').items[question.key]?.c ?? 0)
    saveAnswer('theory', question.key, {
      probe: question.probe,
      correct,
      ms,
      choices: question.choices.length,
      rules: { ...PROFICIENCY, ...PROFICIENCY.theory }, // ler a pergunta leva mais tempo que nas outras
    })
    rewardPractice('theory', { correct, mastery, ms: Math.min(ms, IDLE_MS) })
    setResult({ chosen: index, correct })
    setSession((s) => ({ right: s.right + (correct ? 1 : 0), total: s.total + 1 }))
    if (correct) {
      playCorrect()
      timer.current = setTimeout(() => live.current.ask(), THEORY_TOOL.nextMs)
    } else {
      playWrong()
      requestAnimationFrame(() => nextRef.current?.focus()) // o foco vai para "Próxima"
    }
  }

  live.current = { question, ask }

  // Teclado: 1 a 4 respondem; Enter ou Espaço passam para a próxima
  useShortcuts((e) => {
    if (!question) return false
    const n = Number(e.key)
    if (!result && n >= 1 && n <= question.choices.length) {
      choose(n - 1)
      return true
    }
    if (result && (e.key === 'Enter' || e.key === ' ')) {
      ask()
      return true
    }
    return false
  })

  // Liga e desliga um assunto (pelo menos um fica ligado)
  function toggleTopic(id) {
    const on = topics.includes(id)
    if (on && topics.length === 1) return
    update({ topics: on ? topics.filter((x) => x !== id) : THEORY_TOPICS.filter((x) => x === id || topics.includes(x)) })
  }

  const hear = () => question?.sound && playNotes([question.sound[0], question.sound[1], question.sound], { gap: 0.8, length: 1.8 })
  const stateOf = (i) => (!result ? undefined : i === question.answer ? 'right' : i === result.chosen ? 'wrong' : undefined)

  return (
    <div className="thy__section thq">
      <div className="thq__topics" role="group" aria-label={t('theory.practice.topicsLabel')}>
        {THEORY_TOPICS.map((id) => (
          <button key={id} type="button" className="fbt__chip" aria-pressed={topics.includes(id)} onClick={() => toggleTopic(id)}>
            {t(`theory.topics.${id}`)}
          </button>
        ))}
      </div>

      {question && (
        <div className="thq__card">
          {/* No computador: a pergunta à esquerda e as respostas à direita, sem precisar rolar a tela */}
          <div className="thq__ask">
            <p className="thq__topic">{t(`theory.topics.${question.topic}`)}</p>
            <p className="thq__prompt">{t(`theory.q.${question.variant}`, params(question.params))}</p>

            {question.board && (
              <div className="thq__board">
                <FretboardView
                  openNotes={STANDARD_GUITAR}
                  frets={question.board.frets}
                  vertical={vertical}
                  marks={question.board.marks}
                  label={t('theory.practice.boardLabel')}
                />
              </div>
            )}

            {question.sound && (
              <button type="button" className="btn btn--ghost thq__hear" onClick={hear}>
                <Icon name="sound" size={18} />
                {t('theory.practice.hear')}
              </button>
            )}
          </div>

          <div className="thq__answer">
            <div className="thq__choices" role="group" aria-label={t('theory.practice.choicesLabel')} data-wide={question.kind === 'chords' || question.kind === 'notes' ? '' : undefined}>
              {question.choices.map((choice, i) => (
                <button
                  key={JSON.stringify(choice)}
                  type="button"
                  className="chq__choice thq__choice"
                  onClick={() => choose(i)}
                  disabled={Boolean(result)}
                  data-state={stateOf(i)}
                  aria-keyshortcuts={String(i + 1)}
                >
                  {format(question.kind, choice)}
                </button>
              ))}
            </div>

            <div className="thq__feedback" aria-live="polite">
              {result && (
                <>
                  <p className="thq__verdict" data-tone={result.correct ? 'correct' : 'wrong'}>
                    {result.correct
                      ? t('theory.practice.correct')
                      : t('theory.practice.wrong', { answer: format(question.kind, question.choices[question.answer]) })}
                  </p>
                  <p className="thq__explain">{t(`theory.explain.${question.explain.id}`, params(question.explain.params))}</p>
                </>
              )}
            </div>

            <div className="scl__actions thq__actions">
              <button type="button" ref={nextRef} className="btn btn--primary" onClick={ask}>
                {t(result ? 'theory.practice.next' : 'theory.practice.skip')}
              </button>
            </div>
          </div>
        </div>
      )}

      <p className="fbt__stats thq__stats">
        {session.total ? t('theory.practice.session', { right: session.right, total: session.total }) : t('theory.practice.keys')}
      </p>
    </div>
  )
}
