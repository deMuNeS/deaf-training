import { STREAK_TIERS, XP } from '../config.js'
import { addXp, dayKey, streakOf } from './player.js'

// Ofensiva (dias seguidos) e meta do dia. Funções puras: recebem o perfil (src/progress/player.js)
// e devolvem o perfil novo. Quem salva e avisa a tela é src/progress/rewards.js.
// - Abrir o site no dia (checkIn) dá XP.checkIn e já conta para a ofensiva
// - Bater a meta do dia (applyGoal) dá o bônus da meta, uma vez por dia

const DAY = 86400000

// Dia "2026-12-08" → data local ao meio-dia (meio-dia evita erro na troca do horário de verão)
const dateOf = (key) => {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d, 12)
}

export const goalById = (id) => XP.goals.find((g) => g.id === id) ?? XP.goals.find((g) => g.id === XP.defaultGoal)
export const goalOf = (player) => goalById(player.goal)

// Primeira visita do dia: XP de presença (mantém a ofensiva). Na segunda visita não muda nada
export function checkIn(player, now) {
  const today = dayKey(now)
  if (player.lastCheckIn === today) return player
  return { ...addXp(player, XP.checkIn, now), lastCheckIn: today }
}

// Bateu a meta do dia agora? Dá o bônus e anota o dia (com a meta da época). bonus = 0 se nada mudou
export function applyGoal(player, now) {
  const today = dayKey(now)
  if (player.goalDays?.[today]) return { player, bonus: 0 }
  const goal = goalOf(player)
  if ((player.days[today] ?? 0) < goal.xp) return { player, bonus: 0 }
  const next = addXp(player, goal.bonus, now)
  const keep = Object.keys({ ...player.goalDays, [today]: 1 }).sort().slice(-XP.days)
  const goalDays = Object.fromEntries(keep.map((k) => [k, k === today ? goal.id : player.goalDays[k]]))
  return { player: { ...next, goalDays }, bonus: goal.bonus }
}

// Maior sequência de dias seguidos com treino (o recorde)
export function bestStreak(days) {
  const keys = Object.keys(days)
    .filter((k) => days[k] > 0)
    .sort()
  let best = 0
  let run = 0
  let last = null
  for (const key of keys) {
    const date = dateOf(key)
    run = last && Math.round((date - last) / DAY) === 1 ? run + 1 : 1
    best = Math.max(best, run)
    last = date
  }
  return best
}

// Primeiro dia da semana e do mês, como "2026-12-06". startsOn: 0 = domingo (padrão), 1 = segunda
export function weekStart(now, startsOn = 0) {
  const d = new Date(now)
  return dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() - startsOn + 7) % 7), 12))
}
export function monthStart(now) {
  const d = new Date(now)
  return dayKey(new Date(d.getFullYear(), d.getMonth(), 1, 12))
}

// XP de hoje, desta semana (desde o primeiro dia dela) e deste mês
export function xpPeriods(days, now, startsOn = 0) {
  const today = dayKey(now)
  const week = weekStart(now, startsOn)
  const month = monthStart(now)
  let xpWeek = 0
  let xpMonth = 0
  for (const [key, xp] of Object.entries(days)) {
    if (key > today) continue
    if (key >= week) xpWeek += xp
    if (key >= month) xpMonth += xp
  }
  return { xpToday: days[today] ?? 0, xpWeek, xpMonth }
}

// Calendário do mês atual: os dias com o XP de cada um, se bateu a meta, e onde a primeira semana começa
// (0 = primeira coluna). Os dias que ainda não chegaram vêm com future: true
export function monthCalendar(player, now, startsOn = 0) {
  const d = new Date(now)
  const year = d.getFullYear()
  const month = d.getMonth()
  const today = dayKey(now)
  const count = new Date(year, month + 1, 0).getDate()
  const cells = []
  for (let day = 1; day <= count; day++) {
    const key = dayKey(new Date(year, month, day, 12))
    cells.push({ key, day, xp: player.days[key] ?? 0, goal: Boolean(player.goalDays?.[key]), today: key === today, future: key > today })
  }
  return { year, month, firstWeekday: (new Date(year, month, 1).getDay() - startsOn + 7) % 7, cells }
}

// Marca da ofensiva (cor da chama): a maior marca que os dias seguidos já passaram
export function streakTier(days) {
  return STREAK_TIERS.reduce((tier, t) => (days >= t.days ? t : tier), STREAK_TIERS[0])
}

// Tudo o que a tela da ofensiva mostra: dias seguidos, recorde, meta e XP de hoje, da semana e do mês
export function streakSummary(player, now, startsOn = 0) {
  const streak = streakOf(player.days, now)
  return {
    streak,
    tier: streakTier(streak),
    best: Math.max(streak, bestStreak(player.days)),
    goal: goalOf(player),
    goalDone: Boolean(player.goalDays?.[dayKey(now)]),
    ...xpPeriods(player.days, now, startsOn),
  }
}
