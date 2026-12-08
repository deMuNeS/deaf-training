import { ACHIEVEMENTS, grantAchievements, newAchievements } from './achievements.js'
import { addPractice, addXp, announceXp, answerXp, levelOf, readPlayer, savePlayer } from './player.js'
import { readSkillLevels } from './skillLevels.js'
import { applyGoal, checkIn, goalById } from './streak.js'

// Avisa a tela a cada resposta (o treino montado conta as respostas de cada bloco, src/pages/Workout.jsx)
export const PRACTICE_EVENT = 'deaf:practice'

// O que acontece a cada resposta (ou rodada) do treino, em qualquer habilidade:
// conta nas estatísticas, dá XP se acertou (mais nos itens fracos) e confere as conquistas.
// mastery: domínio do item antes da resposta (0 a 1). xp: troca a base (ex.: uma volta inteira de escala).
// ms: tempo de treino que a resposta levou (para o "tempo praticado")
export function rewardPractice(skill, { correct, mastery = 0, xp, ms = 0, count = 1 } = {}) {
  const now = Date.now()
  const before = readPlayer()
  let player = addPractice(before, skill, { correct, ms, count })
  if (correct) player = addXp(player, answerXp(mastery, xp), now)
  finish(before, player, now, 'practice')
  window.dispatchEvent(new CustomEvent(PRACTICE_EVENT, { detail: { skill, correct: Boolean(correct), ms, count } }))
}

// Treino montado: XP de um bloco (ou do treino inteiro) e o tempo dos blocos por tempo que as
// ferramentas não contaram. Não conta como resposta (src/progress/workout.js, closeBlock)
export function rewardWorkout({ skill, xp = 0, ms = 0 }) {
  if (xp <= 0 && ms <= 0) return
  const now = Date.now()
  const before = readPlayer()
  let player = before
  if (skill && ms > 0) player = addPractice(player, skill, { correct: false, ms, count: 0 })
  if (xp > 0) player = addXp(player, xp, now)
  finish(before, player, now, 'workout')
}

// Primeira visita do dia (ao abrir o site ou voltar para a aba): XP de presença, que mantém a ofensiva
export function dailyCheckIn() {
  const now = Date.now()
  const before = readPlayer()
  const player = checkIn(before, now)
  if (player !== before) finish(before, player, now, 'checkin')
}

// Troca a meta do dia. Se a meta nova já foi batida hoje (e o bônus ainda não saiu), o bônus sai agora
export function chooseGoal(id) {
  const now = Date.now()
  const before = readPlayer()
  finish(before, { ...before, goal: goalById(id).id }, now, 'goal')
}

// Depois de ganhar XP: confere a meta do dia (bônus), as conquistas, salva e avisa a tela
function finish(before, player, now, source) {
  const { player: withGoal, bonus } = applyGoal(player, now)
  const saved = savePlayer(checkAchievements(withGoal, now))
  announceXp(before, saved, source, bonus ? { goalBonus: bonus } : {})
  return saved
}

// Conquistas novas (a lista ainda está vazia: src/progress/achievements.js)
function checkAchievements(player, now) {
  if (!ACHIEVEMENTS.length) return player
  const found = newAchievements({ player, levels: readSkillLevels(), level: levelOf(player.xp).level })
  const { player: next, xp } = grantAchievements(player, found, now)
  return addXp(next, xp, now)
}
