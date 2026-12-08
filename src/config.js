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
  success: '#4CC38A',
  danger: '#E5534B',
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
  tuner: 'deaf-treino.tuner',
  fretboard: 'deaf-treino.fretboard', // configurações do treino de notas no braço
  fretboardProgress: 'deaf-treino.fretboard-memory', // memória e rapidez de cada casa (modelo de domínio)
  scales: 'deaf-treino.scales', // tom, escala, desenho e opções do treino de escalas
  scalesProgress: 'deaf-treino.scales-memory', // domínio de cada desenho de escala (modelo de domínio)
  ear: 'deaf-treino.ear', // opções do treino de ouvido
  earProgress: 'deaf-treino.ear-memory', // domínio de cada nota no treino de ouvido e notas liberadas
  chords: 'deaf-treino.chords', // opções da página de acordes
  chordsProgress: 'deaf-treino.chords-memory', // domínio dos acordes e recordes das trocas
  proficiency: 'deaf-treino.proficiency', // resultado dos testes de nível (o que o radar mostra)
  player: 'deaf-treino.player', // XP e nível do jogador
}

// Teste de nível de cada habilidade: é o que o radar mostra. Treinar não mexe no radar; o teste mede.
// - fast: resposta certa até aqui (ms) vale a questão inteira; slow: a partir daqui vale só floor
// - unlockAfter: respostas de treino depois de um teste para liberar o próximo (o primeiro é livre)
export const PROFICIENCY = {
  fast: 3000,
  slow: 10000,
  floor: 0.2,
  forgotten: 0.5, // valia pelo menos isso no teste anterior e agora errou: "esqueceu"
  history: 30, // quantos resultados antigos guardar (para o gráfico de evolução, no futuro)
  skills: {
    fretboard: { unlockAfter: 100 },
    ear: { unlockAfter: 60 },
    chords: { unlockAfter: 40 },
    scales: { unlockAfter: 40 },
  },
  feedbackMs: 450, // quanto a cor de certo ou errado fica antes da próxima questão
  chordChoices: 6, // no teste de acordes são 6 opções (chutar fica mais difícil)
}

// XP e nível do jogador: medem o esforço, nunca descem. Base para personagem, loja e moedas no futuro.
export const XP = {
  answer: 10, // resposta certa no treino, num item que a pessoa ainda não domina (cai até 2 quando domina)
  minAnswer: 2,
  scalePass: 20, // uma volta certa numa escala, conferida pelo microfone
  changesRound: 15, // uma rodada de trocas de acordes (conta só uma vez por rodada: o toque é da própria pessoa)
  testBase: 50, // terminar um teste de nível
  testScore: 300, // mais isso vezes a nota do teste (0 a 1)
  testRecord: 1000, // e isso vezes o quanto passou do melhor resultado (ex.: +10% = +100 XP)
  levelBase: 100, // XP para ir do nível 1 ao 2; cada nível pede um pouco mais (levelBase × nível^levelGrowth)
  levelGrowth: 1.3,
  days: 400, // quantos dias de XP guardar (para sequência de dias e ranking no futuro)
}

// Notas no braço: modo de resposta, trecho do braço e opções. Começa só com as notas naturais (mais fácil).
export const FRETBOARD = {
  ranges: [5, 12],
  defaults: { mode: 'screen', maxFret: 12, naturalOnly: true, leftHanded: false },
}

// Treino de ouvido: o site toca uma nota e a pessoa diz qual é.
// Com referência, o Dó (C4) toca antes; sem referência, só a nota (o mais difícil).
export const EAR_TOOL = {
  referenceMidi: 60, // Dó central
  gapSeconds: 1.1, // da referência até a nota
  noteSeconds: 2.2, // quanto a nota soa
  autoNextMs: 1100, // depois de um acerto, a próxima nota vem sozinha
  defaults: {
    exercise: 'note',
    // pick: 'auto' = começa com poucos itens e vai liberando; 'custom' = a pessoa escolhe quais (custom)
    note: { mode: 'reference', pick: 'auto', custom: [0, 2, 4, 5, 7, 9, 11] },
    find: { octave: 'any', pick: 'auto', custom: [0, 2, 4, 5, 7, 9, 11] },
    interval: { direction: 'up', pick: 'auto', custom: [4, 7, 12] },
    chord: { style: 'strum', pick: 'auto', custom: ['maj', 'min'] },
    melody: { input: 'guitar', length: 3, root: 0, scale: 'major', motion: 'steps', start: 'tonic', speed: 'normal' },
  },
}

// Escalas: começa na Lá pentatônica menor, desenho 1 (o primeiro desenho que quase todo guitarrista aprende).
// Treino: 80 BPM com uma nota por clique é o ponto de partida recomendado; depois 2 e 4 notas por clique.
export const SCALE_TOOL = {
  minBpm: 40,
  maxBpm: 200,
  bpmStep: 5,
  perBeat: [1, 2, 4],
  countIn: 4, // cliques de contagem antes da primeira nota
  defaults: {
    root: 9,
    scale: 'minorPentatonic',
    labels: 'notes',
    position: 1,
    bpm: 80,
    perBeat: 1,
    pattern: 'updown',
    guide: true,
    leftHanded: false,
  },
}

// Afinador: Lá de referência (A4) e quando a corda conta como "afinada"
export const TUNER = {
  minA4: 415,
  maxA4: 466,
  defaults: { instrumentId: 'guitar', tuningId: 'standard', a4: 440, custom: {} },
  inTuneCents: 5, // dentro de ±5 cents = afinada (o ouvido humano mal percebe menos que isso)
}

// Metrônomo: limites, valores iniciais e compassos prontos.
// beatsPerBar = número de cima do compasso; noteValue = número de baixo (a figura que vale um clique).
// Compassos compostos (6/8, 9/8, 12/8…) têm um tempo meio forte a cada 3 cliques.
export const METRONOME = {
  minBpm: 30,
  maxBpm: 300,
  maxBeats: 16,
  noteValues: [2, 4, 8, 16],
  defaults: { bpm: 100, beatsPerBar: 4, noteValue: 4, accent: true, volume: 0.8 },
  meters: [
    [2, 4],
    [3, 4],
    [4, 4],
    [6, 8],
    [9, 8],
    [12, 8],
  ],
}

// Habilidades: cada uma é uma ferramenta de treino e uma ponta do radar, nesta ordem
// (a primeira fica no topo, as outras seguem no sentido horário).
// Os textos ficam em src/i18n: tools.<id>.name, .short (menus) e .desc.
export const SKILLS = [
  { id: 'fretboard', path: '/fretboard' },
  { id: 'scales', path: '/scales' },
  { id: 'ear', path: '/ear' },
  { id: 'chords', path: '/chords' }, // acordes; as progressões ficam dentro dela
  { id: 'theory', path: '/theory' },
]

// Ferramentas de apoio: não têm nível, então ficam fora do radar
export const UTILITIES = [
  { id: 'metronome', path: '/metronome' },
  { id: 'tuner', path: '/tuner' },
]

// Acordes: dicionário (desenhos no braço), progressões e treino
export const CHORD_TOOL = {
  frets: 15, // o braço vai até a casa 15 (os desenhos móveis também)
  strum: 0.035, // segundos entre uma corda e a próxima na batida
  arpeggio: 0.3, // segundos entre as notas no arpejo
  sections: ['dictionary', 'progressions', 'practice'],
  minBpm: 40,
  maxBpm: 200,
  bpmStep: 5,
  countIn: 4, // cliques antes do primeiro acorde
  beats: [1, 2, 4, 8], // tempos por acorde
  patterns: ['whole', 'quarters', 'pop', 'eighths'], // ritmos de batida (audio/chordPlayer.js)
  voicings: ['open', 'near', 'E', 'A'], // como escolher o desenho de cada acorde da progressão
  maxSteps: 16, // acordes numa progressão montada à mão
  choices: 4, // opções no "que acorde é esse?"
  changeSeconds: [30, 60], // duração das trocas
  changeGetReady: 3, // contagem antes de começar as trocas
  // Modo iniciante: os primeiros acordes e as sequências em tom fácil (só acordes abertos)
  easyChords: [[0, 'maj'], [2, 'maj'], [4, 'maj'], [7, 'maj'], [9, 'maj'], [9, 'min'], [4, 'min'], [2, 'min']],
  easySongs: [
    { id: 'pop', root: 7 }, // G D Em C
    { id: 'threeChords', root: 2 }, // D G A D
    { id: 'fifties', root: 7 }, // G Em C D
    { id: 'sad', root: 7 }, // Em C G D
    { id: 'blues', root: 9 }, // A7 D7 E7
  ],
  defaults: {
    level: 'beginner', // 'beginner' | 'advanced'
    easySong: 'pop',
    section: 'dictionary',
    root: 0,
    type: 'maj',
    voicing: 0, // posição na lista de desenhos do acorde
    view: 'shape', // 'shape' = um desenho; 'all' = todas as notas do acorde no braço
    labels: 'notes', // 'notes' | 'degrees' | 'fingers'
    leftHanded: false,
    prog: {
      root: 0,
      mode: 'major',
      sevenths: false,
      preset: 'pop', // id em PROGRESSIONS (music/chords.js) ou 'custom'
      custom: [0, 3, 4, 0], // graus da progressão montada à mão
      voicing: 'open',
      bpm: 80,
      beats: 4,
      pattern: 'quarters',
      clicks: true,
      guide: true, // o violão toca junto
      ghost: true, // mostra o próximo acorde apagado no braço
    },
    practice: {
      exercise: 'quiz', // 'quiz' (que acorde é esse?) | 'changes' (trocas de 1 minuto)
      quiz: { types: ['maj', 'min', 'dom7'], shapes: 'open', sound: true },
      changes: { a: [9, 'min'], b: [4, 'maj'], seconds: 60 }, // [tônica, tipo] de cada acorde
    },
  },
}
