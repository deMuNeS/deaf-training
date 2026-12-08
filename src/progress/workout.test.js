import { describe, expect, it } from 'vitest'
import { WORKOUT, XP } from '../config.js'
import {
  activityOf,
  addTime,
  blockDone,
  cleanBlocks,
  clampAmount,
  closeBlock,
  countPractice,
  makeBlock,
  moveBlock,
  routineBlocks,
  runFinished,
  runSummary,
  startRun,
  stepAmount,
  storeDraft,
  suggestBlocks,
  workoutMinutes,
} from './workout.js'

describe('montar o treino', () => {
  it('toda atividade e toda rotina pronta são válidas', () => {
    for (const a of WORKOUT.activities) {
      expect(WORKOUT.units[a.unit]).toBeTruthy()
      if (a.unit !== 'minutes') expect(a.seconds).toBeGreaterThan(0)
    }
    for (const r of WORKOUT.routines) {
      for (const [id, amount] of r.blocks) {
        expect(activityOf(id)).toBeTruthy()
        expect(clampAmount(id, amount)).toBe(amount)
      }
    }
    for (const id of Object.values(WORKOUT.main)) expect(activityOf(id)).toBeTruthy()
  })

  it('quantidade fica nos limites e no passo da unidade', () => {
    expect(clampAmount('fretboard', 52)).toBe(50) // perguntas de 5 em 5
    expect(clampAmount('fretboard', 1)).toBe(5)
    expect(clampAmount('fretboard', 9999)).toBe(200)
    expect(clampAmount('chromatic', 0)).toBe(1)
    expect(clampAmount('chromatic', 'x')).toBe(activityOf('chromatic').amount)
    expect(stepAmount(makeBlock('fretboard', 30), 1).amount).toBe(35)
    expect(stepAmount(makeBlock('chromatic', 1), -1).amount).toBe(1)
  })

  it('limpa a lista salva', () => {
    const list = cleanBlocks([{ activity: 'fretboard', amount: 12 }, { activity: 'nada', amount: 3 }, null])
    expect(list).toEqual([{ activity: 'fretboard', amount: 10 }])
    expect(cleanBlocks('x')).toEqual([])
    expect(cleanBlocks(Array(20).fill({ activity: 'theory', amount: 5 }))).toHaveLength(WORKOUT.maxBlocks)
  })

  it('estima a duração', () => {
    // 50 notas × 5 s + 5 min de progressões = 250 s + 300 s ≈ 9 min
    expect(workoutMinutes([makeBlock('fretboard', 50), makeBlock('progressions', 5)])).toBe(9)
    expect(workoutMinutes([])).toBe(0)
    const full = routineBlocks(WORKOUT.routines.find((r) => r.id === 'full'))
    expect(workoutMinutes(full)).toBeGreaterThan(20)
  })

  it('muda a ordem dos blocos', () => {
    const a = makeBlock('fretboard')
    const b = makeBlock('theory')
    expect(moveBlock([a, b], 0, 1)).toEqual([b, a])
    expect(moveBlock([a, b], 0, -1)).toEqual([a, b])
  })

  it('sugere as habilidades mais fracas que faltam e o aquecimento', () => {
    const levels = { fretboard: 0.8, technique: 0.5, ear: 0.1, chords: 0.3, theory: 0.9 }
    const blocks = [makeBlock('fretboard')]
    const out = suggestBlocks(levels, blocks)
    expect(out.map((s) => s.reason)).toEqual(['warmup', 'weak', 'weak'])
    expect(out[1].block.activity).toBe('earNote') // ouvido é a mais fraca
    expect(out[2].block.activity).toBe('chordQuiz')
    // já começa pela técnica: sem aquecimento; habilidade que já está no treino não é sugerida
    const withEar = suggestBlocks(levels, [makeBlock('chromatic'), makeBlock('earNote')])
    expect(withEar.map((s) => s.block.activity)).toEqual(['chordQuiz', 'fretboard'])
    // treino vazio: só as mais fracas
    expect(suggestBlocks({}, []).map((s) => s.reason)).toEqual(['weak', 'weak'])
  })

  it('salva o rascunho: cria um novo ou atualiza o de onde veio', () => {
    const state = { name: 'Terça', blocks: [makeBlock('theory')], savedId: null, saved: [] }
    const one = storeDraft(state, 'a')
    expect(one.saved).toEqual([{ id: 'a', name: 'Terça', blocks: state.blocks }])
    expect(one.savedId).toBe('a')
    const two = storeDraft({ ...one, name: 'Quarta' }, 'b')
    expect(two.saved).toHaveLength(1)
    expect(two.saved[0].name).toBe('Quarta')
  })
})

describe('rodar o treino', () => {
  it('conta as respostas da habilidade do bloco e fecha com XP', () => {
    let run = startRun([makeBlock('fretboard', 5), makeBlock('chromatic', 2)])
    run = countPractice(run, { skill: 'ear', correct: true }) // outra habilidade: não conta
    expect(run.done).toBe(0)
    for (let i = 0; i < 5; i++) run = countPractice(run, { skill: 'fretboard', correct: i > 0, ms: 3000 })
    expect(blockDone(run)).toBe(true)
    run = closeBlock(run)
    expect(run.results[0]).toMatchObject({ completed: true, answers: 5, correct: 4, xp: XP.workoutBlock, ms: 0 })
    expect(run.index).toBe(1)
  })

  it('bloco por tempo: relógio, XP por minuto e o tempo que as ferramentas não contaram', () => {
    let run = startRun([makeBlock('chromatic', 2)])
    run = countPractice(run, { skill: 'technique', correct: true, ms: 10000 }) // uma volta com o microfone
    expect(run.done).toBe(0) // resposta não adianta o relógio
    run = addTime(run, 90000)
    expect(blockDone(run)).toBe(false)
    run = addTime(run, 60000)
    expect(blockDone(run)).toBe(true)
    run = closeBlock(run)
    expect(run.results[0]).toMatchObject({ completed: true, done: 120000, xp: XP.workoutBlock + 2 * XP.workoutMinute, ms: 110000 })
    expect(runFinished(run)).toBe(true)
  })

  it('pular ou encerrar: os minutos feitos contam, o bônus do bloco não', () => {
    let run = startRun([makeBlock('progressions', 5), makeBlock('theory', 10)])
    run = addTime(run, 130000)
    run = closeBlock(run)
    expect(run.results[0]).toMatchObject({ completed: false, xp: 2 * XP.workoutMinute })
    run = closeBlock(run) // teoria pulada sem nenhuma resposta
    expect(run.results[1]).toMatchObject({ completed: false, xp: 0 })
    expect(runSummary(run)).toMatchObject({ completed: 0, total: 2, bonus: 0 })
  })

  it('bônus só com o treino inteiro feito', () => {
    let run = startRun([makeBlock('theory', 5)])
    for (let i = 0; i < 5; i++) run = countPractice(run, { skill: 'theory', correct: true })
    run = closeBlock(run)
    expect(runSummary(run)).toEqual({ completed: 1, total: 1, answers: 5, correct: 5, bonus: XP.workoutDone })
  })
})
