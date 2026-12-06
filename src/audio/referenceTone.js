// Som de referência do afinador: uma "corda" sintetizada na nota pedida.
// Onda com harmônicos passando por um filtro que vai fechando, como uma corda que perde o brilho.

const DURATION = 2.4 // s

let ctx = null
let current = null

export function playReference(freq, volume = 0.5) {
  ctx ??= new AudioContext() // criado só no primeiro clique (som desligado até lá)
  ctx.resume()
  current?.stop() // uma nota por vez

  const t = ctx.currentTime
  const osc = ctx.createOscillator()
  const filter = ctx.createBiquadFilter()
  const gain = ctx.createGain()

  osc.type = 'sawtooth'
  osc.frequency.value = freq
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(Math.min(freq * 8, 12000), t)
  filter.frequency.exponentialRampToValueAtTime(Math.max(freq * 1.5, 200), t + DURATION)
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.008) // ataque rápido, como uma palheta
  gain.gain.exponentialRampToValueAtTime(0.0001, t + DURATION)

  osc.connect(filter).connect(gain).connect(ctx.destination)
  osc.start(t)
  osc.stop(t + DURATION)

  const note = {
    stop() {
      gain.gain.cancelScheduledValues(ctx.currentTime)
      gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.02)
      osc.stop(ctx.currentTime + 0.1)
    },
  }
  current = note
  osc.onended = () => {
    if (current === note) current = null
  }
}
