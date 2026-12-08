import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import Icon from '../components/Icon.jsx'
import { SKILLS, WORKOUT } from '../config.js'
import { useI18n } from '../i18n/I18nContext.jsx'
import { readPlayer } from '../progress/player.js'
import { PRACTICE_EVENT, rewardWorkout } from '../progress/rewards.js'
import { readSkillLevels } from '../progress/skillLevels.js'
import {
  activityOf,
  addTime,
  blockDone,
  blockGoal,
  blockSeconds,
  closeBlock,
  countPractice,
  currentBlock,
  isTimed,
  makeBlock,
  moveBlock,
  readWorkouts,
  routineBlocks,
  routineById,
  runFinished,
  runSummary,
  saveWorkouts,
  startRun,
  stepAmount,
  storeDraft,
  suggestBlocks,
  workoutMinutes,
} from '../progress/workout.js'
import { jumpToTop } from '../scroll/smoothScroll.js'

// As ferramentas que um bloco abre. Mesmo arquivo das páginas delas (App.jsx): o navegador baixa uma vez só
const PAGES = {
  fretboard: lazy(() => import('../tools/Fretboard/Fretboard.jsx')),
  technique: lazy(() => import('../tools/Technique/Technique.jsx')),
  ear: lazy(() => import('../tools/EarTraining/EarTraining.jsx')),
  chords: lazy(() => import('../tools/Chords/Chords.jsx')),
  theory: lazy(() => import('../tools/Theory/Theory.jsx')),
}

const TICK_MS = 250 // relógio dos blocos por tempo
const NOTICE_MS = 3500

// Cada bloco na tela ganha uma chave fixa: ao mudar de lugar, o foco do teclado vai junto com ele
let lastKey = 0
const withKeys = (blocks) => blocks.map((b) => ({ ...b, key: ++lastKey }))
const plain = (blocks) => blocks.map(({ activity, amount }) => ({ activity, amount }))

const clock = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export default function Workout() {
  const { t } = useI18n()
  const [params, setParams] = useSearchParams()
  const [state, setState] = useState(() => {
    const saved = readWorkouts()
    return { ...saved, blocks: withKeys(saved.blocks) }
  })
  const [adding, setAdding] = useState(WORKOUT.activities[0].id)
  const [notice, setNotice] = useState('')
  const [confirmId, setConfirmId] = useState(null) // treino salvo esperando o segundo clique em Apagar
  const [confirmStop, setConfirmStop] = useState(false) // Encerrar também pede um segundo clique
  const [levels] = useState(readSkillLevels)

  const [phase, setPhase] = useState('build') // build | block | between | summary
  const [run, setRun] = useState(null)
  const [paused, setPaused] = useState(false)
  const [summary, setSummary] = useState(null)
  const runRef = useRef(null) // o treino rodando (o estado run é a cópia para desenhar)
  const startRef = useRef({ xp: 0, at: 0 })
  const phaseRef = useRef(phase)
  const live = useRef(null)
  const barRef = useRef(null)
  const nowRef = useRef(null)
  const listRef = useRef(null)
  const addRef = useRef(null)
  phaseRef.current = phase

  const { blocks } = state
  const full = blocks.length >= WORKOUT.maxBlocks
  const suggestions = suggestBlocks(levels, blocks)
  const activityName = (id) => t(`workout.activities.${id}`)

  function amountText(block) {
    const { unit } = activityOf(block.activity)
    if (unit === 'rounds' && block.amount === 1) return t('workout.units.round', { n: 1 })
    return t(`workout.units.${unit}`, { n: block.amount })
  }
  // Por que a sugestão: aquecer, habilidade fraca ou ainda vazia no radar
  const whyOf = (s) => (s.reason === 'weak' && !levels[activityOf(s.block.activity).skill] ? 'empty' : s.reason)
  const aboutText = (seconds) => t('workout.about', { n: Math.max(1, Math.round(seconds / 60)) })
  const metaText = (list) => t(list.length === 1 ? 'workout.metaOne' : 'workout.meta', { blocks: list.length, minutes: workoutMinutes(list) })

  // Guarda no aparelho a cada mudança (sem as chaves da tela)
  useEffect(() => saveWorkouts({ ...state, blocks: plain(state.blocks) }), [state])

  // Aviso curto (salvo, rotina aberta) e o "Apagar mesmo?" somem depois de um tempo
  useEffect(() => {
    if (!notice) return
    const id = setTimeout(() => setNotice(''), NOTICE_MS)
    return () => clearTimeout(id)
  }, [notice])
  useEffect(() => {
    if (!confirmId) return
    const id = setTimeout(() => setConfirmId(null), NOTICE_MS)
    return () => clearTimeout(id)
  }, [confirmId])
  useEffect(() => {
    if (!confirmStop) return
    const id = setTimeout(() => setConfirmStop(false), NOTICE_MS)
    return () => clearTimeout(id)
  }, [confirmStop])

  // ---------- Montar ----------
  const setBlocks = (fn) => setState((s) => ({ ...s, blocks: fn(s.blocks) }))

  function addBlock(block, at = 'end') {
    if (full) return
    const [keyed] = withKeys([block])
    setBlocks((list) => (at === 'start' ? [keyed, ...list] : [...list, keyed]))
  }

  function removeBlock(i) {
    setBlocks((list) => list.filter((_, j) => j !== i))
    // O foco vai para o "tirar" do bloco que ficou no lugar (ou para o campo de adicionar)
    requestAnimationFrame(() => {
      const buttons = listRef.current?.querySelectorAll('.wkt-row__remove') ?? []
      ;(buttons[Math.min(i, buttons.length - 1)] ?? addRef.current)?.focus()
    })
  }

  function loadRoutine(routine) {
    const name = t(`workout.routines.${routine.id}.name`)
    setState((s) => ({ ...s, name, blocks: withKeys(routineBlocks(routine)), savedId: null }))
    setNotice(t('workout.loaded', { name }))
  }

  function loadSaved(workout) {
    setState((s) => ({ ...s, name: workout.name, blocks: withKeys(workout.blocks), savedId: workout.id }))
    setNotice(t('workout.loaded', { name: workout.name }))
  }

  function save() {
    setState((s) => {
      const next = storeDraft({ ...s, name: s.name.trim() || t('workout.unnamed'), blocks: plain(s.blocks) })
      return { ...next, blocks: s.blocks }
    })
    setNotice(t('workout.saved'))
  }

  function deleteSaved(id) {
    if (confirmId !== id) {
      setConfirmId(id)
      return
    }
    setConfirmId(null)
    setState((s) => ({ ...s, saved: s.saved.filter((w) => w.id !== id), savedId: s.savedId === id ? null : s.savedId }))
  }

  // A rotina pronta (ou o treino salvo) escolhido na página inicial chega pelo endereço: ?routine=… ou ?saved=…
  useEffect(() => {
    const routine = routineById(params.get('routine'))
    const saved = state.saved.find((w) => w.id === params.get('saved'))
    if (routine) loadRoutine(routine)
    else if (saved) loadSaved(saved)
    if (params.has('routine') || params.has('saved')) setParams({}, { replace: true })
  }, []) // de propósito: só ao abrir

  // ---------- Rodar ----------
  function begin() {
    const list = plain(state.blocks)
    if (!list.length) return
    const r = startRun(list)
    runRef.current = r
    setRun(r)
    setPaused(false)
    setSummary(null)
    startRef.current = { xp: readPlayer().xp, at: Date.now() }
    setPhase('block')
    jumpToTop()
  }

  // Fecha o bloco atual (meta batida, pulado ou encerrado): dá o XP dele e o tempo que as ferramentas não contaram
  function closeCurrent() {
    const r = closeBlock(runRef.current)
    const result = r.results.at(-1)
    rewardWorkout({ skill: result.skill, xp: result.xp, ms: result.ms })
    runRef.current = r
    setRun(r)
    return r
  }

  function finishBlock() {
    const r = closeCurrent()
    setPaused(false)
    if (runFinished(r)) finish(r)
    else setPhase('between')
  }

  function nextBlock() {
    setPhase('block')
    jumpToTop()
  }

  // Fim do treino: bônus se fez todos os blocos, e o resumo
  function finish(r) {
    const sum = runSummary(r)
    if (sum.bonus) rewardWorkout({ xp: sum.bonus })
    const minutes = Math.max(1, Math.round((Date.now() - startRef.current.at) / 60000))
    setSummary({ ...sum, minutes, xp: readPlayer().xp - startRef.current.xp })
    setPhase('summary')
    jumpToTop()
  }

  function stopRun() {
    // Primeiro clique só pergunta "Encerrar mesmo?"; o segundo (em até 3,5 s) encerra
    if (!confirmStop) {
      setConfirmStop(true)
      return
    }
    setConfirmStop(false)
    finish(phase === 'block' ? closeCurrent() : runRef.current)
  }

  live.current = { finishBlock, nextBlock }

  // Cada resposta das ferramentas (src/progress/rewards.js) conta para o bloco atual
  useEffect(() => {
    if (phase !== 'block') return
    const onPractice = (e) => {
      const next = countPractice(runRef.current, e.detail)
      if (next === runRef.current) return
      runRef.current = next
      if (blockDone(next)) live.current.finishBlock()
      else setRun(next)
    }
    window.addEventListener(PRACTICE_EVENT, onPractice)
    return () => window.removeEventListener(PRACTICE_EVENT, onPractice)
  }, [phase])

  // Relógio dos blocos por tempo: para na pausa e com a aba escondida
  const block = phase === 'block' && run ? currentBlock(run) : null
  const timedNow = Boolean(block && isTimed(block))
  useEffect(() => {
    if (!timedNow || paused) return
    let last = performance.now()
    const id = setInterval(() => {
      const now = performance.now()
      const delta = Math.min(now - last, 1000) // o navegador segurou o relógio (aba dormindo): não conta o tempo parado
      last = now
      if (document.hidden) return
      const next = addTime(runRef.current, delta)
      runRef.current = next
      if (blockDone(next)) live.current.finishBlock()
      else setRun(next)
    }, TICK_MS)
    return () => clearInterval(id)
  }, [timedNow, paused, run?.index])

  // Entre um bloco e outro: o foco vai para "Começar agora" e o próximo começa sozinho
  useEffect(() => {
    if (phase !== 'between') return
    nowRef.current?.focus({ preventScroll: true })
    const id = setTimeout(() => live.current.nextBlock(), WORKOUT.nextMs)
    return () => clearTimeout(id)
  }, [phase])

  // Bloco novo: o foco vai para a barra do treino (o leitor de tela anuncia o bloco)
  useEffect(() => {
    if (phase === 'block') barRef.current?.focus({ preventScroll: true })
  }, [phase, run?.index])

  // Saiu da página no meio de um bloco: os minutos feitos ainda contam
  useEffect(
    () => () => {
      if (phaseRef.current === 'block' && runRef.current && !runFinished(runRef.current)) {
        const result = closeBlock(runRef.current).results.at(-1)
        rewardWorkout({ skill: result.skill, xp: result.xp, ms: result.ms })
      }
    },
    [],
  )

  // A ferramenta do bloco. Guardada (useMemo) para não redesenhar a cada tique do relógio
  const stageIndex = phase === 'block' ? run?.index : null
  const stage = useMemo(() => {
    if (stageIndex == null) return null
    const activity = activityOf(runRef.current.blocks[stageIndex].activity)
    const Page = PAGES[activity.page]
    return (
      <div className="wkt-stage" key={stageIndex}>
        <Suspense fallback={<p className="container scl__hint wkt-stage__wait">{t('workout.loading')}</p>}>
          <Page preset={activity.preset} />
        </Suspense>
      </div>
    )
  }, [stageIndex, t])

  // ---------- Tela: rodando ----------
  if ((phase === 'block' || phase === 'between') && run) {
    const last = run.results.at(-1)
    // Na pausa entre blocos, a barra mostra o bloco que acabou de terminar
    const shown = phase === 'block' ? block : last
    const goal = blockGoal(shown)
    const done = phase === 'block' ? run.done : last.done
    const position = phase === 'block' ? run.index + 1 : run.index
    const upcoming = run.blocks[position] ?? null
    const { unit } = activityOf(shown.activity)
    let count
    if (phase === 'between') count = t(last.completed ? 'workout.progress.done' : 'workout.progress.skipped')
    else if (unit === 'minutes') count = t(paused ? 'workout.progress.paused' : 'workout.progress.minutes', { time: clock(goal - done) })
    else count = t(`workout.progress.${unit}`, { done, total: shown.amount })

    return (
      <div className="wkt-run">
        <section className="wkt-bar" ref={barRef} tabIndex={-1} aria-labelledby="wkt-bar-name">
          <div className="container wkt-bar__inner">
            <div className="wkt-bar__text">
              <p className="wkt-bar__step">
                {t('workout.blockOf', { n: position, total: run.blocks.length })}
                {state.name && `, ${state.name}`}
              </p>
              <h1 className="wkt-bar__name" id="wkt-bar-name">
                {activityName(shown.activity)}
              </h1>
            </div>
            <p className="wkt-bar__count">{count}</p>
            <div className="meter wkt-bar__meter" aria-hidden="true">
              <span style={{ '--done': Math.min(1, done / goal) }} />
            </div>
            <p className="wkt-bar__next">
              {upcoming ? t('workout.then', { name: activityName(upcoming.activity), amount: amountText(upcoming) }) : t('workout.lastBlock')}
            </p>
            <div className="wkt-bar__actions">
              {phase === 'block' && timedNow && (
                <button type="button" className="btn btn--ghost wkt-bar__btn" aria-pressed={paused} onClick={() => setPaused((p) => !p)}>
                  <Icon name={paused ? 'play' : 'pause'} size={18} />
                  <span>{t(paused ? 'workout.resume' : 'workout.pause')}</span>
                </button>
              )}
              {phase === 'block' && (
                <button type="button" className="btn btn--ghost wkt-bar__btn" onClick={finishBlock}>
                  <Icon name="skip" size={18} />
                  <span>{t('workout.skip')}</span>
                </button>
              )}
              <button type="button" className="btn btn--ghost wkt-bar__btn" data-confirm={confirmStop || undefined} onClick={stopRun}>
                <Icon name="close" size={18} />
                <span>{t(confirmStop ? 'workout.confirmStop' : 'workout.stop')}</span>
              </button>
            </div>
          </div>
        </section>

        {phase === 'between' ? (
          <section className="container wkt-between" aria-labelledby="wkt-next">
            <p className="wkt-between__done" role="status" data-skipped={!last.completed || undefined}>
              {t(last.completed ? 'workout.between.done' : 'workout.between.skipped', { name: activityName(last.activity) })}
              {last.xp > 0 && <span className="wkt-between__xp">{t('workout.xp', { xp: last.xp })}</span>}
            </p>
            <h2 className="wkt-between__next" id="wkt-next">
              {t('workout.between.next', { name: activityName(upcoming.activity), amount: amountText(upcoming) })}
            </h2>
            <p className="scl__hint">{t('workout.between.auto')}</p>
            <div className="meter wkt-between__timer" aria-hidden="true" style={{ '--wait': `${WORKOUT.nextMs}ms` }}>
              <span />
            </div>
            <button type="button" ref={nowRef} className="btn btn--primary wkt-between__go" onClick={nextBlock}>
              <Icon name="play" size={18} />
              {t('workout.between.now')}
            </button>
          </section>
        ) : (
          stage
        )}
      </div>
    )
  }

  // ---------- Tela: resumo do fim ----------
  if (phase === 'summary' && summary && run) {
    const accuracy = summary.answers ? Math.round((summary.correct / summary.answers) * 100) : 0
    return (
      <section className="container scl wkt wkt-sum">
        <header className="scl__head">
          <h1 className="scl__title">{t(summary.completed === summary.total ? 'workout.summary.title' : 'workout.summary.stopped')}</h1>
          <p className="scl__intro">{state.name || t('tools.workout.name')}</p>
        </header>

        <dl className="wkt-sum__facts">
          <div>
            <dt>{t('workout.summary.blocks')}</dt>
            <dd>{t('workout.summary.blocksValue', { done: summary.completed, total: summary.total })}</dd>
          </div>
          <div>
            <dt>{t('workout.summary.time')}</dt>
            <dd>{t('workout.units.minutes', { n: summary.minutes })}</dd>
          </div>
          <div>
            <dt>{t('workout.summary.answers')}</dt>
            <dd>{summary.answers ? t('workout.summary.answersValue', { n: summary.answers, pct: accuracy }) : '0'}</dd>
          </div>
          <div>
            <dt>{t('workout.summary.xp')}</dt>
            <dd>{t('workout.xp', { xp: Math.max(0, summary.xp) })}</dd>
          </div>
        </dl>
        {summary.bonus > 0 && <p className="wkt-sum__bonus">{t('workout.summary.bonus', { xp: summary.bonus })}</p>}

        <ol className="wkt-list wkt-list--done">
          {run.blocks.map((b, i) => {
            const r = run.results[i]
            const status = !r ? 'notDone' : r.completed ? 'done' : 'skipped'
            return (
              <li key={i} className="wkt-row" data-status={status}>
                <span className="wkt-row__num" aria-hidden="true">
                  {i + 1}
                </span>
                <span className="wkt-row__main">
                  <span className="wkt-row__name">{activityName(b.activity)}</span>
                  <span className="wkt-row__meta">{amountText(b)}</span>
                </span>
                <span className="wkt-row__status">{t(`workout.summary.status.${status}`)}</span>
              </li>
            )
          })}
        </ol>

        <div className="scl__actions wkt-sum__actions">
          <button type="button" className="btn btn--primary" onClick={begin}>
            <Icon name="play" size={18} />
            {t('workout.summary.again')}
          </button>
          <button type="button" className="btn btn--ghost" onClick={() => setPhase('build')}>
            {t('workout.summary.edit')}
          </button>
          <Link className="btn btn--ghost" to="/stats">
            {t('stats.open')}
          </Link>
        </div>
      </section>
    )
  }

  // ---------- Tela: montar ----------
  return (
    <section className="container scl wkt">
      <header className="scl__head">
        <h1 className="scl__title">{t('tools.workout.name')}</h1>
        <p className="scl__intro">{t('workout.intro')}</p>
      </header>

      <div className="wkt__grid">
        <section className="scl__panel wkt-edit" aria-labelledby="wkt-edit-title">
          <h2 className="sr-only" id="wkt-edit-title">
            {t('workout.editTitle')}
          </h2>
          <label className="scl__field wkt-edit__name">
            {t('workout.nameLabel')}
            <input
              type="text"
              value={state.name}
              maxLength={40}
              placeholder={t('workout.namePlaceholder')}
              onChange={(e) => setState((s) => ({ ...s, name: e.target.value }))}
            />
          </label>

          {blocks.length ? (
            <ol className="wkt-list" ref={listRef} aria-label={t('workout.listLabel')}>
              {blocks.map((b, i) => {
                const name = activityName(b.activity)
                const { min, max } = WORKOUT.units[activityOf(b.activity).unit]
                return (
                  <li key={b.key} className="wkt-row">
                    <span className="wkt-row__num" aria-hidden="true">
                      {i + 1}
                    </span>
                    <span className="wkt-row__main">
                      <span className="wkt-row__name">{name}</span>
                      <span className="wkt-row__meta">
                        {t(`tools.${activityOf(b.activity).skill}.name`)}, {aboutText(blockSeconds(b))}
                      </span>
                    </span>
                    <span className="wkt-row__amount" role="group" aria-label={t('workout.amountLabel', { name })}>
                      <button
                        type="button"
                        className="fbt__chip"
                        aria-label={t('workout.less')}
                        disabled={b.amount <= min}
                        onClick={() => setBlocks((list) => list.map((x, j) => (j === i ? { ...stepAmount(x, -1), key: x.key } : x)))}
                      >
                        <Icon name="minus" size={16} />
                      </button>
                      <output aria-live="polite">{amountText(b)}</output>
                      <button
                        type="button"
                        className="fbt__chip"
                        aria-label={t('workout.more')}
                        disabled={b.amount >= max}
                        onClick={() => setBlocks((list) => list.map((x, j) => (j === i ? { ...stepAmount(x, 1), key: x.key } : x)))}
                      >
                        <Icon name="plus" size={16} />
                      </button>
                    </span>
                    <span className="wkt-row__tools">
                      <button
                        type="button"
                        className="wkt-icon"
                        aria-label={t('workout.moveUp', { name })}
                        title={t('workout.moveUp', { name })}
                        disabled={i === 0}
                        onClick={() => setBlocks((list) => moveBlock(list, i, i - 1))}
                      >
                        <Icon name="up" size={18} />
                      </button>
                      <button
                        type="button"
                        className="wkt-icon"
                        aria-label={t('workout.moveDown', { name })}
                        title={t('workout.moveDown', { name })}
                        disabled={i === blocks.length - 1}
                        onClick={() => setBlocks((list) => moveBlock(list, i, i + 1))}
                      >
                        <Icon name="down" size={18} />
                      </button>
                      <button
                        type="button"
                        className="wkt-icon wkt-row__remove"
                        aria-label={t('workout.remove', { name })}
                        title={t('workout.remove', { name })}
                        onClick={() => removeBlock(i)}
                      >
                        <Icon name="close" size={18} />
                      </button>
                    </span>
                  </li>
                )
              })}
            </ol>
          ) : (
            <p className="wkt-edit__empty">{t('workout.empty')}</p>
          )}

          <div className="wkt-add">
            <label className="scl__field">
              {t('workout.addLabel')}
              <select ref={addRef} value={adding} onChange={(e) => setAdding(e.target.value)}>
                {SKILLS.map((skill) => (
                  <optgroup key={skill.id} label={t(`tools.${skill.id}.name`)}>
                    {WORKOUT.activities
                      .filter((a) => a.skill === skill.id)
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {activityName(a.id)}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
            </label>
            <button type="button" className="btn btn--ghost wkt-add__btn" disabled={full} onClick={() => addBlock(makeBlock(adding))}>
              <Icon name="plus" size={18} />
              {t('workout.add')}
            </button>
          </div>
          {full && <p className="scl__hint">{t('workout.full', { n: WORKOUT.maxBlocks })}</p>}

          {suggestions.length > 0 && (
            <div className="wkt-suggest">
              <p className="scl__label">{t('workout.suggestTitle')}</p>
              <ul>
                {suggestions.map((s) => (
                  <li key={`${s.reason}-${s.block.activity}`}>
                    <button type="button" className="wkt-suggest__btn" onClick={() => addBlock(s.block, s.at)}>
                      <Icon name="plus" size={16} />
                      <span>
                        <span className="wkt-suggest__name">
                          {activityName(s.block.activity)}, {amountText(s.block)}
                        </span>
                        <span className="wkt-suggest__why">
                          {t(`workout.why.${whyOf(s)}`, { skill: t(`tools.${activityOf(s.block.activity).skill}.name`) })}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="wkt-edit__foot">
            <p className="wkt-edit__total">{blocks.length ? metaText(blocks) : t('workout.noBlocks')}</p>
            <div className="wkt-edit__actions">
              <button type="button" className="btn btn--ghost" disabled={!blocks.length} onClick={save}>
                {t(state.savedId ? 'workout.saveChanges' : 'workout.save')}
              </button>
              <button type="button" className="btn btn--primary" disabled={!blocks.length} onClick={begin}>
                <Icon name="play" size={18} />
                {t('workout.start')}
              </button>
            </div>
          </div>
          <p className="wkt-edit__notice" role="status">
            {notice}
          </p>
        </section>

        <div className="wkt-side">
          <section aria-labelledby="wkt-routines">
            <h2 className="wkt-side__title" id="wkt-routines">
              {t('workout.routinesTitle')}
            </h2>
            <p className="scl__hint">{t('workout.routinesHint')}</p>
            <ul className="wkt-sets">
              {WORKOUT.routines.map((r) => {
                const list = routineBlocks(r)
                return (
                  <li key={r.id}>
                    <button type="button" className="wkt-set" onClick={() => loadRoutine(r)}>
                      <span className="wkt-set__name">{t(`workout.routines.${r.id}.name`)}</span>
                      <span className="wkt-set__meta">{metaText(list)}</span>
                      <span className="wkt-set__desc">{t(`workout.routines.${r.id}.desc`)}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>

          {state.saved.length > 0 && (
            <section aria-labelledby="wkt-saved">
              <h2 className="wkt-side__title" id="wkt-saved">
                {t('workout.savedTitle')}
              </h2>
              <ul className="wkt-sets">
                {state.saved.map((w) => (
                  <li key={w.id} className="wkt-saved">
                    <button type="button" className="wkt-set" aria-current={state.savedId === w.id || undefined} onClick={() => loadSaved(w)}>
                      <span className="wkt-set__name">{w.name}</span>
                      <span className="wkt-set__meta">{metaText(w.blocks)}</span>
                    </button>
                    <button type="button" className="wkt-saved__delete" onClick={() => deleteSaved(w.id)}>
                      {confirmId === w.id ? t('workout.confirmDelete') : t('workout.delete')}
                      <span className="sr-only">{w.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </section>
  )
}
