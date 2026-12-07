// Toca uma progressão de acordes com as gravações reais do violão, no tempo certo.
// Como o scalePlayer: tudo agendado no relógio do áudio, um pouco adiantado, e uma fila para a tela
// acender o acorde no instante em que o som sai da caixa.
import { audioContext, loadSample } from './referenceTone.js'

const AHEAD = 0.12
const AHEAD_HIDDEN = 1.2
const TICK_MS = 25
const CLICK = 0.03
const STRUM_DOWN = 0.022 // segundos entre as cordas na batida para baixo
const STRUM_UP = 0.016 // para cima é mais rápido e pega só as cordas agudas
const UP_STRINGS = 4

// Ritmos de batida, em colcheias (2 por tempo): D = para baixo, U = para cima, null = pausa.
// Valem para 4 tempos; com outro número de tempos por acorde o desenho repete ou é cortado.
export const STRUM_PATTERNS = {
  whole: ['D', null, null, null, null, null, null, null], // uma batida por acorde
  quarters: ['D', null, 'D', null, 'D', null, 'D', null], // uma por tempo
  pop: ['D', null, 'D', 'U', null, 'U', 'D', 'U'], // a batida do pop/folk: baixo, baixo-cima, cima-baixo-cima
  eighths: ['D', 'U', 'D', 'U', 'D', 'U', 'D', 'U'], // todas as colcheias
}

export function createChordPlayer() {
  let ctx = null
  let bus = null
  let timer = 0
  let session = 0
  let plan = null
  let nextTime = 0
  let nextStep = 0 // colcheia (contagem: tempos) a agendar
  let endTime = Infinity
  const queue = [] // { time, chord, beat, count, strum }

  function click(time, strong) {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.frequency.value = strong ? 1600 : 1100
    gain.gain.setValueAtTime(0.0001, time)
    gain.gain.exponentialRampToValueAtTime(strong ? 0.45 : 0.28, time + 0.002)
    gain.gain.exponentialRampToValueAtTime(0.0001, time + CLICK)
    osc.connect(gain).connect(bus)
    osc.start(time)
    osc.stop(time + CLICK + 0.01)
  }

  function strum(time, midis, direction, length) {
    const notes = direction === 'U' ? midis.slice(-UP_STRINGS).reverse() : midis
    const gap = direction === 'U' ? STRUM_UP : STRUM_DOWN
    const level = (direction === 'U' ? 0.55 : 0.85) / Math.sqrt(notes.length)
    notes.forEach((midi, i) => {
      const sample = plan.samples.get(midi)
      const t = time + i * gap
      const end = t + Math.min(length, sample.buffer.duration / sample.rate)
      const source = ctx.createBufferSource()
      source.buffer = sample.buffer
      source.playbackRate.value = sample.rate
      const gain = ctx.createGain()
      gain.gain.setValueAtTime(level, t)
      gain.gain.setValueAtTime(level, end)
      gain.gain.linearRampToValueAtTime(0, end + 0.06) // a próxima batida corta esta, sem estalo
      source.connect(gain).connect(bus)
      source.start(t)
      source.stop(end + 0.08)
    })
  }

  function schedule() {
    const { chords, eighth, countIn, beats, pattern, clicks, guide, loop } = plan
    const ahead = document.hidden ? AHEAD_HIDDEN : AHEAD
    const perChord = beats * 2 // colcheias por acorde
    while (endTime === Infinity && nextTime < ctx.currentTime + ahead) {
      if (nextStep < countIn) {
        click(nextTime, nextStep === 0)
        queue.push({ time: nextTime, chord: -1, beat: nextStep, count: countIn - nextStep, strum: null })
        nextTime += eighth * 2
        nextStep++
        continue
      }
      const step = nextStep - countIn
      const chord = Math.floor(step / perChord) % chords.length
      const inChord = step % perChord
      const hit = pattern[inChord % pattern.length]
      if (clicks && inChord % 2 === 0) click(nextTime, inChord === 0)
      if (hit && guide) {
        // A batida soa até a próxima batida (ou até o fim do acorde)
        let rest = 1
        while (inChord + rest < perChord && !pattern[(inChord + rest) % pattern.length]) rest++
        strum(nextTime, chords[chord], hit, rest * eighth)
      }
      if (inChord % 2 === 0 || hit) queue.push({ time: nextTime, chord, beat: inChord / 2, count: 0, strum: hit })
      nextTime += eighth
      nextStep++
      if (!loop && chord === chords.length - 1 && inChord === perChord - 1) endTime = nextTime + 0.4
    }
  }

  return {
    get playing() {
      return timer !== 0
    },

    get finished() {
      return timer !== 0 && ctx.currentTime > endTime
    },

    // chords: as notas (MIDI) de cada acorde, do grave para o agudo; bpm; beats: tempos por acorde;
    // pattern: id do ritmo (STRUM_PATTERNS). Devolve true se começou, false sem as gravações, null se interrompido.
    async start({ chords, bpm, beats = 4, pattern = 'quarters', countIn = 0, clicks = true, guide = true, loop = true }) {
      this.stop()
      const mine = ++session
      ctx = audioContext()
      await ctx.resume()
      const unique = [...new Set(chords.flat())]
      const loaded = await Promise.all(unique.map((midi) => loadSample('guitar', midi).catch(() => null)))
      if (mine !== session) return null
      if (guide && loaded.includes(null)) return false
      plan = {
        chords,
        samples: new Map(unique.map((m, i) => [m, loaded[i]])),
        eighth: 30 / bpm,
        countIn,
        beats,
        pattern: STRUM_PATTERNS[pattern] ?? STRUM_PATTERNS.quarters,
        clicks,
        guide,
        loop,
      }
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

    takeHeard() {
      if (!ctx || !queue.length) return []
      const heardUntil = ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0)
      let n = 0
      while (n < queue.length && queue[n].time <= heardUntil) n++
      return queue.splice(0, n)
    },
  }
}
