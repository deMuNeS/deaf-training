// Motor do metrônomo, sem React.
// Precisão: cada clique é agendado no relógio do áudio (AudioContext.currentTime), um pouco adiantado.
// O timer do JavaScript só serve para "ir agendando"; se ele atrasar, o som não atrasa.
// O próximo tempo é sempre "anterior + duração do tempo", então o erro nunca se acumula.

const TICK_MS = 25 // de quanto em quanto tempo o agendador acorda
const AHEAD = 0.12 // s: agenda os cliques que caem nos próximos 0,12 s
const AHEAD_HIDDEN = 1.5 // s: com a aba em segundo plano o navegador acorda o timer só 1x por segundo
const CLICK = 0.05 // s: duração de cada clique

// Força de cada tempo: 2 = primeiro tempo (acento), 1 = tempo meio forte, 0 = normal.
// Compasso composto (x/8 ou x/16 com x múltiplo de 3, maior que 3): meio forte a cada 3 cliques (6/8 = 1 2 3 4 5 6).
export function beatStrength(beat, beatsPerBar, noteValue, accent) {
  if (!accent) return 0
  if (beat === 0) return 2
  const compound = noteValue >= 8 && beatsPerBar > 3 && beatsPerBar % 3 === 0
  return compound && beat % 3 === 0 ? 1 : 0
}

export function createMetronome() {
  let ctx = null
  let master = null // volume geral
  let bus = null // um caminho novo a cada "play": ao parar, desligá-lo cala os cliques já agendados
  let timer = 0
  let session = 0 // muda a cada play/stop, para ignorar um "play" que ficou para trás
  let nextTime = 0 // quando (no relógio do áudio) toca o próximo clique
  let nextBeat = 0 // qual tempo do compasso é o próximo
  const queue = [] // cliques agendados que a tela ainda não mostrou

  const settings = { bpm: 100, beatsPerBar: 4, noteValue: 4, accent: true, volume: 0.8 }

  // Um "toc" curto: um tom que some rápido. O acento é mais agudo e mais alto.
  function click(time, strength) {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.frequency.value = [1000, 1250, 1600][strength]
    gain.gain.setValueAtTime(0.0001, time)
    gain.gain.exponentialRampToValueAtTime([0.55, 0.75, 1][strength], time + 0.002)
    gain.gain.exponentialRampToValueAtTime(0.0001, time + CLICK)
    osc.connect(gain).connect(bus)
    osc.start(time)
    osc.stop(time + CLICK + 0.01)
  }

  function schedule() {
    const ahead = document.hidden ? AHEAD_HIDDEN : AHEAD
    while (nextTime < ctx.currentTime + ahead) {
      const strength = beatStrength(nextBeat, settings.beatsPerBar, settings.noteValue, settings.accent)
      click(nextTime, strength)
      queue.push({ time: nextTime, beat: nextBeat, strength })
      nextTime += 60 / settings.bpm
      nextBeat = (nextBeat + 1) % settings.beatsPerBar
    }
  }

  return {
    get playing() {
      return timer !== 0
    },

    // Só cria o áudio no primeiro clique da pessoa (o navegador exige, e o som fica desligado até lá)
    async start() {
      if (timer) return
      if (!ctx) {
        ctx = new AudioContext()
        master = ctx.createGain()
        master.gain.value = settings.volume
        master.connect(ctx.destination)
      }
      const mine = ++session
      await ctx.resume()
      if (mine !== session || timer) return // apertaram "parar" enquanto o áudio ligava
      bus = ctx.createGain()
      bus.connect(master)
      nextTime = ctx.currentTime + 0.06 // um respiro antes do primeiro clique
      nextBeat = 0
      queue.length = 0
      schedule()
      timer = setInterval(schedule, TICK_MS)
    },

    stop() {
      session++
      clearInterval(timer)
      timer = 0
      queue.length = 0
      bus?.disconnect() // cala os cliques que já estavam agendados
      bus = null
      ctx?.suspend() // relógio do áudio parado = nada gastando bateria
    },

    set(changes) {
      Object.assign(settings, changes)
      if (master && 'volume' in changes) master.gain.setTargetAtTime(settings.volume, ctx.currentTime, 0.02)
      if ('beatsPerBar' in changes) nextBeat %= settings.beatsPerBar
    },

    // Cliques que já estão saindo da caixa de som (para a tela reagir junto com o som)
    takeHeardBeats() {
      if (!ctx || !queue.length) return []
      const heardUntil = ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0)
      let n = 0
      while (n < queue.length && queue[n].time <= heardUntil) n++
      return queue.splice(0, n)
    },

    close() {
      this.stop()
      ctx?.close()
      ctx = null
    },
  }
}

// Tap tempo: a média dos intervalos entre as últimas batidas vira o BPM.
// taps = instantes em ms. Devolve null se ainda não dá para calcular.
export function bpmFromTaps(taps) {
  if (taps.length < 2) return null
  const gaps = taps.slice(1).map((t, i) => t - taps[i])
  const avg = gaps.reduce((a, b) => a + b, 0) / gaps.length
  return Math.round(60000 / avg)
}
