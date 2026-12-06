// Som de referência do afinador: uma corda dedilhada sintetizada (algoritmo Karplus-Strong).
// Como funciona: um "estalo" de ruído do tamanho de um período da nota fica dando voltas numa fila;
// a cada volta ele é suavizado um pouco. O que sobra soa como uma corda: brilhante no ataque, morrendo aos poucos.
// Cada instrumento tem seu timbre (mais ou menos brilho, duração e "caixa").

// brightness: brilho do ataque (0 a 1); sustain: s até sumir; pluck: onde a palheta bate (0,5 = no meio da corda);
// tone: corte dos agudos (Hz); body / bodyGain: ressonância da caixa (Hz / dB)
const PROFILES = {
  guitar: { brightness: 0.6, sustain: 2.8, pluck: 0.16, tone: 5000, body: 110, bodyGain: 4 },
  guitar7: { brightness: 0.55, sustain: 2.8, pluck: 0.16, tone: 4500, body: 100, bodyGain: 4 },
  guitar12: { brightness: 0.7, sustain: 3, pluck: 0.14, tone: 6000, body: 110, bodyGain: 3 },
  cavaco: { brightness: 0.85, sustain: 1.4, pluck: 0.2, tone: 7000, body: 420, bodyGain: 5 },
  bass4: { brightness: 0.35, sustain: 3.5, pluck: 0.12, tone: 1800, body: 80, bodyGain: 3 },
  bass5: { brightness: 0.35, sustain: 3.5, pluck: 0.12, tone: 1800, body: 70, bodyGain: 3 },
  ukulele: { brightness: 0.4, sustain: 1.3, pluck: 0.22, tone: 3500, body: 320, bodyGain: 5 },
}

let ctx = null
let current = null

// Gera a corda numa "fita" de áudio (AudioBuffer). Função de cálculo, roda em poucos milissegundos.
export function renderString(sampleRate, freq, profile) {
  const period = sampleRate / freq
  // A suavização faz a média com a amostra seguinte: o período real é L − 0,5.
  // L é inteiro, então a nota sai um pouco desafinada; isso é corrigido depois com a velocidade de reprodução.
  const L = Math.max(2, Math.floor(period + 0.5))
  const duration = Math.min(4, profile.sustain * 1.15)
  const out = new Float32Array(Math.floor(sampleRate * duration))

  // 1. O estalo inicial: ruído, mais escuro ou mais brilhante conforme o instrumento
  const line = new Float32Array(L)
  let smooth = 0
  for (let i = 0; i < L; i++) {
    smooth += profile.brightness * (Math.random() * 2 - 1 - smooth)
    line[i] = smooth
  }
  // 2. Ponto onde a palheta bate: tira alguns harmônicos, como numa corda de verdade
  const offset = Math.max(1, Math.round(L * profile.pluck))
  const excited = line.map((v, i) => v - line[(i + offset) % L])
  let peak = 0
  for (const v of excited) peak = Math.max(peak, Math.abs(v))
  for (let i = 0; i < L; i++) line[i] = excited[i] / (peak || 1)

  // 3. As voltas: cada período perde um pouco de energia (some em "sustain" segundos, em -60 dB)
  const f0 = sampleRate / (L - 0.5)
  const decay = Math.pow(0.001, 1 / (f0 * profile.sustain))
  let index = 0
  for (let n = 0; n < out.length; n++) {
    const next = index + 1 === L ? 0 : index + 1
    out[n] = line[index]
    line[index] = decay * 0.5 * (line[index] + line[next])
    index = next
  }
  return { samples: out, rate: freq / f0, duration }
}

export function playReference(freq, instrumentId = 'guitar', volume = 0.7) {
  ctx ??= new AudioContext() // criado só no primeiro clique (som desligado até lá)
  ctx.resume()
  current?.stop() // uma nota por vez

  const profile = PROFILES[instrumentId] ?? PROFILES.guitar
  const { samples, rate, duration } = renderString(ctx.sampleRate, freq, profile)
  const buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate)
  buffer.copyToChannel(samples, 0)

  const source = ctx.createBufferSource()
  source.buffer = buffer
  source.playbackRate.value = rate // acerta a afinação exata

  // Caixa do instrumento: um reforço nos graves da caixa e um corte nos agudos
  const body = ctx.createBiquadFilter()
  body.type = 'peaking'
  body.frequency.value = profile.body
  body.gain.value = profile.bodyGain
  const tone = ctx.createBiquadFilter()
  tone.type = 'lowpass'
  tone.frequency.value = profile.tone
  const gain = ctx.createGain()
  const t = ctx.currentTime
  gain.gain.setValueAtTime(volume, t)
  gain.gain.setValueAtTime(volume, t + duration / rate - 0.15)
  gain.gain.linearRampToValueAtTime(0, t + duration / rate) // termina sem estalo

  source.connect(body).connect(tone).connect(gain).connect(ctx.destination)
  source.start(t)

  const note = {
    stop() {
      gain.gain.cancelScheduledValues(ctx.currentTime)
      gain.gain.setTargetAtTime(0, ctx.currentTime, 0.02)
      source.stop(ctx.currentTime + 0.1)
    },
  }
  current = note
  source.onended = () => {
    if (current === note) current = null
  }
}
