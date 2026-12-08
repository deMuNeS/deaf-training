import { STORAGE_KEYS, XP } from '../config.js'

// Perfil do jogador: XP, nível, estatísticas e conquistas. Hoje fica só no aparelho; no futuro vai para a conta.
// O XP mede o esforço: nunca desce (errar só não ganha). O quanto a pessoa SABE fica no radar,
// medido de forma discreta durante o treino (src/progress/proficiency.js).
// Para não dar para "farmar": uma resposta certa num item que a pessoa já domina vale pouco (2 XP);
// num item fraco ou novo vale bem mais (10 XP). Repetir o fácil rende pouco; treinar o difícil rende mais.
//
// Formato (v2), pensado para virar a conta depois:
// { v, id, createdAt,               ← id aleatório do perfil, para ligar a uma conta no futuro
//   name, title,                    ← nome e título escolhido (perfil, ainda sem tela)
//   xp, days: { "2026-12-07": XP },  ← XP total e de cada dia (sequência de dias, ranking semanal)
//   stats: { fretboard: { answers, correct, ms } … },
//   achievements: { id: quando ganhou }, titles: [títulos liberados],   ← conquistas (ainda sem lista)
//   goal, lastCheckIn, goalDays: { "2026-12-07": id da meta } }       ← meta do dia e ofensiva (src/progress/streak.js)

export const XP_EVENT = 'deaf:xp' // avisa a tela (cabeçalho) quando a pessoa ganha XP

const EMPTY = { v: 2, id: null, createdAt: null, name: null, title: null, xp: 0, days: {}, stats: {}, achievements: {}, titles: [], goal: null, lastCheckIn: null, goalDays: {} }

// XP para ir do nível "level" ao próximo
export const xpToNext = (level) => Math.round((XP.levelBase * level ** XP.levelGrowth) / 10) * 10

// Nível a partir do XP total: { level, into (XP dentro do nível), need (XP do nível inteiro) }
export function levelOf(xp) {
  let level = 1
  let rest = Math.max(0, Math.floor(xp))
  while (rest >= xpToNext(level)) {
    rest -= xpToNext(level)
    level++
  }
  return { level, into: rest, need: xpToNext(level) }
}

// XP de uma resposta certa do treino. mastery = domínio do item ANTES da resposta (0 a 1, mastery.js)
export function answerXp(mastery = 0, base = XP.answer) {
  const m = Math.min(1, Math.max(0, mastery))
  return Math.max(XP.minAnswer, Math.round(base * (1 - 0.8 * m)))
}

// Dia local no formato 2026-12-07 (para contar o XP de cada dia)
export function dayKey(now) {
  const d = new Date(now)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

// Soma XP ao jogador (puro). Devolve o jogador novo
export function addXp(player, amount, now) {
  const gain = Math.max(0, Math.round(amount))
  if (!gain) return player
  const day = dayKey(now)
  const days = { ...player.days, [day]: (player.days[day] ?? 0) + gain }
  const keep = Object.keys(days).sort().slice(-XP.days) // guarda só os dias mais recentes
  return { ...player, xp: player.xp + gain, days: Object.fromEntries(keep.map((k) => [k, days[k]])) }
}

// Conta uma resposta (ou uma rodada) do treino nas estatísticas (puro). ms: tempo de treino que ela levou
export function addPractice(player, skill, { correct, ms = 0, count = 1 }) {
  const old = player.stats[skill] ?? { answers: 0, correct: 0, ms: 0 }
  const now = {
    answers: old.answers + count,
    correct: old.correct + (correct ? count : 0),
    ms: old.ms + Math.max(0, Math.round(ms)),
  }
  return { ...player, stats: { ...player.stats, [skill]: now } }
}

// Dias seguidos com treino, terminando hoje (ou ontem: a sequência só quebra se passar um dia inteiro)
export function streakOf(days, now) {
  const DAY = 86400000
  let cursor = days[dayKey(now)] ? now : now - DAY
  let count = 0
  while (days[dayKey(cursor)]) {
    count++
    cursor -= DAY
  }
  return count
}

// XP ganho nos últimos n dias (contando hoje)
export function xpInDays(days, now, n) {
  let sum = 0
  for (let i = 0; i < n; i++) sum += days[dayKey(now - i * 86400000)] ?? 0
  return sum
}

// ---------- Salvo no aparelho ----------

const newId = () => globalThis.crypto?.randomUUID?.() ?? `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`

// Lê o perfil (o formato antigo, só com XP, vira o novo sozinho)
export function readPlayer() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.player))
    if (saved && Number.isFinite(saved.xp)) {
      return { ...EMPTY, ...saved, v: 2, days: { ...saved.days }, stats: { ...saved.stats }, achievements: { ...saved.achievements }, goalDays: { ...saved.goalDays } }
    }
  } catch {
    // dado corrompido ou localStorage bloqueado: começa do zero
  }
  return EMPTY
}

export function savePlayer(player) {
  const out = { ...player, id: player.id ?? newId(), createdAt: player.createdAt ?? Date.now() }
  try {
    localStorage.setItem(STORAGE_KEYS.player, JSON.stringify(out))
  } catch {
    // sem problema: só não fica salvo
  }
  return out
}

// Avisa a tela que o XP mudou. source: de onde veio ('practice', 'workout', 'checkin', 'goal'…);
// extra: detalhes a mais (ex.: { goalBonus } quando bateu a meta do dia)
export function announceXp(before, after, source = 'practice', extra = {}) {
  const gained = after.xp - before.xp
  if (gained <= 0) return
  const levelUp = levelOf(after.xp).level > levelOf(before.xp).level
  window.dispatchEvent(new CustomEvent(XP_EVENT, { detail: { gained, xp: after.xp, levelUp, source, ...extra } }))
}
