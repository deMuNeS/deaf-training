import { SKILLS, STORAGE_KEYS, WORKOUT, XP } from '../config.js'

// Meu treino: a lista de blocos (montar) e a contagem do treino rodando (rodar).
// Funções puras; quem guarda no aparelho e dá o XP é a página (src/pages/Workout.jsx).
// Bloco: { activity, amount }. activity é um id de WORKOUT.activities.

const ACTIVITIES = Object.fromEntries(WORKOUT.activities.map((a) => [a.id, a]))

export const activityOf = (id) => ACTIVITIES[id]
export const isTimed = (block) => activityOf(block.activity).unit === 'minutes'

// Quantidade dentro dos limites da unidade, no passo dela (perguntas de 5 em 5, minutos de 1 em 1)
export function clampAmount(activity, amount) {
  const { min, max, step } = WORKOUT.units[activityOf(activity).unit]
  const n = Math.round(Number(amount) / step) * step
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : activityOf(activity).amount
}

export function makeBlock(activity, amount = activityOf(activity).amount) {
  return { activity, amount: clampAmount(activity, amount) }
}

// Um passo para cima ou para baixo na quantidade
export function stepAmount(block, direction) {
  const { step } = WORKOUT.units[activityOf(block.activity).unit]
  return makeBlock(block.activity, block.amount + direction * step)
}

// Lista salva (ou vinda de fora) limpa: só atividades que existem, quantidades válidas, no máximo maxBlocks
export function cleanBlocks(list) {
  if (!Array.isArray(list)) return []
  return list
    .filter((b) => b && activityOf(b.activity))
    .map((b) => makeBlock(b.activity, b.amount))
    .slice(0, WORKOUT.maxBlocks)
}

export const routineBlocks = (routine) => routine.blocks.map(([activity, amount]) => makeBlock(activity, amount))
export const routineById = (id) => WORKOUT.routines.find((r) => r.id === id)

// Meta do bloco: número de perguntas/rodadas ou, nos blocos por tempo, milissegundos
export const blockGoal = (block) => (isTimed(block) ? block.amount * 60000 : block.amount)

// Duração estimada (segundos) de um bloco e do treino (minutos, arredondado)
export function blockSeconds(block) {
  return isTimed(block) ? block.amount * 60 : block.amount * activityOf(block.activity).seconds
}
export function workoutMinutes(blocks) {
  const seconds = blocks.reduce((sum, b) => sum + blockSeconds(b), 0)
  return seconds ? Math.max(1, Math.round(seconds / 60)) : 0
}

export function moveBlock(blocks, from, to) {
  if (to < 0 || to >= blocks.length) return blocks
  const next = [...blocks]
  const [block] = next.splice(from, 1)
  next.splice(to, 0, block)
  return next
}

// Sugestões para o treino que está sendo montado:
// - as habilidades mais fracas do radar que ainda não estão no treino (a atividade principal de cada uma)
// - aquecer com técnica antes, se o treino não começa por ela
// levels: { fretboard: 0..1, ... } (src/progress/skillLevels.js)
export function suggestBlocks(levels, blocks, count = 2) {
  const inside = new Set(blocks.map((b) => activityOf(b.activity).skill))
  const weakest = SKILLS.map((s) => s.id)
    .filter((skill) => !inside.has(skill))
    .sort((a, b) => (levels[a] ?? 0) - (levels[b] ?? 0)) // sort estável: no empate, a ordem do radar
    .slice(0, count)
  const out = weakest.map((skill) => ({ reason: 'weak', at: 'end', block: makeBlock(WORKOUT.main[skill]) }))
  const first = blocks[0]
  if (first && activityOf(first.activity).skill !== 'technique' && blocks.length < WORKOUT.maxBlocks) {
    out.unshift({ reason: 'warmup', at: 'start', block: makeBlock(...WORKOUT.warmup) })
  }
  return out.slice(0, Math.max(0, WORKOUT.maxBlocks - blocks.length))
}

// ---------- Salvo no aparelho ----------
// { name, blocks, savedId, saved: [{ id, name, blocks }] }
// O rascunho (name, blocks) é o que está na tela; savedId diz de qual treino salvo ele veio.

export function readWorkouts() {
  let raw = {}
  try {
    raw = JSON.parse(localStorage.getItem(STORAGE_KEYS.workouts)) ?? {}
  } catch {
    raw = {}
  }
  const saved = Array.isArray(raw.saved)
    ? raw.saved
        .filter((w) => w && typeof w.id === 'string')
        .map((w) => ({ id: w.id, name: String(w.name ?? '').slice(0, 40), blocks: cleanBlocks(w.blocks) }))
    : []
  return {
    name: typeof raw.name === 'string' ? raw.name.slice(0, 40) : '',
    blocks: cleanBlocks(raw.blocks),
    savedId: saved.some((w) => w.id === raw.savedId) ? raw.savedId : null,
    saved,
  }
}

export function saveWorkouts(state) {
  try {
    localStorage.setItem(STORAGE_KEYS.workouts, JSON.stringify(state))
  } catch {
    // sem espaço ou modo privado: segue sem salvar
  }
}

// Guarda o rascunho na lista: atualiza o treino de onde ele veio, ou cria um novo
export function storeDraft(state, id = `w${Date.now().toString(36)}`) {
  const entry = { id: state.savedId ?? id, name: state.name, blocks: state.blocks }
  const exists = state.saved.some((w) => w.id === entry.id)
  const saved = exists ? state.saved.map((w) => (w.id === entry.id ? entry : w)) : [...state.saved, entry]
  return { ...state, savedId: entry.id, saved }
}

// ---------- Treino rodando ----------
// Cada resposta das ferramentas chega como um aviso (PRACTICE_EVENT, src/progress/rewards.js);
// nos blocos por tempo, o relógio soma os milissegundos.

export function startRun(blocks) {
  return { blocks, index: 0, done: 0, answers: 0, correct: 0, reportedMs: 0, results: [] }
}

export const currentBlock = (run) => run.blocks[run.index] ?? null
export const runFinished = (run) => run.index >= run.blocks.length

// Uma resposta (ou rodada) de alguma ferramenta. Só conta se for da habilidade do bloco atual
export function countPractice(run, { skill, correct, count = 1, ms = 0 }) {
  const block = currentBlock(run)
  if (!block || activityOf(block.activity).skill !== skill) return run
  return {
    ...run,
    done: isTimed(block) ? run.done : run.done + count,
    answers: run.answers + count,
    correct: run.correct + (correct ? count : 0),
    reportedMs: run.reportedMs + Math.max(0, ms),
  }
}

// O relógio dos blocos por tempo
export function addTime(run, ms) {
  const block = currentBlock(run)
  if (!block || !isTimed(block)) return run
  return { ...run, done: run.done + Math.max(0, ms) }
}

export function blockDone(run) {
  const block = currentBlock(run)
  return Boolean(block) && run.done >= blockGoal(block)
}

// Fecha o bloco atual (meta batida, pulado ou treino encerrado) e passa para o próximo.
// - xp: XP.workoutBlock se bateu a meta, mais XP.workoutMinute por minuto inteiro nos blocos por tempo
// - ms: tempo de treino que as ferramentas não contaram (para o "tempo praticado")
export function closeBlock(run) {
  const block = currentBlock(run)
  if (!block) return run
  const goal = blockGoal(block)
  const done = Math.min(run.done, goal)
  const completed = run.done >= goal
  const timed = isTimed(block)
  const result = {
    activity: block.activity,
    amount: block.amount,
    skill: activityOf(block.activity).skill,
    done,
    completed,
    answers: run.answers,
    correct: run.correct,
    xp: (completed ? XP.workoutBlock : 0) + (timed ? Math.floor(done / 60000) * XP.workoutMinute : 0),
    ms: timed ? Math.max(0, done - run.reportedMs) : 0,
  }
  return { ...run, index: run.index + 1, done: 0, answers: 0, correct: 0, reportedMs: 0, results: [...run.results, result] }
}

// Resumo do fim: blocos feitos, respostas e o bônus de treino inteiro (nenhum bloco pulado)
export function runSummary(run) {
  const { results, blocks } = run
  const completed = results.filter((r) => r.completed).length
  const answers = results.reduce((sum, r) => sum + r.answers, 0)
  const correct = results.reduce((sum, r) => sum + r.correct, 0)
  const all = blocks.length > 0 && completed === blocks.length
  return { completed, total: blocks.length, answers, correct, bonus: all ? XP.workoutDone : 0 }
}
