import { describe, expect, it } from 'vitest'
import { intervalBetween } from './intervals.js'
import { centsBetween, frequencyToMidi, midiToFrequency, midiToName, nearestNote, noteToMidi, toSolfege } from './notes.js'
import { inScale, scaleDegrees, scalePitchClasses } from './scales.js'
import { closestString, getInstrument, getTuning, INSTRUMENTS, shiftNote } from './tunings.js'

describe('notas', () => {
  it('converte nome em MIDI e de volta', () => {
    expect(noteToMidi('C4')).toBe(60)
    expect(noteToMidi('A4')).toBe(69)
    expect(noteToMidi('E2')).toBe(40)
    expect(noteToMidi('Eb2')).toBe(39)
    expect(noteToMidi('D#2')).toBe(39)
    expect(noteToMidi('Cb4')).toBe(59)
    expect(noteToMidi('B#3')).toBe(60)
    expect(noteToMidi('H2')).toBe(null)
    expect(midiToName(40)).toBe('E2')
    expect(midiToName(39, { flats: true })).toBe('Eb2')
    expect(midiToName(21)).toBe('A0')
  })

  it('converte MIDI em frequência', () => {
    expect(midiToFrequency(69)).toBe(440)
    expect(midiToFrequency(57)).toBeCloseTo(220)
    expect(midiToFrequency(40)).toBeCloseTo(82.407, 3) // 6ª corda do violão
    expect(midiToFrequency(69, 432)).toBe(432)
  })

  it('converte frequência em nota e cents', () => {
    expect(frequencyToMidi(440)).toBe(69)
    expect(nearestNote(82.41).midi).toBe(40)
    expect(Math.abs(nearestNote(82.41).cents)).toBeLessThan(1)
    expect(nearestNote(445).cents).toBeCloseTo(19.56, 1) // 445 Hz = Lá um pouco agudo
    expect(nearestNote(432, 432).cents).toBeCloseTo(0)
    expect(centsBetween(880, 440)).toBeCloseTo(1200)
    expect(centsBetween(440, 466.16)).toBeCloseTo(-100, 0)
  })
})

describe('nomes em Dó Ré Mi', () => {
  it('troca a letra e mantém acidente e oitava', () => {
    expect(toSolfege('C')).toBe('Dó')
    expect(toSolfege('F♯')).toBe('Fá♯')
    expect(toSolfege('B♭3')).toBe('Si♭3')
    expect(toSolfege('G#', 'pt-BR')).toBe('Sol#')
  })
  it('em inglês fica sem acento', () => {
    expect(toSolfege('A', 'en')).toBe('La')
    expect(toSolfege('E♭', 'en')).toBe('Mi♭')
  })
})

describe('intervalos e escalas', () => {
  it('acha o intervalo entre duas notas', () => {
    expect(intervalBetween(60, 67).id).toBe('P5')
    expect(intervalBetween(67, 60).id).toBe('P5')
    expect(intervalBetween(60, 72).id).toBe('P8')
    expect(intervalBetween(60, 63).id).toBe('m3')
  })

  it('monta escalas', () => {
    expect(scalePitchClasses(0, 'major')).toEqual([0, 2, 4, 5, 7, 9, 11])
    expect(scalePitchClasses(9, 'minorPentatonic')).toEqual([9, 0, 2, 4, 7]) // Lá menor pentatônica
    expect(scaleDegrees('blues')).toEqual(['1', 'b3', '4', 'b5', '5', 'b7'])
    expect(inScale(61, 0, 'major')).toBe(false) // C# fora de Dó maior
    expect(inScale(64, 0, 'major')).toBe(true)
  })
})

describe('afinações', () => {
  it('todas as notas das afinações são válidas', () => {
    for (const instrument of INSTRUMENTS) {
      for (const tuning of instrument.tunings) {
        for (const note of tuning.notes) expect(noteToMidi(note), `${instrument.id}/${tuning.id}/${note}`).not.toBe(null)
      }
    }
  })

  it('cai na afinação padrão quando o id não existe', () => {
    const guitar = getInstrument('guitar')
    expect(getTuning(guitar, 'naoExiste').id).toBe('standard')
    expect(getInstrument('naoExiste').id).toBe('guitar')
  })

  it('sobe e desce notas mantendo bemol', () => {
    expect(shiftNote('E2', -2)).toBe('D2')
    expect(shiftNote('Eb2', -1)).toBe('D2')
    expect(shiftNote('Eb2', 1)).toBe('E2')
    expect(shiftNote('E2', 1)).toBe('F2')
    expect(shiftNote('B3', 1)).toBe('C4')
  })

  it('acha a corda mais próxima do som tocado', () => {
    const notes = getTuning(getInstrument('guitar'), 'standard').notes
    expect(closestString(82.41, notes).index).toBe(0) // Mi grave
    expect(closestString(110, notes).index).toBe(1) // Lá
    const high = closestString(335, notes) // Mi agudo um pouco agudo demais (o certo é 329,6 Hz)
    expect(high.index).toBe(5)
    expect(high.cents).toBeGreaterThan(20)
    expect(closestString(432, ['A4'], 432).cents).toBeCloseTo(0)
  })
})
