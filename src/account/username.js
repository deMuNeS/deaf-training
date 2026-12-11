import { ACCOUNTS } from '../config.js'

// Nome de usuário: tudo minúsculo, sem espaços nem @ (o @ só aparece na tela)
export function cleanUsername(text) {
  return text.trim().replace(/^@/, '').toLowerCase()
}

export function isValidUsername(name) {
  return new RegExp(ACCOUNTS.username.pattern).test(name)
}
