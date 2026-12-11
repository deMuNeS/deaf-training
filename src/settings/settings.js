import { SETTINGS, STORAGE_KEYS } from '../config.js'

// Configurações do site (página Configurações): ficam salvas neste aparelho.
// As que mudam o visual (cor de destaque, tamanho do texto, animações) são aplicadas no <html>.
// As outras são lidas na hora por quem usa (getSetting): sons, semana, mão, nome das notas, instrumento.
export const SETTINGS_EVENT = 'deaf:settings'

let cache = null // lido uma vez; saveSetting e outras abas atualizam

export function readSettings() {
  if (cache) return cache
  try {
    cache = { ...SETTINGS.defaults, ...JSON.parse(localStorage.getItem(STORAGE_KEYS.settings)) }
  } catch {
    cache = { ...SETTINGS.defaults }
  }
  return cache
}

export const getSetting = (key) => readSettings()[key]

export function saveSetting(key, value) {
  const next = { ...readSettings(), [key]: value }
  cache = next
  try {
    localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(next))
  } catch {
    // sem armazenamento: vale só até fechar a aba
  }
  applySettings(next)
  window.dispatchEvent(new CustomEvent(SETTINGS_EVENT, { detail: next }))
  return next
}

// Mudou em outra aba: relê e aplica aqui também
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== STORAGE_KEYS.settings) return
    cache = null
    applySettings()
    window.dispatchEvent(new CustomEvent(SETTINGS_EVENT, { detail: readSettings() }))
  })
}

// Começo da semana para as contas da ofensiva (0 = domingo, 1 = segunda)
export const weekStartsOn = () => (getSetting('weekStart') === 'monday' ? 1 : 0)

// Mão que toca: vale para todos os braços desenhados (notas, técnica, acordes).
// As caixinhas "Canhoto" das ferramentas mudam esta mesma opção.
export const isLeftHanded = () => getSetting('hand') === 'left'
export function setLeftHanded(left) {
  if (left !== isLeftHanded()) saveSetting('hand', left ? 'left' : 'right')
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
