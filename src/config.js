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
}

// Uma entrada por ferramenta. Os textos ficam em src/i18n (tools.<id>.name e tools.<id>.desc).
export const TOOLS = [
  { id: 'metronome', path: '/metronome' },
  { id: 'tuner', path: '/tuner' },
  { id: 'fretboard', path: '/fretboard' },
  { id: 'scales', path: '/scales' },
  { id: 'rhythm', path: '/rhythm' },
]
