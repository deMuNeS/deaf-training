import { describe, expect, it } from 'vitest'
import { XP } from '../config.js'
import { dayKey } from './player.js'
import { applyGoal, bestStreak, checkIn, goalById, monthCalendar, weekStart, xpPeriods } from './streak.js'

// Terça, 8 de dezembro de 2026, 15 h (hora local)
const NOW = new Date(2026, 11, 8, 15).getTime()
const DAY = 86400000
const EMPTY = { xp: 0, days: {}, goalDays: {}, goal: null, lastCheckIn: null }

describe('ofensiva e meta do dia', () => {
  it('a primeira visita do dia dá XP; a segunda não', () => {
    const one = checkIn(EMPTY, NOW)
    expect(one.xp).toBe(XP.checkIn)
    expect(one.days[dayKey(NOW)]).toBe(XP.checkIn)
    expect(checkIn(one, NOW + 3600000)).toBe(one)
    expect(checkIn(one, NOW + DAY).xp).toBe(2 * XP.checkIn)
  })

  it('bater a meta dá o bônus uma vez por dia, maior nas metas difíceis', () => {
    const goal = goalById('regular')
    const below = { ...EMPTY, goal: 'regular', xp: goal.xp - 1, days: { [dayKey(NOW)]: goal.xp - 1 } }
    expect(applyGoal(below, NOW).bonus).toBe(0)
    const reached = { ...below, xp: goal.xp, days: { [dayKey(NOW)]: goal.xp } }
    const { player, bonus } = applyGoal(reached, NOW)
    expect(bonus).toBe(goal.bonus)
    expect(player.xp).toBe(goal.xp + goal.bonus)
    expect(player.goalDays[dayKey(NOW)]).toBe('regular')
    expect(applyGoal(player, NOW).bonus).toBe(0) // já ganhou hoje
    const bonuses = XP.goals.map((g) => g.bonus / g.xp)
    expect([...bonuses].sort((a, b) => a - b)).toEqual(bonuses) // quanto mais difícil, maior a proporção
  })

  it('meta desconhecida vira a meta padrão', () => {
    expect(goalById('nada').id).toBe(XP.defaultGoal)
  })

  it('recorde de dias seguidos', () => {
    const days = { '2026-11-01': 5, '2026-11-02': 5, '2026-11-03': 5, '2026-11-10': 5, '2026-11-11': 5, '2026-11-30': 5, '2026-12-01': 5 }
    expect(bestStreak(days)).toBe(3)
    expect(bestStreak({ '2026-11-30': 5, '2026-12-01': 5, '2026-12-02': 5, '2026-12-03': 5 })).toBe(4) // virada de mês
    expect(bestStreak({})).toBe(0)
  })

  it('XP de hoje, da semana (desde domingo) e do mês', () => {
    expect(weekStart(NOW)).toBe('2026-12-06')
    expect(weekStart(NOW, 1)).toBe('2026-12-07') // semana começando na segunda
    expect(weekStart(new Date(2026, 11, 6, 10).getTime(), 1)).toBe('2026-11-30') // domingo é o fim dela
    const days = { '2026-11-30': 40, '2026-12-05': 10, '2026-12-06': 20, '2026-12-08': 30, '2026-12-09': 99 }
    expect(xpPeriods(days, NOW)).toEqual({ xpToday: 30, xpWeek: 50, xpMonth: 60 })
  })

  it('calendário do mês', () => {
    const player = { ...EMPTY, days: { '2026-12-01': 10, '2026-12-08': 40 }, goalDays: { '2026-12-08': 'light' } }
    const cal = monthCalendar(player, NOW)
    expect(cal.cells).toHaveLength(31)
    expect(cal.firstWeekday).toBe(2) // 1º de dezembro de 2026 é terça
    expect(cal.cells[7]).toMatchObject({ day: 8, xp: 40, goal: true, today: true, future: false })
    expect(cal.cells[8].future).toBe(true)
  })
})
