// Som de referência do afinador: gravações reais de cada instrumento, servidas pelo próprio site
// (banco de sons FluidR3 GM, licença CC BY 3.0; créditos em public/samples/CREDITS.md).
// Há uma gravação a cada tom inteiro; a nota exata sai acelerando ou desacelerando a gravação
// mais próxima (no máximo 1 semitom, o timbre não muda de forma perceptível).

const FLAT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'] // nomes dos arquivos

// Cada conjunto de gravações cobre do grave mais grave ao agudo mais agudo das afinações que o usam (MIDI)
export const SAMPLE_SETS = {
  steel: { dir: 'acoustic_guitar_steel', low: 36, high: 76 }, // violão de aço: C2 a E5
  nylon: { dir: 'acoustic_guitar_nylon', low: 33, high: 69 }, // violão de nylon: A1 a A4
  bass: { dir: 'electric_bass_finger', low: 21, high: 43 }, // baixo tocado com os dedos: A0 a G2
}

// Instrumento do afinador → gravações
const SET_OF = {
  guitar: 'steel',
  guitar12: 'steel',
  cavaco: 'steel', // cavaquinho tem cordas de aço
  guitar7: 'nylon',
  ukulele: 'nylon', // ukulele tem cordas de nylon
  bass4: 'bass',
  bass5: 'bass',
}

const MAX_SECONDS = 3.5 // a nota some devagar depois disso

// Que arquivo tocar e com que velocidade, para uma nota MIDI (pode ter fração: 40,3)
export function sampleFor(instrumentId, midi) {
  const set = SAMPLE_SETS[SET_OF[instrumentId] ?? 'steel']
  const clamped = Math.min(set.high, Math.max(set.low, midi))
  const sample = set.low + Math.round((clamped - set.low) / 2) * 2 // gravação mais próxima (uma a cada tom)
  const name = `${FLAT_NAMES[sample % 12]}${Math.floor(sample / 12) - 1}`
  return { file: `${set.dir}/${name}.mp3`, rate: 2 ** ((midi - sample) / 12) }
}

let ctx = null
let current = null
const buffers = new Map() // arquivo → gravação já decodificada (carrega cada uma só uma vez)

function load(file) {
  if (!buffers.has(file)) {
    const promise = fetch(`${import.meta.env.BASE_URL}samples/${file}`)
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        return response.arrayBuffer()
      })
      .then((data) => ctx.decodeAudioData(data))
    promise.catch(() => buffers.delete(file)) // falhou (ex.: sem internet): tenta de novo no próximo clique
    buffers.set(file, promise)
  }
  return buffers.get(file)
}

// O áudio é criado só no primeiro clique (som desligado até lá) e é dividido com o tocador de escalas
export function audioContext() {
  ctx ??= new AudioContext()
  return ctx
}

// A gravação pronta para tocar uma nota MIDI: { buffer, rate }
export async function loadSample(instrumentId, midi) {
  audioContext()
  const { file, rate } = sampleFor(instrumentId, midi)
  return { buffer: await load(file), rate }
}

// freq já vem com o Lá de referência escolhido no afinador
export async function playReference(freq, instrumentId = 'guitar', volume = 1) {
  audioContext().resume()
  current?.stop() // uma nota por vez

  const note = { stopped: false, stop: () => (note.stopped = true) }
  current = note
  const { file, rate } = sampleFor(instrumentId, 69 + 12 * Math.log2(freq / 440))
  let buffer
  try {
    buffer = await load(file)
  } catch {
    return // não deu para carregar a gravação: fica em silêncio
  }
  if (note.stopped) return // outra nota foi pedida enquanto esta carregava

  const source = ctx.createBufferSource()
  source.buffer = buffer
  source.playbackRate.value = rate
  const gain = ctx.createGain()
  const t = ctx.currentTime
  const end = Math.min(buffer.duration / rate, MAX_SECONDS)
  gain.gain.setValueAtTime(volume, t)
  gain.gain.setValueAtTime(volume, t + end - 0.4)
  gain.gain.linearRampToValueAtTime(0, t + end) // termina sem estalo
  source.connect(gain).connect(ctx.destination)
  source.start(t)
  source.stop(t + end + 0.05)

  note.stop = () => {
    note.stopped = true
    gain.gain.cancelScheduledValues(ctx.currentTime)
    gain.gain.setTargetAtTime(0, ctx.currentTime, 0.02)
    source.stop(ctx.currentTime + 0.1)
  }
  source.onended = () => {
    if (current === note) current = null
  }
}

// ---------- Sequências (treino de ouvido) ----------
let sequence = null // a sequência tocando agora: começar outra cala esta

// Toca notas uma depois da outra, no relógio do áudio (ex.: o Dó de referência e depois a nota do treino).
// Um item pode ser uma lista de notas: elas soam juntas, como uma batida rápida de cima para baixo
// (ex.: playNotes([[48, 52, 55]]) toca um acorde de Dó).
// gap: segundos de um item para o próximo; length: quanto o último item soa.
// Devolve o instante (no relógio de performance.now) em que o último item começa, ou null se não tocou.
export async function playNotes(midis, { gap = 1, length = 2, instrumentId = 'guitar', volume = 0.9, strum = 0.035 } = {}) {
  const c = audioContext()
  c.resume()
  stopNotes()
  current?.stop()
  const mine = { bus: null }
  sequence = mine
  let groups
  try {
    groups = await Promise.all(midis.map((item) => Promise.all([item].flat().map((midi) => loadSample(instrumentId, midi)))))
  } catch {
    return null // sem internet na primeira vez: não dá para tocar
  }
  if (sequence !== mine) return null // pediram outra enquanto carregava

  mine.bus = c.createGain()
  mine.bus.connect(c.destination)
  const start = c.currentTime + 0.05
  groups.forEach((group, i) => {
    const last = i === groups.length - 1
    const level = volume / Math.sqrt(group.length) // várias notas juntas: cada uma mais baixa, para não estourar
    group.forEach((sample, j) => {
      const t = start + i * gap + j * strum
      const end = start + i * gap + (last ? length : gap - 0.05)
      const dur = Math.min(end - t, sample.buffer.duration / sample.rate)
      const source = c.createBufferSource()
      source.buffer = sample.buffer
      source.playbackRate.value = sample.rate
      const gain = c.createGain()
      gain.gain.setValueAtTime(level, t)
      gain.gain.setValueAtTime(level, t + Math.max(0, dur - 0.2))
      gain.gain.linearRampToValueAtTime(0, t + dur) // termina sem estalo
      source.connect(gain).connect(mine.bus)
      source.start(t)
      source.stop(t + dur + 0.05)
    })
  })
  return performance.now() + (start + (groups.length - 1) * gap - c.currentTime) * 1000
}

// Cala a sequência que estiver tocando
export function stopNotes() {
  const old = sequence
  sequence = null
  if (!old?.bus) return
  old.bus.gain.setTargetAtTime(0, ctx.currentTime, 0.02)
  setTimeout(() => old.bus.disconnect(), 200)
}

// Lista de todas as gravações usadas (para conferir que nenhuma falta)
export function allSampleFiles() {
  return Object.values(SAMPLE_SETS).flatMap((set) => {
    const files = []
    for (let m = set.low; m <= set.high; m += 2) files.push(`${set.dir}/${FLAT_NAMES[m % 12]}${Math.floor(m / 12) - 1}.mp3`)
    return files
  })
}
