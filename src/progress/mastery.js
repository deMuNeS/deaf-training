// Modelo de domínio de um item (ex.: uma casa do braço), baseado em pesquisa sobre memória e fluência.
//
// 1. Memória (quanto a pessoa ainda lembra): curva de esquecimento com meia-vida, como no modelo
//    do Duolingo (Settles & Meeder, 2016): chance de lembrar = 2^(-tempo desde o último treino / meia-vida).
//    - Acertou: a meia-vida cresce. Cresce MUITO mais quando a pessoa já estava esquecendo (efeito de
//      espaçamento: revisar em dias diferentes fixa mais que repetir 20 vezes seguidas; o FSRS do Anki
//      usa a mesma ideia). Respostas rápidas fazem crescer mais (como o "Easy" do FSRS).
//    - Errou: a meia-vida cai pela metade (regra original do Duolingo).
// 2. Fluência (quanto a resposta é automática): tempo de resposta dos últimos acertos. Saber "contando
//    casas a partir de uma bolinha" ainda não é domínio. O método ARTS (Mettler, Massey & Kellman)
//    usa acerto E tempo de resposta para decidir quando um item está dominado.
//
// Domínio = chance de lembrar agora × força da memória × fluência, de 0 a 1.
// Funções puras: recebem o "agora" (em ms) para poderem ser testadas.

const HOUR = 3600 * 1000

export const SPEED = {
  screen: { fast: 1500, slow: 6000 }, // nomear a nota de uma casa na tela (ms)
  guitar: { fast: 3000, slow: 10000 }, // achar e tocar a nota no violão (ms)
  ear: { fast: 1500, slow: 6000 }, // reconhecer uma nota de ouvido (ms depois que ela começa a soar)
  earGuitar: { fast: 4500, slow: 15000 }, // ouvir uma nota e achar no violão (ms depois que ela começa a soar)
  scale: { fast: 250, slow: 1000 }, // tocar uma escala junto com o clique (ms de uma nota para a outra)
  chordName: { fast: 2500, slow: 9000 }, // reconhecer um desenho de acorde no braço
  chordChange: { fast: 1000, slow: 4000 }, // trocar de um acorde para outro (ms por troca: 60 por minuto = rápido)
}
export const IDLE_MS = 45 * 1000 // resposta mais demorada que isso: a pessoa saiu, o tempo não vale

const FIRST_HALF_LIFE = 4 // horas: meia-vida depois do primeiro acerto (2 a 6 h, conforme a rapidez)
const MIN_HALF_LIFE = 0.25 // horas
const MAX_HALF_LIFE = 24 * 365 // horas
const MASSED_GAIN = 0.15 // quanto cresce repetindo logo em seguida (quase nada)
const SPACED_GAIN = 3 // quanto cresce revisando quando já estava esquecendo
const LAPSE = 0.5 // errou: meia-vida pela metade
const STRENGTH_REF = 24 // horas: meia-vida de 1 dia = memória com metade da força
const SPEEDS_KEPT = 3 // a fluência olha os 3 últimos acertos

const clamp01 = (x) => Math.min(1, Math.max(0, x))

function median(values) {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

// Rapidez de 0 (lento) a 1 (rápido), conforme o tipo de exercício
export function speedScore(ms, mode = 'screen') {
  const { fast, slow } = SPEED[mode] ?? SPEED.screen
  return clamp01((slow - ms) / (slow - fast))
}

// Chance de lembrar agora (0 a 1)
export function recallProbability(item, now) {
  if (!item) return 0
  const hours = Math.max(0, now - item.last) / HOUR
  return 2 ** (-hours / item.h)
}

// Registra uma resposta e devolve o item atualizado (não altera o original)
// item = { h: meia-vida em horas, last: quando treinou (ms), reps, lapses, speeds: [rapidez dos últimos acertos] }
export function reviewItem(item, { correct, ms, mode = 'screen', now }) {
  const timed = ms != null && ms <= IDLE_MS
  const speed = correct && timed ? speedScore(ms, mode) : null
  const speeds = speed == null ? (item?.speeds ?? []) : [...(item?.speeds ?? []), speed].slice(-SPEEDS_KEPT)

  let h
  if (!item) {
    h = correct ? FIRST_HALF_LIFE * (0.5 + (speed ?? 0.5)) : MIN_HALF_LIFE
  } else if (correct) {
    const p = recallProbability(item, now)
    h = item.h * (1 + (MASSED_GAIN + SPACED_GAIN * (1 - p)) * (0.5 + (speed ?? 0.5)))
  } else {
    h = item.h * LAPSE
  }

  return {
    h: Math.min(MAX_HALF_LIFE, Math.max(MIN_HALF_LIFE, h)),
    last: now,
    reps: (item?.reps ?? 0) + 1,
    lapses: (item?.lapses ?? 0) + (correct ? 0 : 1),
    speeds,
  }
}

// Domínio de um item agora (0 a 1)
export function itemMastery(item, now) {
  if (!item || !item.speeds?.length) return 0 // nunca acertou com tempo medido
  const recall = recallProbability(item, now)
  const strength = item.h / (item.h + STRENGTH_REF)
  const fluency = 0.2 + 0.8 * median(item.speeds) // lento mas certo ainda vale um pouco
  return recall * strength * fluency
}

// Domínio médio de uma lista de itens (os que nunca foram treinados contam como 0)
export function averageMastery(items, keys, now) {
  if (!keys.length) return 0
  return keys.reduce((sum, key) => sum + itemMastery(items[key], now), 0) / keys.length
}
