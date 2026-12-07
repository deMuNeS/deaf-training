// Toca uma sequência de notas (uma escala, um exercício) com as gravações reais do violão.
// Como no metrônomo, cada nota é agendada no relógio do áudio, um pouco adiantada: o tempo não escorrega.
// No modo treino, um clique marca cada tempo, e uma contagem de cliques vem antes da primeira nota.
import { audioContext, loadSample } from './referenceTone.js'

const AHEAD = 0.12 // segundos agendados à frente
const AHEAD_HIDDEN = 1.2 // com a aba em segundo plano o navegador atrasa os timers: agenda mais longe
const TICK_MS = 25
const CLICK = 0.03

export function createScalePlayer() {
  let ctx = null
  let bus = null // um caminho novo a cada início: desligá-lo cala o que já estava agendado
  let timer = 0
  let session = 0
  let plan = null
  let nextTime = 0
  let nextStep = 0 // índice do próximo passo (contagem + notas)
  let endTime = Infinity
  const queue = [] // { time, index, count }: o que a tela ainda não mostrou

  function click(time, strong) {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.frequency.value = strong ? 1600 : 1100
    gain.gain.setValueAtTime(0.0001, time)
    gain.gain.exponentialRampToValueAtTime(strong ? 0.5 : 0.32, time + 0.002)
    gain.gain.exponentialRampToValueAtTime(0.0001, time + CLICK)
    osc.connect(gain).connect(bus)
    osc.start(time)
    osc.stop(time + CLICK + 0.01)
  }

  function note(time, sample, length) {
    const source = ctx.createBufferSource()
    source.buffer = sample.buffer
    source.playbackRate.value = sample.rate
    const gain = ctx.createGain()
    const end = time + Math.min(length, sample.buffer.duration / sample.rate)
    gain.gain.setValueAtTime(0.9, time)
    gain.gain.setValueAtTime(0.9, end)
    gain.gain.linearRampToValueAtTime(0, end + 0.08) // solta a nota sem estalo
    source.connect(gain).connect(bus)
    source.start(time)
    source.stop(end + 0.1)
  }

  function schedule() {
    const { midis, samples, step, beat, countIn, clicks, guide, perBeat, loop } = plan
    const ahead = document.hidden ? AHEAD_HIDDEN : AHEAD
    while (endTime === Infinity && nextTime < ctx.currentTime + ahead) {
      if (nextStep < countIn) {
        click(nextTime, nextStep === 0)
        queue.push({ time: nextTime, index: -1, count: countIn - nextStep })
        nextTime += beat
      } else {
        const index = (nextStep - countIn) % midis.length
        if (clicks && index % perBeat === 0) click(nextTime, false)
        if (guide) note(nextTime, samples.get(midis[index]), step * 1.05)
        queue.push({ time: nextTime, index, count: 0 })
        nextTime += step
        // Chegou ao fim: repete (treino) ou termina depois da última nota (ouvir)
        if (index === midis.length - 1 && !loop) endTime = nextTime + 0.3
      }
      nextStep++
    }
  }

  return {
    get playing() {
      return timer !== 0
    },

    // Acabou de tocar (só no modo sem repetição)
    get finished() {
      return timer !== 0 && ctx.currentTime > endTime
    },

    // midis: notas na ordem; bpm: cliques por minuto; perBeat: notas por clique (1, 2 ou 4).
    // Devolve true se começou, false se as gravações não carregaram, null se foi interrompido antes.
    async start({ midis, bpm, perBeat = 1, countIn = 0, clicks = false, guide = true, loop = false, instrumentId = 'guitar' }) {
      this.stop()
      const mine = ++session
      ctx = audioContext()
      await ctx.resume()
      // Carrega as gravações antes de começar, para não haver buraco no meio
      const unique = [...new Set(midis)]
      const loaded = await Promise.all(unique.map((midi) => loadSample(instrumentId, midi).catch(() => null)))
      if (mine !== session) return null // pararam (ou começaram outra) enquanto carregava
      if (guide && loaded.includes(null)) return false // sem internet na primeira vez: não dá para tocar
      const beat = 60 / bpm
      plan = { midis, samples: new Map(unique.map((m, i) => [m, loaded[i]])), beat, step: beat / perBeat, countIn, clicks, guide, perBeat, loop }
      bus = ctx.createGain()
      bus.connect(ctx.destination)
      nextTime = ctx.currentTime + 0.08
      nextStep = 0
      endTime = Infinity
      queue.length = 0
      schedule()
      timer = setInterval(schedule, TICK_MS)
      return true
    },

    stop() {
      session++
      clearInterval(timer)
      timer = 0
      queue.length = 0
      bus?.disconnect()
      bus = null
    },

    // O que já está saindo da caixa de som (para a tela acender junto com o som)
    takeHeard() {
      if (!ctx || !queue.length) return []
      const heardUntil = ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0)
      let n = 0
      while (n < queue.length && queue[n].time <= heardUntil) n++
      return queue.splice(0, n)
    },
  }
}
