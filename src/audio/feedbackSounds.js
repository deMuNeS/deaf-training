// Sons de acerto e de erro dos treinos. Curtos e baixos, sem cara de joguinho:
// acerto = dois toques suaves de sino (subindo uma quinta); erro = um "tum" grave e abafado.
// Sintetizados na hora (Web Audio), sem arquivos de som.

import { getSetting } from '../settings/settings.js'

let ctx = null

function audio() {
  ctx ??= new AudioContext() // criado só no primeiro clique (som desligado até lá)
  ctx.resume()
  return ctx
}

// Um toque: ataque rápido e queda exponencial (como algo batido, não como tecla de teclado)
function hit(c, out, { freq, start, decay, gain = 1, type = 'sine', glideTo }) {
  const osc = c.createOscillator()
  osc.type = type
  osc.frequency.setValueAtTime(freq, start)
  if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, start + decay)
  const env = c.createGain()
  env.gain.setValueAtTime(0, start)
  env.gain.linearRampToValueAtTime(gain, start + 0.005)
  env.gain.exponentialRampToValueAtTime(0.0001, start + decay)
  osc.connect(env).connect(out)
  osc.start(start)
  osc.stop(start + decay + 0.05)
}

export const CORRECT_SOUND_MS = 450
export const WRONG_SOUND_MS = 300

export function playCorrect(volume = 1) {
  if (!getSetting('sounds')) return // desligados em Configurações
  const c = audio()
  const t = c.currentTime + 0.01
  const out = c.createGain()
  out.gain.value = 0.14 * volume
  out.connect(c.destination)
  // Lá e Mi agudos, um logo depois do outro; o parcial 2,76× dá o brilho de sino e some rápido
  for (const [freq, delay] of [
    [880, 0],
    [1318.5, 0.07],
  ]) {
    hit(c, out, { freq, start: t + delay, decay: 0.38 })
    hit(c, out, { freq: freq * 2.76, start: t + delay, decay: 0.1, gain: 0.12 })
  }
}

export function playWrong(volume = 1) {
  if (!getSetting('sounds')) return
  const c = audio()
  const t = c.currentTime + 0.01
  const muffle = c.createBiquadFilter()
  muffle.type = 'lowpass'
  muffle.frequency.value = 700
  const out = c.createGain()
  out.gain.value = 0.22 * volume
  muffle.connect(out).connect(c.destination)
  // Duas notas graves a meio tom de distância, caindo: soa como um "não" sem ser alarme
  hit(c, muffle, { freq: 180, glideTo: 120, start: t, decay: 0.26, type: 'triangle' })
  hit(c, muffle, { freq: 191, glideTo: 127, start: t, decay: 0.26, gain: 0.7, type: 'triangle' })
}
