import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { supabase } from './supabase.js'

const AccountContext = createContext(null)

// Guarda quem está logado e avisa o site inteiro quando muda (entrou, saiu, trocou de aba).
// session: undefined = ainda carregando; null = sem conta; objeto = logado.
export function AccountProvider({ children }) {
  const [session, setSession] = useState(supabase ? undefined : null)
  const [recovering, setRecovering] = useState(false) // voltou do link "trocar senha" do e-mail

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next)
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const value = useMemo(
    () => ({
      available: Boolean(supabase),
      loading: session === undefined,
      user: session?.user ?? null,
      recovering,
      endRecovery: () => setRecovering(false),
    }),
    [session, recovering],
  )
  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>
}

export function useAccount() {
  return useContext(AccountContext)
}
