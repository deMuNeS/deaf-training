// Nomes de acordes para a tela (com ♯ e ♭ de verdade). Os textos vêm do i18n (chords.*).
import { toSolfege } from '../../music/notes.js'
import { ROOT_NAMES } from '../../music/scales.js'
import { getSetting } from '../../settings/settings.js'

// C# → C♯, Bb → B♭ (também dentro de nomes de acorde: Bbm7 → B♭m7). Sempre em letras: é o que a cifra usa
export const prettyLetters = (name) => name.replace(/#/g, '♯').replace(/([A-G])(b+)/g, (_, l, f) => l + '♭'.repeat(f.length))

// Nome de uma nota sozinha (C, F#, Bb3): em letras ou em Dó Ré Mi, como a pessoa escolheu em Configurações.
// Nome de acorde (Bbm7) não muda: continua em letras
const BARE_NOTE = /^[A-G](#|b)*-?\d*$/
export function pretty(name) {
  const text = prettyLetters(name)
  if (!BARE_NOTE.test(name) || getSetting('noteNames') !== 'solfege') return text
  return toSolfege(text, document.documentElement.lang)
}
export const prettyDegree = (degree) => degree.replace(/b/g, '♭').replace(/#/g, '♯')

// Nome da tônica: a grafia que o violonista usa (C♯, E♭, F♯, A♭, B♭), ou a que vier do tom (progressões)
export const rootName = (pc, spelled = null) => spelled ?? ROOT_NAMES[pc]

// Cifra: Am7, C7M, B°… (t = função de tradução)
export const chordSymbol = (t, pc, type, spelled = null) => prettyLetters(rootName(pc, spelled)) + t(`chords.symbols.${type}`)

// Nome por extenso: "A menor com sétima"
export const chordTitle = (t, pc, type, spelled = null) =>
  t('chords.title', { root: pretty(rootName(pc, spelled)), type: t(`chords.types.${type}`) })

// Grau em algarismo romano com o sinal do tipo: ii, V7, vii°, iiø7, IVΔ7
const ROMAN_SUFFIX = { dim: '°', dim7: '°7', m7b5: 'ø7', aug: '+', dom7: '7', maj7: 'Δ7', min7: '7' }
export const romanLabel = (chord) => chord.roman + (ROMAN_SUFFIX[chord.type] ?? '')

// Celular (braço em pé): só as casas que os desenhos usam, mais uma (mínimo 5), para o resto caber na tela
export const fretsFor = (voicings) => Math.max(5, ...voicings.flatMap((v) => v.frets.filter((f) => f !== null)).map((f) => f + 1))
