import { answerXp, gainXp } from './player.js'
import { countPractice } from './proficiency.js'

export const PRACTICE_EVENT = 'deaf:practice' // avisa a tela (cartão do teste) que o treino contou

// O que acontece a cada resposta do treino, em qualquer habilidade:
// conta para liberar o próximo teste de nível e, se acertou, ganha XP (mais nos itens fracos).
// mastery: domínio do item antes da resposta (0 a 1). xp: troca a base (ex.: uma volta inteira de escala)
export function rewardPractice(skill, { correct, mastery = 0, xp } = {}) {
  countPractice(skill)
  window.dispatchEvent(new CustomEvent(PRACTICE_EVENT, { detail: { skill } }))
  if (correct) gainXp(answerXp(mastery, xp))
}
