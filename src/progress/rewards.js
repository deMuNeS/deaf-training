import { ACHIEVEMENTS, grantAchievements, newAchievements } from './achievements.js'
import { addPractice, addXp, announceXp, answerXp, levelOf, readPlayer, savePlayer } from './player.js'
import { readSkillLevels } from './skillLevels.js'

// O que acontece a cada resposta (ou rodada) do treino, em qualquer habilidade:
// conta nas estatísticas, dá XP se acertou (mais nos itens fracos) e confere as conquistas.
// mastery: domínio do item antes da resposta (0 a 1). xp: troca a base (ex.: uma volta inteira de escala).
// ms: tempo de treino que a resposta levou (para o "tempo praticado")
export function rewardPractice(skill, { correct, mastery = 0, xp, ms = 0, count = 1 } = {}) {
  const now = Date.now()
  const before = readPlayer()
  let player = addPractice(before, skill, { correct, ms, count })
  if (correct) player = addXp(player, answerXp(mastery, xp), now)
  player = savePlayer(checkAchievements(player, now))
  announceXp(before, player)
}

// Conquistas novas (a lista ainda está vazia: src/progress/achievements.js)
function checkAchievements(player, now) {
  if (!ACHIEVEMENTS.length) return player
  const found = newAchievements({ player, levels: readSkillLevels(), level: levelOf(player.xp).level })
  const { player: next, xp } = grantAchievements(player, found, now)
  return addXp(next, xp, now)
}
