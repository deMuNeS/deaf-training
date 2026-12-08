import { describe, expect, it } from 'vitest'
import { applyAnswer, canProbe, DOMAINS, pickProbe, probeCredit, skillRecord, skillScore } from './proficiency.js'

const RULES = {
  fast: 3000,
  slow: 10000,
  floor: 0.2,
  chance: 0.5,
  unseenMs: 3600000,
  reprobeMs: 12 * 3600000,
  forgotten: 0.5,
  changesKept: 30,
}
const HOUR = 3600000
const empty = () => skillRecord({}, 'fretboard')
const always = () => 0 // "sorteio" que sempre mede e pega o primeiro

describe('medição discreta do domínio', () => {
  it('certa e rápida vale 1; devagar vale menos, até o piso', () => {
    expect(probeCredit({ correct: true, ms: 2900 }, RULES)).toBe(1)
    expect(probeCredit({ correct: true, ms: 6500 }, RULES)).toBeCloseTo(0.6)
    expect(probeCredit({ correct: true, ms: 30000 }, RULES)).toBe(0.2)
  })

  it('errar tira ponto (anula o chute); mostrar a resposta vale zero', () => {
    expect(probeCredit({ correct: false, ms: 1000, choices: 12 }, RULES)).toBeCloseTo(-1 / 11)
    expect(probeCredit({ correct: false, ms: 1000, choices: null }, RULES)).toBe(0) // no violão não dá para chutar
    expect(probeCredit({ correct: false, skipped: true, ms: 1000, choices: 12 }, RULES)).toBe(0)
  })

  it('chutar tudo dá zero na média', () => {
    const credits = Array.from({ length: 1200 }, (_, i) => probeCredit({ correct: i % 12 === 0, ms: 1000, choices: 12 }, RULES))
    expect(credits.reduce((a, b) => a + b, 0)).toBeCloseTo(0, 5)
  })

  it('só mede o que não apareceu na última hora e não foi medido nas últimas 12 h', () => {
    let record = empty()
    expect(canProbe(record, '0-3', 0, RULES)).toBe(true)
    record = applyAnswer(record, '0-3', { probe: false }, 10 * HOUR, RULES) // apareceu no treino
    expect(canProbe(record, '0-3', 10.5 * HOUR, RULES)).toBe(false)
    expect(canProbe(record, '0-3', 11 * HOUR, RULES)).toBe(true)
    record = applyAnswer(record, '0-3', { probe: true, credit: 1 }, 11 * HOUR, RULES)
    expect(canProbe(record, '0-3', 20 * HOUR, RULES)).toBe(false) // medido há menos de 12 h
    expect(canProbe(record, '0-3', 23 * HOUR, RULES)).toBe(true)
  })

  it('metade das perguntas mede, e o que nunca foi medido vem primeiro', () => {
    let record = applyAnswer(empty(), 'a', { probe: true, credit: 1 }, 0, RULES)
    const now = 13 * HOUR
    expect(pickProbe(record, ['a', 'b'], now, always, RULES)).toBe('b')
    expect(pickProbe(record, ['a', 'b'], now, () => 0.9, RULES)).toBe(null) // desta vez é pergunta normal
    record = applyAnswer(record, 'b', { probe: false }, now, RULES)
    expect(pickProbe(record, ['b'], now, always, RULES)).toBe(null) // acabou de aparecer
  })

  it('a medição nova substitui a anterior e anota o que esqueceu e o que aprendeu', () => {
    let record = applyAnswer(empty(), 'a', { probe: true, credit: 1 }, 0, RULES)
    record = applyAnswer(record, 'b', { probe: true, credit: -0.09 }, 0, RULES)
    record = applyAnswer(record, 'a', { probe: true, credit: -0.09 }, 13 * HOUR, RULES)
    record = applyAnswer(record, 'b', { probe: true, credit: 0.9 }, 13 * HOUR, RULES)
    expect(record.items.a.c).toBe(-0.09)
    expect(record.changes.map((c) => [c.key, c.change])).toEqual([
      ['a', 'learned'], // primeira medição já certa conta como aprendido
      ['a', 'forgotten'],
      ['b', 'learned'],
    ])
  })

  it('domínio = soma das notas de todos os itens; o que nunca foi medido vale 0', () => {
    const keys = DOMAINS.fretboard
    expect(keys).toHaveLength(78)
    let record = empty()
    keys.slice(0, 39).forEach((key) => (record = applyAnswer(record, key, { probe: true, credit: 1 }, 0, RULES)))
    expect(skillScore(record, 'fretboard')).toBeCloseTo(0.5)
    keys.forEach((key) => (record = applyAnswer(record, key, { probe: true, credit: 1 }, 0, RULES)))
    expect(skillScore(record, 'fretboard')).toBe(1)
  })

  it('aceita o formato antigo (teste de nível) sem perder o resultado', () => {
    const old = { fretboard: { score: 1, at: 5, items: { '0-3': 1 } } }
    expect(skillRecord(old, 'fretboard').items['0-3']).toEqual({ c: 1, at: 5 })
  })

  it('cada habilidade tem a sua lista de itens', () => {
    expect(DOMAINS.ear).toHaveLength(33)
    expect(DOMAINS.chords).toHaveLength(22)
    expect(DOMAINS.technique.length).toBeGreaterThan(80) // 15 exercícios e os desenhos das escalas
    expect(DOMAINS.technique).toContain('scale-minorPentatonic-1')
    expect(DOMAINS.theory).toHaveLength(63)
  })

  it('técnica: exercícios e escalas pesam metade cada', () => {
    const exercises = DOMAINS.technique.filter((key) => key.startsWith('ex-'))
    const items = Object.fromEntries(exercises.map((key) => [key, { c: 1, at: 1 }]))
    expect(skillScore({ items }, 'technique')).toBeCloseTo(0.5)
  })

  it('as escalas medidas antes contam para técnica', () => {
    const old = { scales: { items: { 'blues-2': { c: 1, at: 3 } }, seen: { 'blues-2': 3 }, changes: [{ key: 'blues-2', change: 'learned', at: 3 }] } }
    const record = skillRecord(old, 'technique')
    expect(record.items['scale-blues-2']).toEqual({ c: 1, at: 3 })
    expect(record.changes[0].key).toBe('scale-blues-2')
    expect(skillRecord({ ...old, technique: { items: {} } }, 'technique').items).toEqual({}) // depois de salva, não junta de novo
  })
})
