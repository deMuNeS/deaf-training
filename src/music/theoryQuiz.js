import { CHORD_TYPES, PROGRESSIONS, progressionChords, spellChord } from './chords.js'
import { midiAt, STANDARD_GUITAR } from './fretboard.js'
import { noteToMidi } from './notes.js'
import { ROOT_NAMES, SCALE_GROUPS, scaleDegrees, spellScale } from './scales.js'
import {
  capoKey,
  isPlainName,
  keySignature,
  keyWithSignature,
  relativeMinor,
  signatureNotes,
  spelledField,
  spellInterval,
} from './theory.js'

// Perguntas do treino de teoria. Cada item do domínio (o que precisa saber para 100%) tem uma chave,
// e cada chave sabe montar perguntas de jeitos diferentes (ex.: dizer o intervalo ou achar a nota).
// Tudo de múltipla escolha. Os valores das opções são "crus" (nota, número de semitons, acorde…):
// a tela transforma em texto conforme o "kind" (src/tools/Theory/TheoryPractice.jsx).
// Aprender: a resposta vem com uma explicação curta (explain), para a pessoa entender o porquê.

const range = (n, from = 0) => Array.from({ length: n }, (_, i) => i + from)
const pick = (list, rand) => list[Math.floor(rand() * list.length)]
function shuffle(list, rand) {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

// Junta a resposta certa com as erradas (sem repetir) e embaralha. Devolve { choices, answer }
function withChoices(correct, wrong, rand, count = 4) {
  const others = []
  for (const w of shuffle(wrong, rand)) {
    if (others.length >= count - 1) break
    if (!same(w, correct) && !others.some((o) => same(o, w))) others.push(w)
  }
  const choices = shuffle([correct, ...others], rand)
  return { choices, answer: choices.findIndex((c) => same(c, correct)) }
}

// ---------- O que entra no domínio ----------
export const THEORY_TOPICS = ['intervals', 'fretIntervals', 'keys', 'harmony', 'chords', 'scales', 'progressions']
const INTERVAL_SIZES = range(12, 1) // 2ª menor (1) até a oitava (12)
const TRIADS = ['maj', 'min', 'dim', 'aug', 'sus4']
const SEVENTHS = ['dom7', 'maj7', 'min7', 'm7b5']
const SCALE_IDS = SCALE_GROUPS.flatMap((g) => g.scales)
const SHORT_PROGRESSIONS = PROGRESSIONS.filter((p) => p.mode === 'major' && p.steps.length <= 4 && !p.sevenths)
const CAPO_SHAPES = [0, 7, 2, 9, 4] // os tons dos desenhos abertos: C G D A E

const TOPIC_KEYS = {
  intervals: INTERVAL_SIZES.map((n) => `interval-${n}`),
  fretIntervals: INTERVAL_SIZES.map((n) => `fret-${n}`),
  keys: range(12).map((pc) => `key-${pc}`),
  harmony: range(7).map((d) => `degree-${d}`),
  chords: [...TRIADS, ...SEVENTHS].map((type) => `chord-${type}`),
  scales: SCALE_IDS.map((id) => `scale-${id}`),
  progressions: ['prog-transpose', 'prog-capo'], // só treino: não entram no domínio
}

// Os itens que medem o domínio de teoria (progressões ficam de fora: juntam várias coisas numa pergunta só)
export const THEORY_DOMAIN = THEORY_TOPICS.filter((t) => t !== 'progressions').flatMap((t) => TOPIC_KEYS[t])

export const topicKeys = (topics) => topics.flatMap((t) => TOPIC_KEYS[t] ?? [])
export const topicOf = (key) => THEORY_TOPICS.find((t) => TOPIC_KEYS[t].includes(key))

// Uma pergunta comum (não é medição): um assunto qualquer dos escolhidos, depois um item dele
// (misturar assuntos ajuda a lembrar depois, mais do que treinar um de cada vez)
export function randomKey(topics, rand = Math.random, previous = null) {
  const keys = TOPIC_KEYS[pick(topics, rand)]
  const options = keys.length > 1 ? keys.filter((k) => k !== previous) : keys
  return pick(options, rand)
}

// ---------- Montar a pergunta ----------
// Notas de partida para os intervalos: as que dão nomes comuns em qualquer intervalo
const INTERVAL_ROOTS = ['C', 'D', 'E', 'F', 'G', 'A', 'B', 'Bb', 'Eb', 'F#', 'Ab']
const nearSizes = (n) => [n - 2, n - 1, n + 1, n + 2, n - 3, n + 3].filter((m) => m >= 1 && m <= 12)

function intervalQuestion(key, n, rand) {
  const roots = INTERVAL_ROOTS.filter((root) => isPlainName(spellInterval(root, n)))
  const from = pick(roots, rand)
  const to = spellInterval(from, n)
  const low = noteToMidi(`${from}3`)
  const explain = { id: 'interval', params: { from: { k: 'note', v: from }, to: { k: 'note', v: to }, n: { k: 'semitones', v: n }, name: { k: 'interval', v: n } } }
  const sound = [low, low + n]
  if (n === 12 || rand() < 0.5) { // oitava acima é a mesma nota: só pergunta o nome
    const { choices, answer } = withChoices(n, nearSizes(n), rand)
    return { key, variant: 'intervalName', kind: 'interval', choices, answer, explain, sound, params: { from: { k: 'note', v: from }, to: { k: 'note', v: to } } }
  }
  const wrong = nearSizes(n).map((m) => spellInterval(from, m)).filter((name) => isPlainName(name) && name !== to)
  const { choices, answer } = withChoices(to, wrong, rand)
  return { key, variant: 'intervalBuild', kind: 'note', choices, answer, explain, sound, params: { from: { k: 'note', v: from }, interval: { k: 'interval', v: n } } }
}

// O desenho do intervalo no braço: a tônica numa corda e a outra nota na mesma corda ou até duas acima
function fretIntervalQuestion(key, n, rand) {
  for (let tries = 0; tries < 50; tries++) {
    const string = Math.floor(rand() * 5)
    const fret = 1 + Math.floor(rand() * 8)
    const root = midiAt(STANDARD_GUITAR, string, fret)
    const cells = []
    for (let s = string; s <= Math.min(string + 2, 5); s++) {
      for (let f = Math.max(0, fret - 3); f <= Math.min(12, fret + 4); f++) {
        if (midiAt(STANDARD_GUITAR, s, f) - root === n && !(s === string && f === fret)) cells.push({ string: s, fret: f })
      }
    }
    if (!cells.length) continue
    const target = pick(cells, rand)
    const { choices, answer } = withChoices(n, nearSizes(n), rand)
    return {
      key,
      variant: 'fretInterval',
      kind: 'interval',
      choices,
      answer,
      params: {},
      board: {
        frets: Math.max(5, fret + 2, target.fret + 2),
        marks: [
          { string, fret, tone: 'root', text: '1' },
          { string: target.string, fret: target.fret, tone: 'note', text: '?' }, // tônica em âmbar, pergunta em ciano
        ],
      },
      sound: [root, root + n],
      explain: { id: 'fretInterval', params: { n: { k: 'semitones', v: n }, name: { k: 'interval', v: n } } },
    }
  }
  return intervalQuestion(key, n, rand) // não achou desenho (não deve acontecer): pergunta no papel
}

function keyQuestion(key, pc, rand) {
  const major = { pc, mode: 'major' }
  const count = keySignature(pc)
  const next = (pc + 7) % 12
  const previous = (pc + 5) % 12
  const explain = {
    id: count ? 'keyFull' : 'keyNone',
    params: {
      key: { k: 'key', v: major },
      count: { k: 'count', v: count },
      notes: { k: 'notes', v: signatureNotes(count) },
      relative: { k: 'key', v: { pc: relativeMinor(pc), mode: 'minor' } },
      next: { k: 'key', v: { pc: next, mode: 'major' } },
      previous: { k: 'key', v: { pc: previous, mode: 'major' } },
    },
  }
  const variant = pick(['keyAccidentals', 'keyFromSignature', 'relativeMinor', 'circleNext'], rand)
  const base = { key, variant, explain }
  if (variant === 'keyAccidentals') {
    const wrong = [count + 1, count - 1, -count, count + 2, count - 2].filter((c) => c >= -6 && c <= 6)
    return { ...base, kind: 'count', ...withChoices(count, wrong, rand), params: { key: { k: 'key', v: major } } }
  }
  if (variant === 'keyFromSignature') {
    const wrong = [count + 1, count - 1, -count, count + 2, count - 2, count - 3]
      .filter((c) => c >= -6 && c <= 6)
      .map((c) => ({ pc: keyWithSignature(c), mode: 'major' }))
    return { ...base, kind: 'key', ...withChoices(major, wrong, rand), params: { count: { k: 'count', v: count } } }
  }
  if (variant === 'relativeMinor') {
    const right = { pc: relativeMinor(pc), mode: 'minor' }
    const wrong = [{ pc, mode: 'minor' }, { pc: relativeMinor(next), mode: 'minor' }, { pc: relativeMinor(previous), mode: 'minor' }]
    return { ...base, kind: 'key', ...withChoices(right, wrong, rand), params: { key: { k: 'key', v: major } } }
  }
  const wrong = [previous, (pc + 2) % 12, (pc + 10) % 12].map((p) => ({ pc: p, mode: 'major' }))
  return { ...base, kind: 'key', ...withChoices({ pc: next, mode: 'major' }, wrong, rand), params: { key: { k: 'key', v: major } } }
}

const romanOf = (chord) => chord.roman + (chord.type === 'dim' ? '°' : '')
const chordValue = (chord) => ({ name: chord.name, type: chord.type })

function harmonyQuestion(key, degree, rand) {
  const pc = pick(range(12), rand)
  const field = spelledField(pc)
  const chord = field[degree]
  const others = field.filter((c) => c.degree !== degree)
  const explain = { id: 'field', params: { key: { k: 'key', v: { pc, mode: 'major' } }, field: { k: 'chords', v: field.map(chordValue) } } }
  if (rand() < 0.5) {
    const { choices, answer } = withChoices(chordValue(chord), others.map(chordValue), rand)
    return { key, variant: 'degreeChord', kind: 'chord', choices, answer, explain, params: { roman: romanOf(chord), key: { k: 'key', v: { pc, mode: 'major' } } } }
  }
  const { choices, answer } = withChoices(romanOf(chord), others.map(romanOf), rand)
  return { key, variant: 'chordDegree', kind: 'roman', choices, answer, explain, params: { chord: { k: 'chord', v: chordValue(chord) }, key: { k: 'key', v: { pc, mode: 'major' } } } }
}

const plain = (notes) => notes.every(isPlainName)

function chordQuestion(key, type, rand) {
  const group = TRIADS.includes(type) ? TRIADS : SEVENTHS
  // Tônicas em que a resposta e as outras opções têm nomes comuns
  const othersOf = (root) => group.filter((t) => t !== type && plain(spellChord(root, t)))
  const roots = ROOT_NAMES.filter((name) => plain(spellChord(name, type)) && othersOf(name).length >= 3)
  const root = pick(roots, rand)
  const notes = spellChord(root, type)
  const others = othersOf(root)
  const chord = { name: root, type }
  const explain = { id: 'chord', params: { chord: { k: 'chord', v: chord }, notes: { k: 'notes', v: notes }, degrees: { k: 'degrees', v: CHORD_TYPES[type].degrees } } }
  if (rand() < 0.5) {
    const { choices, answer } = withChoices(notes, others.map((t) => spellChord(root, t)), rand)
    return { key, variant: 'chordNotes', kind: 'notes', choices, answer, explain, params: { chord: { k: 'chord', v: chord } } }
  }
  const { choices, answer } = withChoices(chord, others.map((t) => ({ name: root, type: t })), rand)
  return { key, variant: 'chordName', kind: 'chord', choices, answer, explain, params: { notes: { k: 'notes', v: notes } } }
}

function scaleQuestion(key, id, rand) {
  const group = SCALE_GROUPS.find((g) => g.scales.includes(id))
  // 7 notas: compara com as outras de 7 notas (maior, menores e modos); pentatônicas e blues entre si
  const pool = group.id === 'pentatonic' ? group.scales : SCALE_IDS.filter((s) => !SCALE_GROUPS[1].scales.includes(s))
  const othersOf = (p) => pool.filter((s) => s !== id && plain(spellScale(p, s)))
  const enough = Math.min(3, pool.length - 1)
  const pc = pick(range(12).filter((p) => plain(spellScale(p, id)) && othersOf(p).length >= enough), rand)
  const notes = spellScale(pc, id)
  const others = othersOf(pc)
  const explain = { id: 'scale', params: { root: { k: 'note', v: notes[0] }, scale: { k: 'scale', v: id }, notes: { k: 'notes', v: notes }, degrees: { k: 'degrees', v: scaleDegrees(id) } } }
  if (rand() < 0.5) {
    const { choices, answer } = withChoices(notes, others.map((s) => spellScale(pc, s)), rand)
    return { key, variant: 'scaleNotes', kind: 'notes', choices, answer, explain, params: { root: { k: 'note', v: notes[0] }, scale: { k: 'scale', v: id } } }
  }
  const { choices, answer } = withChoices(id, others, rand)
  return { key, variant: 'scaleName', kind: 'scale', choices, answer, explain, params: { notes: { k: 'notes', v: notes } } }
}

// Progressão em números (I V vi IV) virando acordes de um tom; as opções erradas trocam um acorde
function transposeQuestion(key, rand) {
  const prog = pick(SHORT_PROGRESSIONS, rand)
  const pc = pick(range(12), rand)
  const field = spelledField(pc)
  const chords = progressionChords(pc, 'major', prog.steps).map((c) => chordValue({ ...c, name: field[c.degree].name }))
  const wrong = []
  for (let i = 0; i < 12; i++) {
    const j = 1 + Math.floor(rand() * (chords.length - 1))
    const swap = field[(prog.steps[j] + pick([1, 2, 5, 6], rand)) % 7]
    wrong.push(chords.map((c, k) => (k === j ? chordValue(swap) : c)))
  }
  const romans = prog.steps.map((d) => romanOf(field[d])).join(' ')
  return {
    key,
    variant: 'transpose',
    kind: 'chords',
    ...withChoices(chords, wrong, rand),
    params: { romans, key: { k: 'key', v: { pc, mode: 'major' } } },
    explain: { id: 'field', params: { key: { k: 'key', v: { pc, mode: 'major' } }, field: { k: 'chords', v: field.map(chordValue) } } },
  }
}

// Capotraste: o desenho de um tom aberto, com o capo, soa em outro tom
function capoQuestion(key, rand) {
  const shape = pick(CAPO_SHAPES, rand)
  const fret = 1 + Math.floor(rand() * 7)
  const sounding = capoKey(shape, fret)
  const wrong = [sounding + 1, sounding - 1, shape - fret + 12, sounding + 2].map((p) => ({ pc: ((p % 12) + 12) % 12, mode: 'major' }))
  return {
    key,
    variant: 'capo',
    kind: 'key',
    ...withChoices({ pc: sounding, mode: 'major' }, wrong, rand),
    params: { fret, shape: { k: 'key', v: { pc: shape, mode: 'major' } } },
    explain: { id: 'capo', params: { fret, shape: { k: 'key', v: { pc: shape, mode: 'major' } }, key: { k: 'key', v: { pc: sounding, mode: 'major' } } } },
  }
}

// Monta uma pergunta para o item. topic: o assunto (para a tela mostrar)
export function makeQuestion(key, rand = Math.random) {
  const [kind, ...rest] = key.split('-')
  const value = rest.join('-')
  let question
  if (kind === 'interval') question = intervalQuestion(key, Number(value), rand)
  else if (kind === 'fret') question = fretIntervalQuestion(key, Number(value), rand)
  else if (kind === 'key') question = keyQuestion(key, Number(value), rand)
  else if (kind === 'degree') question = harmonyQuestion(key, Number(value), rand)
  else if (kind === 'chord') question = chordQuestion(key, value, rand)
  else if (kind === 'scale') question = scaleQuestion(key, value, rand)
  else if (key === 'prog-capo') question = capoQuestion(key, rand)
  else question = transposeQuestion(key, rand)
  return { ...question, topic: topicOf(key) }
}
