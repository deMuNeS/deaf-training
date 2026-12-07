import { PitchDetector } from 'pitchy'
import { STORAGE_KEYS, TUNER } from '../config.js'

// Escuta o microfone e descobre a frequência tocada (algoritmo McLeod, da biblioteca pitchy).
// Privacidade: o som do microfone só é analisado aqui; não toca na caixa de som, não é gravado nem enviado.

export const MIN_FREQ = 25 // Hz: abaixo disso é barulho (o Si grave do baixo de 5 cordas tem 31 Hz)
export const MAX_FREQ = 1400 // Hz: acima de qualquer corda solta

// O Lá de referência escolhido no afinador (440 Hz se a pessoa nunca mudou)
export function readA4() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.tuner))?.a4 || TUNER.defaults.a4
  } catch {
    return TUNER.defaults.a4
  }
}

// Pede o microfone e devolve um "leitor". Erros: err.code = 'unsupported' | 'denied' | 'error'.
export async function openMicrophone({ windowSize = 4096 } = {}) {
  if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('no getUserMedia'), { code: 'unsupported' })

  let stream
  try {
    // Sem os "filtros de chamada de vídeo": eles atrapalham a leitura da nota
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    })
  } catch (err) {
    const denied = err?.name === 'NotAllowedError' || err?.name === 'SecurityError'
    throw Object.assign(new Error(err?.message), { code: denied ? 'denied' : 'error' })
  }

  const ctx = new AudioContext()
  const source = ctx.createMediaStreamSource(stream)
  const analyser = ctx.createAnalyser()
  source.connect(analyser) // só para o analisador: nunca para ctx.destination (a caixa de som)

  let buffer
  let detector
  // Janela maior = acha notas mais graves, mas responde um pouco mais devagar
  function resize(size) {
    analyser.fftSize = size
    buffer = new Float32Array(size)
    detector = PitchDetector.forFloat32Array(size)
    detector.minVolumeDecibels = -50 // ignora o silêncio e o chiado do ambiente
  }
  resize(windowSize)

  return {
    sampleRate: ctx.sampleRate,
    get buffer() {
      return buffer
    },
    resize,

    // Lê o pedaço de som mais recente. clarity: 0 a 1 (quanto o som parece uma nota limpa).
    read() {
      analyser.getFloatTimeDomainData(buffer)
      const [freq, clarity] = detector.findPitch(buffer, ctx.sampleRate)
      let sum = 0
      for (let i = 0; i < buffer.length; i++) sum += buffer[i] * buffer[i]
      return { freq, clarity, level: Math.sqrt(sum / buffer.length) }
    },

    close() {
      stream.getTracks().forEach((track) => track.stop()) // apaga a luz de "microfone em uso"
      ctx.close()
    },
  }
}
