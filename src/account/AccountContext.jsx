import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { useI18n } from '../i18n/I18nContext.jsx'
import { supabase } from './supabase.js'

const AccountContext = createContext(null)

// Guarda quem está logado e avisa o site inteiro quando muda (entrou, saiu, trocou de aba).
// session: undefined = ainda carregando; null = sem conta; objeto = logado.
export function AccountProvider({ children }) {
  const [session, setSession] = useState(supabase ? undefined : null)
  const [recovering, setRecovering] = useState(false) // voltou do link "trocar senha" do e-mail
  // Perfil (nome de usuário) de quem está logado. status: idle | loading | ready | missing (tabela não criada) | error
  const [profile, setProfile] = useState({ status: 'idle', username: null })
  const userId = session?.user?.id ?? null
  const { language } = useI18n()
  const savedLanguage = session?.user?.user_metadata?.lang

  // Guarda o idioma do site na conta: os e-mails (confirmar conta, trocar senha) saem nesse idioma
  useEffect(() => {
    if (!supabase || !userId || savedLanguage === language) return
    supabase.auth.updateUser({ data: { lang: language } })
  }, [userId, savedLanguage, language])

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next)
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  // Busca o nome de usuário sempre que entra alguém (ou troca de conta)
  useEffect(() => {
    if (!supabase || !userId) {
      setProfile({ status: 'idle', username: null })
      return
    }
    let alive = true
    setProfile({ status: 'loading', username: null })
    supabase
      .from('profiles')
      .select('username')
      .eq('id', userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!alive) return
        if (error) setProfile({ status: error.code === 'PGRST205' || error.code === '42P01' ? 'missing' : 'error', username: null })
        else setProfile({ status: 'ready', username: data?.username ?? null })
      })
    return () => {
      alive = false
    }
  }, [userId])

  const value = useMemo(
    () => ({
      available: Boolean(supabase),
      loading: session === undefined,
      user: session?.user ?? null,
      recovering,
      endRecovery: () => setRecovering(false),
      username: profile.username,
      profileStatus: profile.status,
      setUsername: (username) => setProfile({ status: 'ready', username }),
    }),
    [session, recovering, profile],
  )
  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>
}

export function useAccount() {
  return useContext(AccountContext)
}
