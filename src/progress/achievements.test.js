import { describe, expect, it } from 'vitest'
import { grantAchievements, newAchievements } from './achievements.js'

const LIST = [
  { id: 'half', check: ({ levels }) => levels.fretboard >= 0.5, xp: 200, title: 'halfNeck' },
  { id: 'lv5', check: ({ level }) => level >= 5 },
]

describe('conquistas (preparado)', () => {
  it('acha as novas e guarda no perfil com o título e o prêmio', () => {
    const player = { achievements: {}, titles: [] }
    const found = newAchievements({ player, levels: { fretboard: 0.6 }, level: 2 }, LIST)
    expect(found.map((a) => a.id)).toEqual(['half'])
    const { player: next, xp } = grantAchievements(player, found, 123)
    expect(next.achievements).toEqual({ half: 123 })
    expect(next.titles).toEqual(['halfNeck'])
    expect(xp).toBe(200)
    // Não ganha de novo
    expect(newAchievements({ player: next, levels: { fretboard: 0.9 }, level: 2 }, LIST)).toEqual([])
  })
})
