import { SETTINGS, STORAGE_KEYS } from '../config.js'

// Configurações do site (página Configurações): ficam salvas neste aparelho.
// As que mudam o visual (cor de destaque, tamanho do texto, animações) são aplicadas no <html>.
export const SETTINGS_EVENT = 'deaf:settings'

export function readSettings() {
  try {
    return { ...SETTINGS.defaults, ...JSON.parse(localStorage.getItem(STORAGE_KEYS.settings)) }
  } catch {
    return { ...SETTINGS.defaults }
  }
}

export function saveSetting(key, value) {
  const next = { ...readSettings(), [key]: value }
  try {
    localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(next))
  } catch {
    // sem armazenamento: vale só até fechar a aba
  }
  applySettings(next)
  window.dispatchEvent(new CustomEvent(SETTINGS_EVENT, { detail: next }))
  return next
}

// Cor de destaque: troca o ciano do tema (--color-primary) pela cor escolhida.
// Tamanho do texto e animações: atributos no <html> que o CSS usa (global.css e motion.css)
export function applySettings(settings = readSettings()) {
  const root = document.documentElement
  const accent = SETTINGS.accents[settings.accent]
  if (accent && settings.accent !== SETTINGS.defaults.accent) root.style.setProperty('--color-primary', accent)
  else root.style.removeProperty('--color-primary')
  root.dataset.text = settings.textSize
  root.dataset.motion = settings.motion
}
