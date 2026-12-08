// Conquistas: preparado para o futuro, ainda sem lista e sem tela.
// Cada conquista é um objeto { id, check(contexto), xp, title }:
// - check recebe { player, levels, level } (perfil, domínio de cada habilidade de 0 a 1, nível do jogador)
//   e diz se a pessoa já conseguiu;
// - xp: XP de prêmio (opcional); title: título que ela libera para o perfil (opcional).
// Exemplo de como vai ficar:
//   { id: 'fretboard-half', check: ({ levels }) => levels.fretboard >= 0.5, xp: 200, title: 'fretboardHalf' }
// Os nomes e textos vão para src/i18n (achievements.<id>) quando a lista for feita.

export const ACHIEVEMENTS = []

// As conquistas que a pessoa acabou de conseguir (ainda não estavam no perfil)
export function newAchievements(context, list = ACHIEVEMENTS) {
  return list.filter((a) => !context.player.achievements[a.id] && a.check(context))
}

// Guarda as conquistas no perfil (puro): data de cada uma e títulos liberados.
// Devolve { player, xp } (xp = o prêmio, para somar com addXp)
export function grantAchievements(player, found, now) {
  if (!found.length) return { player, xp: 0 }
  const achievements = { ...player.achievements }
  const titles = new Set(player.titles)
  let xp = 0
  for (const a of found) {
    achievements[a.id] = now
    if (a.title) titles.add(a.title)
    xp += a.xp ?? 0
  }
  return { player: { ...player, achievements, titles: [...titles] }, xp }
}
