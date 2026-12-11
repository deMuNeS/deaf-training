import { COLORS, SETTINGS, STORAGE_KEYS } from '../config.js'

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

// Mudou em outra aba, ou o aparelho trocou entre claro e escuro (tema "Do aparelho"): aplica de novo
const lightQuery = typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: light)') : null
if (typeof window !== 'undefined') {
  const refresh = () => {
    applySettings()
    window.dispatchEvent(new CustomEvent(SETTINGS_EVENT, { detail: readSettings() }))
  }
  window.addEventListener('storage', (e) => {
    if (e.key !== STORAGE_KEYS.settings) return
    cache = null
    refresh()
  })
  lightQuery.addEventListener('change', () => getSetting('theme') === 'system' && refresh())
}

// Tema em uso agora: claro ou escuro ("Do aparelho" pergunta ao sistema)
export function resolvedTheme(settings = readSettings()) {
  if (settings.theme === 'system') return lightQuery?.matches ? 'light' : 'dark'
  return settings.theme === 'light' ? 'light' : 'dark'
}

// Cor de destaque como aparece no tema em uso (o claro usa versões mais escuras)
export const accentColor = (name, theme = resolvedTheme()) => SETTINGS[theme === 'light' ? 'accentsLight' : 'accents'][name]

// Começo da semana para as contas da ofensiva (0 = domingo, 1 = segunda)
export const weekStartsOn = () => (getSetting('weekStart') === 'monday' ? 1 : 0)

// Mão que toca: vale para todos os braços desenhados (notas, técnica, acordes).
// As caixinhas "Canhoto" das ferramentas mudam esta mesma opção.
export const isLeftHanded = () => getSetting('hand') === 'left'
export function setLeftHanded(left) {
  if (left !== isLeftHanded()) saveSetting('hand', left ? 'left' : 'right')
}

// Tema: data-theme no <html> troca as cores (theme.css) e a cor da barra do navegador.
// Cor de destaque: troca o ciano do tema (--color-primary) pela cor escolhida, na versão do tema.
// Tamanho do texto e animações: atributos no <html> que o CSS usa (global.css e motion.css)
export function applySettings(settings = readSettings()) {
  const root = document.documentElement
  const theme = resolvedTheme(settings)
  root.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? SETTINGS.lightBg : COLORS.bg)
  const accent = accentColor(settings.accent, theme)
  if (accent && settings.accent !== SETTINGS.defaults.accent) root.style.setProperty('--color-primary', accent)
  else root.style.removeProperty('--color-primary')
  root.dataset.text = settings.textSize
  root.dataset.motion = settings.motion
}
