import { STORAGE_KEYS, XP } from '../config.js'

// XP e nível do jogador. O XP mede o esforço: nunca desce (errar só não ganha).
// O quanto a pessoa SABE fica no radar, medido pelos testes de nível (src/progress/proficiency.js).
// Para não dar para "farmar": uma resposta certa num item que a pessoa já domina vale pouco (2 XP);
// num item fraco ou novo vale bem mais (10 XP). Repetir o fácil rende pouco; treinar o difícil rende mais.
//
// Salvo no aparelho: { v, xp, days: { "2026-12-07": XP ganho no dia } }.
// O "v" (versão) e os dias deixam espaço para o que vem depois: sequência de dias, ranking, moedas, loja.

export const XP_EVENT = 'deaf:xp' // avisa a tela (cabeçalho) quando a pessoa ganha XP

const EMPTY = { v: 1, xp: 0, days: {} }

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

// XP de um teste de nível terminado: um tanto por terminar, mais pela nota, mais se bateu o próprio recorde
export function testXp(score, previousBest = 0) {
  return Math.round(XP.testBase + XP.testScore * score + XP.testRecord * Math.max(0, score - previousBest))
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

// ---------- Salvo no aparelho ----------

export function readPlayer() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.player))
    if (saved && Number.isFinite(saved.xp)) return { ...EMPTY, ...saved, days: { ...saved.days } }
  } catch {
    // dado corrompido ou localStorage bloqueado: começa do zero
  }
  return EMPTY
}

// Ganha XP e avisa a tela. source: de onde veio ('practice' ou 'test'), para a animação
export function gainXp(amount, source = 'practice') {
  const before = readPlayer()
  const after = addXp(before, amount, Date.now())
  if (after === before) return 0
  try {
    localStorage.setItem(STORAGE_KEYS.player, JSON.stringify(after))
  } catch {
    // sem problema: só não fica salvo
  }
  const levelUp = levelOf(after.xp).level > levelOf(before.xp).level
  window.dispatchEvent(new CustomEvent(XP_EVENT, { detail: { gained: after.xp - before.xp, xp: after.xp, levelUp, source } }))
  return after.xp - before.xp
}
