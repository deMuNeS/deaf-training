// Constantes do projeto. Nome do jogo, cores e lista de ferramentas ficam aqui,
// nunca escritos no meio do código.

export const GAME_NAME = 'DEAF'

// Mesmas cores de src/styles/theme.css (o CSS usa variáveis; o JS usa este objeto, ex.: no SVG do hero)
export const COLORS = {
  bg: '#0B0E14',
  surface: '#2A2F38',
  primary: '#4FB3BF',
  accent: '#C2652E',
  accentLight: '#F0A35E',
  text: '#D9E4EC',
}

export const DEFAULT_LANGUAGE = 'en'

export const LANGUAGES = [
  { code: 'en', short: 'EN', label: 'English' },
  { code: 'pt-BR', short: 'PT', label: 'Português (Brasil)' },
]

export const STORAGE_KEYS = {
  language: 'deaf-treino.language',
  skills: 'deaf-treino.skills',
  metronome: 'deaf-treino.metronome',
}

// Metrônomo: limites e valores iniciais. METERS = tempos por compasso (6 = 6/8, com o 4º tempo meio forte).
export const METRONOME = {
  minBpm: 30,
  maxBpm: 300,
  defaults: { bpm: 100, beatsPerBar: 4, accent: true, volume: 0.8 },
  meters: [
    { beats: 2, label: '2/4' },
    { beats: 3, label: '3/4' },
    { beats: 4, label: '4/4' },
    { beats: 6, label: '6/8' },
  ],
}

// Habilidades: cada uma é uma ferramenta de treino e uma ponta do radar, nesta ordem
// (a primeira fica no topo, as outras seguem no sentido horário).
// Os textos ficam em src/i18n: tools.<id>.name, .short (menus) e .desc.
export const SKILLS = [
  { id: 'fretboard', path: '/fretboard' },
  { id: 'scales', path: '/scales' },
  { id: 'ear', path: '/ear' },
  { id: 'progressions', path: '/progressions' },
  { id: 'theory', path: '/theory' },
]

// Ferramentas de apoio: não têm nível, então ficam fora do radar
export const UTILITIES = [
  { id: 'metronome', path: '/metronome' },
  { id: 'tuner', path: '/tuner' },
]
