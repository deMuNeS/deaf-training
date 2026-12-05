import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { DEFAULT_LANGUAGE, GAME_NAME, STORAGE_KEYS } from '../config.js'
import en from './en.json'
import ptBR from './pt-BR.json'

const MESSAGES = { en, 'pt-BR': ptBR }

// Procura "a.b.c" dentro do objeto de textos
function lookup(messages, key) {
  return key.split('.').reduce((obj, part) => (obj ? obj[part] : undefined), messages)
}

// Idioma inicial: o que a pessoa escolheu antes, senão o do navegador (pt* vira pt-BR), senão inglês
function detectLanguage() {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.language)
    if (saved && MESSAGES[saved]) return saved
  } catch {
    // localStorage pode estar bloqueado; segue com o navegador
  }
  const nav = (typeof navigator !== 'undefined' && navigator.language) || DEFAULT_LANGUAGE
  return nav.toLowerCase().startsWith('pt') ? 'pt-BR' : 'en'
}

const I18nContext = createContext(null)

export function I18nProvider({ children }) {
  const [language, setLanguageState] = useState(detectLanguage)

  const setLanguage = useCallback((code) => {
    if (!MESSAGES[code]) return
    setLanguageState(code)
    try {
      localStorage.setItem(STORAGE_KEYS.language, code)
    } catch {
      // sem problema: só não lembra da escolha
    }
  }, [])

  // t('hero.cta') ou t('brand.home') com {game} e outras variáveis. Se faltar no idioma, cai para o inglês.
  const t = useCallback(
    (key, vars) => {
      const text = lookup(MESSAGES[language], key) ?? lookup(MESSAGES.en, key) ?? key
      const all = { game: GAME_NAME, ...vars }
      return text.replace(/\{(\w+)\}/g, (_, name) => (name in all ? all[name] : `{${name}}`))
    },
    [language],
  )

  // Mantém <html lang>, título e descrição da página no idioma certo
  useEffect(() => {
    document.documentElement.lang = language
    document.title = t('meta.title')
    document.querySelector('meta[name="description"]')?.setAttribute('content', t('meta.description'))
  }, [language, t])

  const value = useMemo(() => ({ language, setLanguage, t }), [language, setLanguage, t])
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n() {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useI18n precisa estar dentro de <I18nProvider>')
  return ctx
}
