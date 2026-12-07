import { describe, expect, it } from 'vitest'
import { earLevel, recordAnswer } from './earProgress.js'

const NOW = Date.UTC(2026, 0, 1)
const EMPTY = { items: {}, count: { reference: 3, pure: 3 }, recent: { reference: [], pure: [] }, reps: 0, practiceMs: 0 }
const answer = (progress, correct, extra = {}) =>
  recordAnswer(progress, { mode: 'reference', pc: 0, correct, ms: 2000, now: NOW, ...extra })

describe('progresso do treino de ouvido', () => {
  it('20 respostas com 90% de acerto liberam uma nota nova', () => {
    let p = EMPTY
    let unlocked = false
    for (let i = 0; i < 20; i++) ({ progress: p, unlocked } = answer(p, i !== 5 && i !== 9))
    expect(unlocked).toBe(true)
    expect(p.count.reference).toBe(4)
    expect(p.recent.reference).toEqual([]) // recomeça a contar
    expect(p.count.pure).toBe(3) // o outro modo não muda
  })

  it('com "todas as notas" a resposta conta para o domínio, mas não libera notas', () => {
    let p = EMPTY
    for (let i = 0; i < 25; i++) p = answer(p, true, { tracked: false }).progress
    expect(p.count.reference).toBe(3)
    expect(p.items['reference-0'].reps).toBe(25)
  })

  it('nível sobe com acertos e é 0 sem treino', () => {
    expect(earLevel(EMPTY, NOW)).toBe(0)
    expect(earLevel(answer(EMPTY, true).progress, NOW)).toBeGreaterThan(0)
  })
})
