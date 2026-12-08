import { describe, expect, it } from 'vitest'
import { pcOf } from './fretboard.js'
import {
  capoKey,
  keyScale,
  keySignature,
  keyWithSignature,
  pcOfName,
  relativeMinor,
  signatureNotes,
  spelledField,
  spellInterval,
} from './theory.js'
import { makeQuestion, randomKey, THEORY_DOMAIN, THEORY_TOPICS, topicKeys, topicOf } from './theoryQuiz.js'

// Sorteio previsível (para os testes darem sempre o mesmo resultado)
function seeded(seed) {
  let x = seed
  return () => {
    x = (x * 1103515245 + 12345) % 2147483648
    return x / 2147483648
  }
}

describe('intervalos com a letra certa', () => {
  it('cada intervalo anda as letras certas', () => {
    expect(spellInterval('C', 4)).toBe('E')
    expect(spellInterval('D', 4)).toBe('F#')
    expect(spellInterval('F', 5)).toBe('Bb')
    expect(spellInterval('Eb', 7)).toBe('Bb')
    expect(spellInterval('C', 6)).toBe('F#') // trítono como 4ª aumentada
    expect(spellInterval('A', 3)).toBe('C')
    expect(spellInterval('G', 12)).toBe('G')
  })

  it('a nota escrita tem mesmo a distância pedida', () => {
    for (const root of ['C', 'D', 'E', 'F', 'G', 'A', 'B', 'Bb', 'Eb', 'F#']) {
      for (let n = 1; n <= 12; n++) expect((pcOfName(spellInterval(root, n)) - pcOfName(root) + 12) % 12).toBe(n % 12)
    }
  })
})

describe('tons e círculo das quintas', () => {
  it('armaduras', () => {
    expect(keySignature(0)).toBe(0)
    expect(keySignature(4)).toBe(4) // Mi maior: 4 sustenidos
    expect(keySignature(5)).toBe(-1) // Fá maior: 1 bemol
    expect(keySignature(1)).toBe(-5) // Ré bemol maior
    expect(keySignature(9, 'minor')).toBe(0) // Lá menor
    expect(keySignature(4, 'minor')).toBe(1) // Mi menor
    expect(signatureNotes(3)).toEqual(['F#', 'C#', 'G#'])
    expect(signatureNotes(-2)).toEqual(['Bb', 'Eb'])
  })

  it('o tom de cada armadura, e as relativas', () => {
    for (let pc = 0; pc < 12; pc++) expect(keyWithSignature(keySignature(pc))).toBe(pc)
    expect(keyWithSignature(-3, 'minor')).toBe(0) // Dó menor tem 3 bemóis
    expect(relativeMinor(0)).toBe(9)
    expect(relativeMinor(7)).toBe(4)
  })

  it('as notas do tom batem com a armadura', () => {
    for (let pc = 0; pc < 12; pc++) {
      const notes = keyScale(pc)
      const count = keySignature(pc)
      const marked = notes.filter((n) => n.length > 1)
      expect(marked).toHaveLength(Math.abs(count))
      expect(marked.every((n) => n.endsWith(count > 0 ? '#' : 'b'))).toBe(true)
    }
  })

  it('campo harmônico com nomes certos', () => {
    expect(spelledField(2).map((c) => c.name + c.type)).toEqual(['Dmaj', 'Emin', 'F#min', 'Gmaj', 'Amaj', 'Bmin', 'C#dim'])
    expect(spelledField(5).map((c) => c.name)).toEqual(['F', 'G', 'A', 'Bb', 'C', 'D', 'E'])
  })

  it('capotraste: cada casa sobe meio tom', () => {
    expect(capoKey(7, 3)).toBe(10) // desenhos de G com capo na 3 = Bb
    expect(capoKey(0, 2)).toBe(2)
  })
})

describe('perguntas do treino de teoria', () => {
  it('o domínio tem 63 itens, em 6 assuntos', () => {
    expect(THEORY_DOMAIN).toHaveLength(63)
    expect(new Set(THEORY_DOMAIN).size).toBe(63)
    expect(THEORY_DOMAIN.every((key) => topicOf(key) && topicOf(key) !== 'progressions')).toBe(true)
  })

  it('toda pergunta tem uma resposta certa e opções sem repetir', () => {
    const rand = seeded(7)
    for (const key of topicKeys(THEORY_TOPICS)) {
      for (let i = 0; i < 6; i++) {
        const q = makeQuestion(key, rand)
        expect(q.key).toBe(key)
        expect(q.choices.length).toBeGreaterThanOrEqual(3)
        expect(q.answer).toBeGreaterThanOrEqual(0)
        expect(new Set(q.choices.map((c) => JSON.stringify(c))).size).toBe(q.choices.length)
      }
    }
  })

  it('a resposta do intervalo no braço é a distância entre as duas casas', () => {
    const rand = seeded(3)
    for (let n = 1; n <= 12; n++) {
      const q = makeQuestion(`fret-${n}`, rand)
      expect(q.choices[q.answer]).toBe(n)
      const [a, b] = q.board.marks
      const open = [40, 45, 50, 55, 59, 64]
      expect(open[b.string] + b.fret - (open[a.string] + a.fret)).toBe(n)
    }
  })

  it('perguntas de tom: a armadura certa', () => {
    const rand = seeded(11)
    for (let i = 0; i < 40; i++) {
      const q = makeQuestion('key-4', rand)
      if (q.variant === 'keyAccidentals') expect(q.choices[q.answer]).toBe(4)
      if (q.variant === 'relativeMinor') expect(q.choices[q.answer]).toEqual({ pc: 1, mode: 'minor' })
      if (q.variant === 'circleNext') expect(q.choices[q.answer]).toEqual({ pc: 11, mode: 'major' })
    }
  })

  it('perguntas comuns misturam os assuntos escolhidos', () => {
    const rand = seeded(5)
    const topics = new Set(Array.from({ length: 200 }, () => topicOf(randomKey(['intervals', 'keys'], rand))))
    expect([...topics].sort()).toEqual(['intervals', 'keys'])
    expect(pcOf(61)).toBe(1)
  })
})
