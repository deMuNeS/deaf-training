import { describe, expect, it } from 'vitest'
import { noteToMidi } from '../music/notes.js'
import { INSTRUMENTS } from '../music/tunings.js'
import { allSampleFiles, sampleFor } from './referenceTone.js'

describe('gravações do som de referência', () => {
  it('escolhe a gravação mais próxima e a velocidade certa', () => {
    expect(sampleFor('guitar', 40)).toEqual({ file: 'acoustic_guitar_steel/E2.mp3', rate: 1 }) // Mi grave
    const { file, rate } = sampleFor('guitar', 41) // F2: toca o E2 meio tom mais rápido... ou o Gb2 mais devagar
    expect(['acoustic_guitar_steel/E2.mp3', 'acoustic_guitar_steel/Gb2.mp3']).toContain(file)
    expect(Math.abs(12 * Math.log2(rate))).toBeCloseTo(1)
    expect(sampleFor('bass5', 23).file).toBe('electric_bass_finger/B0.mp3') // Si grave do baixo de 5
    expect(sampleFor('ukulele', 67).file).toBe('acoustic_guitar_nylon/G4.mp3')
  })

  it('toda corda de toda afinação tem gravação a no máximo 1 semitom', () => {
    for (const instrument of INSTRUMENTS) {
      for (const tuning of instrument.tunings) {
        for (const note of tuning.notes) {
          const { rate } = sampleFor(instrument.id, noteToMidi(note))
          expect(Math.abs(12 * Math.log2(rate)), `${instrument.id} ${tuning.id} ${note}`).toBeLessThanOrEqual(1)
        }
      }
    }
  })

  it('lista 52 gravações', () => {
    expect(allSampleFiles()).toHaveLength(52)
  })
})
