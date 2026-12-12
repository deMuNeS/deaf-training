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

// Todas as chaves do site começam com isto (Baixar meus dados junta só estas)
export const STORAGE_PREFIX = 'deaf-treino.'

export const STORAGE_KEYS = {
  language: 'deaf-treino.language',
  skills: 'deaf-treino.skills',
  metronome: 'deaf-treino.metronome',
  tuner: 'deaf-treino.tuner',
  fretboard: 'deaf-treino.fretboard', // configurações do treino de notas no braço
  fretboardMap: 'deaf-treino.fretboard-map', // mapa das notas: parte aberta, notas, cordas e casas escolhidas
  fretboardProgress: 'deaf-treino.fretboard-memory', // memória e rapidez de cada casa (modelo de domínio)
  scales: 'deaf-treino.scales', // tom, escala, desenho e opções do treino de escalas
  scalesProgress: 'deaf-treino.scales-memory', // domínio de cada desenho de escala (modelo de domínio)
  ear: 'deaf-treino.ear', // opções do treino de ouvido
  earProgress: 'deaf-treino.ear-memory', // domínio de cada nota no treino de ouvido e notas liberadas
  chords: 'deaf-treino.chords', // opções da página de acordes
  theory: 'deaf-treino.theory', // opções da página de teoria (parte aberta, progressões e assuntos do treino)
  technique: 'deaf-treino.technique', // opções da página de técnica e os recordes limpos de cada exercício
  chordsProgress: 'deaf-treino.chords-memory', // domínio dos acordes e recordes das trocas
  proficiency: 'deaf-treino.proficiency', // medição discreta do domínio de cada item (o que o radar mostra)
  player: 'deaf-treino.player', // perfil do jogador: XP, nível, estatísticas e conquistas
  workouts: 'deaf-treino.workouts', // treino montado (rascunho) e os treinos salvos pela pessoa
  tours: 'deaf-treino.tours', // páginas cuja apresentação em balões já abriu sozinha uma vez
  streakSeen: 'deaf-treino.streak-seen', // última ofensiva comemorada (o aviso só aparece quando ela sobe)
  settings: 'deaf-treino.settings', // página Configurações (src/settings/settings.js)
}

// Medição discreta do domínio (o que o radar mostra): algumas perguntas do treino medem, sem aviso.
// - fast: resposta certa até aqui (ms) vale o item inteiro; slow: a partir daqui vale só floor
// - unseenMs: só mede item que não apareceu nesse tempo; reprobeMs: mede cada item no máximo a cada tanto
export const PROFICIENCY = {
  fast: 3000,
  slow: 10000,
  floor: 0.2,
  chance: 0.5, // havendo item pronto para medir, metade das perguntas mede
  unseenMs: 60 * 60 * 1000,
  reprobeMs: 12 * 60 * 60 * 1000,
  scale: { fast: 250, slow: 1000, floor: 0.2 }, // escalas: ms de uma nota para a outra numa volta certa
  theory: { fast: 5000, slow: 15000, floor: 0.2 }, // teoria: ler a pergunta leva mais tempo
  technique: { fast: 170, slow: 750, floor: 0.2 }, // exercícios: semicolcheias a 90 BPM valem tudo; colcheias a 40, quase nada
  forgotten: 0.5, // valia pelo menos isso e agora errou: esqueceu
  changesKept: 30, // quantos esqueceu/aprendeu guardar (para as estatísticas)
  historyDays: 180, // quantos dias do domínio guardar (para gráficos no futuro)
}

// XP e nível do jogador: medem o esforço, nunca descem. Base para personagem, loja e moedas no futuro.
// Página Configurações: valores de cada opção, o padrão e as que ainda não fazem nada (etiqueta Em breve)
export const SETTINGS = {
  defaults: {
    weekStart: 'sunday',
    sounds: true,
    accent: 'cyan',
    theme: 'dark',
    textSize: 'normal',
    motion: 'auto',
    hand: 'right',
    noteNames: 'letters',
    instrument: 'acoustic',
    reminder: false,
    streakRisk: true,
    news: false,
    rankings: true,
    publicProfile: true,
  },
  choices: {
    weekStart: ['sunday', 'monday'],
    theme: ['dark', 'light', 'system'],
    textSize: ['normal', 'large'],
    motion: ['auto', 'reduce'],
    hand: ['right', 'left'],
    noteNames: ['letters', 'solfege'],
    instrument: ['acoustic', 'electric'],
  },
  // Cores de destaque (a primeira é a do tema)
  accents: { cyan: '#4fb3bf', blue: '#6f9bff', violet: '#a98bff', pink: '#f07fae', gold: '#e2b14f' },
  // as mesmas no tema claro, mais escuras (a primeira é a de html[data-theme='light'] em theme.css)
  accentsLight: { cyan: '#19707b', blue: '#2f5fcf', violet: '#6a4bc9', pink: '#b8336e', gold: '#8a6410' },
  // cor do fundo de cada tema (barra do navegador no celular); a do escuro é COLORS.bg
  lightBg: '#E9EDF1',
  soon: ['instrument', 'reminder', 'streakRisk', 'news', 'rankings', 'publicProfile'],
}

// Marcas da ofensiva: a partir de quantos dias seguidos a chama muda de cor (as cores ficam em player.css)
export const STREAK_TIERS = [
  { id: 'start', days: 0 },
  { id: 'week', days: 7 },
  { id: 'month', days: 30 },
  { id: 'quarter', days: 90 },
  { id: 'half', days: 180 },
  { id: 'year', days: 365 },
]

export const XP = {
  answer: 10, // resposta certa no treino, num item que a pessoa ainda não domina (cai até 2 quando domina)
  minAnswer: 2,
  scalePass: 20, // uma volta certa numa escala, conferida pelo microfone
  techniquePass: 20, // uma volta certa num exercício de técnica, conferida pelo microfone
  changesRound: 15, // uma rodada de trocas de acordes (conta só uma vez por rodada: o toque é da própria pessoa)
  workoutBlock: 10, // um bloco do treino montado feito até a meta
  workoutMinute: 10, // cada minuto de um bloco por tempo (técnica, escalas, progressões), com ou sem microfone
  workoutDone: 50, // o treino montado inteiro, sem pular nenhum bloco
  // Ofensiva (dias seguidos): abrir o site no dia já conta e dá um pouco de XP.
  // Meta do dia (a pessoa escolhe): bater a meta dá um bônus, maior nas metas mais difíceis (uma vez por dia)
  checkIn: 5,
  goals: [
    { id: 'light', xp: 30, bonus: 5 },
    { id: 'regular', xp: 100, bonus: 20 },
    { id: 'serious', xp: 200, bonus: 50 },
    { id: 'intense', xp: 400, bonus: 120 },
  ],
  defaultGoal: 'regular',
  levelBase: 100, // XP para ir do nível 1 ao 2; cada nível pede um pouco mais (levelBase × nível^levelGrowth)
  levelGrowth: 1.3,
  days: 400, // quantos dias de XP guardar (para sequência de dias e ranking no futuro)
}

// Notas no braço: modo de resposta, trecho do braço e opções. Começa só com as notas naturais (mais fácil).
export const FRETBOARD = {
  ranges: [5, 12],
  defaults: { mode: 'screen', maxFret: 12, naturalOnly: true, leftHanded: false },
  // Mapa das notas: quem chega pela primeira vez vê o mapa antes de treinar
  sections: ['map', 'practice'],
  mapDefaults: { section: 'map', naturalsOnly: true, maxFret: 12 },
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
  { id: 'technique', path: '/technique' }, // exercícios de dedos e palhetada, e as escalas tocadas junto
  { id: 'ear', path: '/ear' },
  { id: 'chords', path: '/chords' },
  { id: 'theory', path: '/theory' }, // intervalos, tons, campo harmônico, escalas e progressões
]

// Ferramentas de apoio: não têm nível, então ficam fora do radar
export const UTILITIES = [
  { id: 'metronome', path: '/metronome' },
  { id: 'tuner', path: '/tuner' },
]

// Acordes: dicionário (desenhos no braço), sequências prontas (só no iniciante) e treino
export const CHORD_TOOL = {
  frets: 15, // o braço vai até a casa 15 (os desenhos móveis também)
  strum: 0.035, // segundos entre uma corda e a próxima na batida
  arpeggio: 0.3, // segundos entre as notas no arpejo
  sections: ['dictionary', 'progressions', 'practice'],
  minBpm: 40,
  maxBpm: 200,
  bpmStep: 5,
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

// Teoria musical: partes da página e o treino (perguntas de múltipla escolha, com explicação)
export const THEORY_TOOL = {
  sections: ['practice', 'intervals', 'scales', 'progressions', 'circle'],
  defaults: {
    section: 'practice',
    topics: ['intervals', 'fretIntervals', 'keys', 'harmony', 'chords', 'scales', 'progressions'], // misturado
  },
  nextMs: 1800, // depois de um acerto, a próxima vem sozinha (dá tempo de ler a explicação); no erro, a pessoa avança
}

// Contagem antes de tocar junto (escalas, técnica e progressões): cliques no andamento, mas sempre
// de 3 a 5 segundos, para dar tempo de se preparar mesmo num BPM alto (src/music/countIn.js)
export const COUNT_IN = { minSec: 3, maxSec: 5, bar: 4 }

// Técnica: exercícios com o metrônomo (e o microfone, se a pessoa quiser), escada de velocidade e rotina do dia
export const TECHNIQUE_TOOL = {
  sections: ['exercises', 'routine'],
  minBpm: 30,
  maxBpm: 220,
  bpmStep: 4, // os métodos de velocidade sobem de 2 a 5 BPM por vez
  perBeat: [1, 2, 4],
  cleanPasses: 3, // voltas limpas seguidas (90% das notas) para a escada subir o andamento
  routineMinutes: 2, // cada passo da rotina do dia
  defaults: { section: 'exercises', exercise: 'chromatic', order: '1234', pair: '12', start: 5, bpm: 60, perBeat: 2, guide: true, ladder: true },
}

// Meu treino: a pessoa junta blocos de várias habilidades (ex.: 50 notas, 10 acordes, 5 min de progressões)
// e o site roda um depois do outro, abrindo a ferramenta de cada bloco (src/pages/Workout.jsx).
// Cada atividade diz:
// - skill: para qual habilidade vão as respostas e o tempo; page: a ferramenta que abre
// - preset: opções forçadas na ferramenta (a parte e o exercício certos)
// - unit: answers (perguntas), rounds (rodadas) ou minutes; amount: quantidade sugerida
// - seconds: quanto cada pergunta ou rodada leva, em média (só para estimar a duração do treino)
// No menu principal (depois das habilidades) e na barra de abas do celular.
// Apresentação em balões de cada página (src/components/Tour.jsx). Abre sozinha na primeira visita
// de cada página (menos a inicial, que tem o botão Comece por aqui), e o botão ? do cabeçalho mostra de novo.
// Cada passo aponta para um elemento (target); passos cujo elemento não está na tela são pulados.
// Os textos ficam em tour.steps.<id> (id com ponto = grupo.passo).
export const PAGE_TOURS = {
  '/': [
    // o menu de texto some quando a página desce: este passo vem primeiro, ainda no topo
    { id: 'home.nav', target: '.header__nav', scroll: false },
    { id: 'home.skills', target: '.skills__chart' },
    { id: 'home.player', target: '.player' },
    { id: 'home.plan', target: '.plan__intro' },
    { id: 'home.tools', target: '.utility-nav', scroll: false },
    { id: 'home.help', target: '.menu-btn', scroll: false },
  ],
  '/fretboard': [
    { id: 'fretboard.sections', target: '.fbt .chd__sections' },
    { id: 'fretboard.board', target: '.fbm .fbt__board' },
    { id: 'fretboard.controls', target: '.fbm__controls' },
    { id: 'fretboard.tips', target: '.fbm__tips-title' },
  ],
  '/technique': [
    { id: 'technique.sections', target: '.tec .chd__sections' },
    { id: 'technique.controls', target: '.tec .scl__controls' },
    { id: 'technique.board', target: '.tec .scl__board' },
    { id: 'technique.train', target: '.tec .scl__train' },
  ],
  '/ear': [
    { id: 'ear.exercises', target: '.ear__exercises' },
    { id: 'ear.play', target: '.ear__stage' },
    { id: 'ear.answers', target: '.ear__answers' },
    { id: 'ear.level', target: '.ear__level' },
  ],
  '/chords': [
    { id: 'chords.sections', target: '.chd .chd__sections' },
    { id: 'chords.level', target: '.chd__level' },
    { id: 'chords.pick', target: '.chs__chords' },
    { id: 'chords.board', target: '.chd__board' },
  ],
  '/theory': [
    { id: 'theory.sections', target: '.thy .chd__sections' },
    { id: 'theory.topics', target: '.thq__topics' },
    { id: 'theory.card', target: '.thq__card' },
  ],
  '/workout': [
    { id: 'workout.list', target: '.wkt-list' },
    { id: 'workout.add', target: '.wkt-add' },
    { id: 'workout.routines', target: '.wkt-side' },
  ],
  '/stats': [
    { id: 'stats.level', target: '.stats__level' },
    { id: 'stats.kpis', target: '.stats__kpis' },
    { id: 'stats.streak', target: '.streak' },
    { id: 'stats.goals', target: '.streak__goals' },
  ],
  '/metronome': [
    { id: 'metronome.bpm', target: '.metro__stage' },
    { id: 'metronome.play', target: '.metro__transport' },
    { id: 'metronome.options', target: '.metro__options' },
  ],
  '/tuner': [
    { id: 'tuner.controls', target: '.tuner__controls' },
    { id: 'tuner.mic', target: '.tuner__display' },
    { id: 'tuner.strings', target: '.tuner__strings-wrap' },
  ],
}

export const WORKOUT = {
  path: '/workout',
  maxBlocks: 12,
  nextMs: 4000, // depois de bater a meta, o próximo bloco começa sozinho depois disso
  units: {
    answers: { min: 5, max: 200, step: 5 },
    rounds: { min: 1, max: 20, step: 1 },
    minutes: { min: 1, max: 60, step: 1 },
  },
  activities: [
    { id: 'fretboard', skill: 'fretboard', page: 'fretboard', preset: { section: 'practice' }, unit: 'answers', amount: 30, seconds: 5 },
    { id: 'chromatic', skill: 'technique', page: 'technique', preset: { section: 'exercises', exercise: 'chromatic' }, unit: 'minutes', amount: 5 },
    { id: 'spider', skill: 'technique', page: 'technique', preset: { section: 'exercises', exercise: 'spider' }, unit: 'minutes', amount: 3 },
    { id: 'skip', skill: 'technique', page: 'technique', preset: { section: 'exercises', exercise: 'skip' }, unit: 'minutes', amount: 3 },
    { id: 'legato', skill: 'technique', page: 'technique', preset: { section: 'exercises', exercise: 'legato' }, unit: 'minutes', amount: 3 },
    { id: 'picking', skill: 'technique', page: 'technique', preset: { section: 'exercises', exercise: 'picking' }, unit: 'minutes', amount: 3 },
    { id: 'scales', skill: 'technique', page: 'theory', preset: { section: 'scales' }, unit: 'minutes', amount: 5 },
    { id: 'earNote', skill: 'ear', page: 'ear', preset: { exercise: 'note' }, unit: 'answers', amount: 20, seconds: 7 },
    { id: 'earFind', skill: 'ear', page: 'ear', preset: { exercise: 'find' }, unit: 'answers', amount: 15, seconds: 9 },
    { id: 'earInterval', skill: 'ear', page: 'ear', preset: { exercise: 'interval' }, unit: 'answers', amount: 20, seconds: 7 },
    { id: 'earChord', skill: 'ear', page: 'ear', preset: { exercise: 'chord' }, unit: 'answers', amount: 15, seconds: 7 },
    { id: 'earMelody', skill: 'ear', page: 'ear', preset: { exercise: 'melody' }, unit: 'answers', amount: 10, seconds: 15 },
    { id: 'chordQuiz', skill: 'chords', page: 'chords', preset: { section: 'practice', practice: { exercise: 'quiz' } }, unit: 'answers', amount: 10, seconds: 6 },
    { id: 'chordChanges', skill: 'chords', page: 'chords', preset: { section: 'practice', practice: { exercise: 'changes' } }, unit: 'rounds', amount: 3, seconds: 75 },
    { id: 'progressions', skill: 'chords', page: 'theory', preset: { section: 'progressions' }, unit: 'minutes', amount: 5 },
    { id: 'theory', skill: 'theory', page: 'theory', preset: { section: 'practice' }, unit: 'answers', amount: 20, seconds: 12 },
  ],
  // A atividade principal de cada habilidade (usada nas sugestões)
  main: { fretboard: 'fretboard', technique: 'chromatic', ear: 'earNote', chords: 'chordQuiz', theory: 'theory' },
  warmup: ['chromatic', 3], // sugestão de aquecer antes, se o treino não começa pela técnica
  // Rotinas prontas: aquecimento primeiro, depois o que pede atenção, e a música (progressões) no fim
  routines: [
    { id: 'warmup', blocks: [['chromatic', 4], ['spider', 3], ['legato', 3]] },
    { id: 'quick', blocks: [['chromatic', 3], ['fretboard', 20], ['earNote', 15]] },
    { id: 'balanced', blocks: [['chromatic', 5], ['fretboard', 30], ['chordChanges', 3], ['earNote', 20], ['progressions', 5]] },
    { id: 'full', blocks: [['chromatic', 5], ['skip', 5], ['fretboard', 50], ['chordQuiz', 10], ['earNote', 50], ['progressions', 5]] },
    { id: 'ears', blocks: [['earNote', 25], ['earInterval', 20], ['earChord', 15], ['theory', 20]] },
    { id: 'speed', blocks: [['chromatic', 4], ['picking', 4], ['skip', 4], ['legato', 4], ['scales', 4]] },
  ],
  home: ['warmup', 'balanced', 'full'], // as que aparecem na página inicial (se a pessoa ainda não salvou treinos)
}

// Cifras e tabs (página inicial): a cifra e a tab abrem no site deles, em outra aba
// (os termos deles não deixam mostrar dentro de outro site); os vídeos do YouTube tocam aqui mesmo.
export const SONGS = {
  chordsUrl: 'https://www.cifraclub.com.br/?q=',
  tabsUrl: 'https://www.songsterr.com/?pattern=',
  youtubeUrl: 'https://www.youtube.com/results?search_query=',
  searchApi: 'https://www.googleapis.com/youtube/v3/search',
  embedUrl: 'https://www.youtube-nocookie.com/embed/', // versão do player que não guarda cookies até dar play
  results: 8, // vídeos por pesquisa
  // Chave da API do YouTube, no arquivo .env.local (fora do git). Sem ela, a pesquisa abre o YouTube em outra aba.
  apiKey: import.meta.env.VITE_YOUTUBE_API_KEY ?? '',
}

// Contas (Supabase). google: liga o botão "Continuar com Google" depois de configurar o Google no Supabase.
export const ACCOUNTS = {
  path: '/account',
  settingsPath: '/settings',
  google: false,
  // Nome de usuário: a mesma regra da tabela "profiles" (supabase/01_perfis.sql)
  username: { pattern: '^[a-z0-9_]{3,20}$', min: 3, max: 20 },
}

// Desafio do dia (supabase/03_desafio.sql). O tempo e as perguntas valem pelo servidor:
// estes números só desenham a tela e o resultado para compartilhar.
export const CHALLENGE = {
  path: '/desafio',
  questions: 7,
  seconds: 25,
  maxPoints: 700,
  functionName: 'desafio-resposta', // supabase/functions/desafio-resposta
  // Um quadradinho por pergunta no resultado copiado: da faixa mais comum (1) à mais rara (6)
  shareTiers: ['🟫', '🟥', '🟧', '🟨', '🟩', '🟪'],
  shareMiss: '⬛',
}
