import { describe, expect, it } from 'vitest'
import { answerCredit, compareItems, recordTest, scoreTest, skillRecord, testStatus } from './proficiency.js'

const RULES = { fast: 3000, slow: 10000, floor: 0.2, forgotten: 0.5, history: 30 }
const right = (key, ms = 1000) => ({ key, correct: true, ms, choices: 12 })
const wrong = (key) => ({ key, correct: false, ms: 1000, choices: 12 })
const skip = (key) => ({ key, correct: false, skipped: true, ms: 1000, choices: 12 })

describe('teste de nível', () => {
  it('certa e rápida vale 1; devagar vale menos, até o piso', () => {
    expect(answerCredit(right('a', 2900), RULES)).toBe(1)
    expect(answerCredit(right('a', 6500), RULES)).toBeCloseTo(0.6)
    expect(answerCredit(right('a', 30000), RULES)).toBe(0.2)
  })

  it('errar tira ponto e "não sei" vale zero', () => {
    expect(answerCredit(wrong('a'), RULES)).toBeCloseTo(-1 / 11)
    expect(answerCredit(skip('a'), RULES)).toBe(0)
  })

  it('chutar tudo dá zero na média', () => {
    // 12 opções: 1 em 12 sai certo
    const answers = Array.from({ length: 1200 }, (_, i) => (i % 12 === 0 ? right(`k${i}`) : wrong(`k${i}`)))
    expect(scoreTest(answers, RULES).score).toBeCloseTo(0, 5)
  })

  it('domínio total = tudo certo em até 3 s', () => {
    const answers = Array.from({ length: 78 }, (_, i) => right(`k${i}`, 2500))
    const result = scoreTest(answers, RULES)
    expect(result.score).toBe(1)
    expect(result.fast).toBe(78)
  })

  it('o resultado nunca fica abaixo de zero', () => {
    expect(scoreTest([wrong('a'), wrong('b')], RULES).score).toBe(0)
  })

  it('mostra o que esqueceu e o que aprendeu desde o teste anterior', () => {
    const before = { a: 1, b: 0.8, c: 0, d: -0.09 }
    const now = { a: -0.09, b: 0.7, c: 1, d: 0 }
    expect(compareItems(before, now, RULES)).toEqual({ forgotten: ['a'], learned: ['c'] })
  })

  it('o primeiro teste é livre; o próximo pede treino', () => {
    let record = skillRecord({}, 'fretboard')
    expect(testStatus(record, 100).available).toBe(true)
    record = recordTest(record, [right('a'), wrong('b')], 1000, RULES).record
    expect(testStatus(record, 100)).toEqual({ available: false, remaining: 100, first: false })
    expect(testStatus({ ...record, practice: 100 }, 100).available).toBe(true)
  })

  it('o teste novo substitui o anterior: errar o que sabia faz a nota cair', () => {
    const first = recordTest(skillRecord({}, 'fretboard'), [right('a'), right('b')], 1000, RULES)
    expect(first.record.score).toBe(1)
    expect(first.result.previous).toBe(null)
    const second = recordTest(first.record, [right('a'), wrong('b')], 2000, RULES)
    expect(second.record.score).toBeLessThan(0.5)
    expect(second.record.best).toBe(1)
    expect(second.result.previous).toBe(1)
    expect(second.result.forgotten).toEqual(['b'])
    expect(second.record.history).toHaveLength(2)
  })
})
