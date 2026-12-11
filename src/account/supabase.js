import { createClient } from '@supabase/supabase-js'

// Conexão com o Supabase (contas). A URL e a chave pública ficam no .env.local (fora do git).
// A chave pública pode ir para o site: quem protege os dados são as regras do banco.
// Sem as duas, o site funciona como antes, só sem contas (supabase = null).
// Usa só o começo do endereço (https://xxxx.supabase.co): a página "Data API" mostra a URL com /rest/v1/ no fim
const rawUrl = import.meta.env.VITE_SUPABASE_URL
const url = rawUrl ? new URL(rawUrl).origin : ''
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabase = url && key ? createClient(url, key, { auth: { flowType: 'pkce' } }) : null

// Para onde o link do e-mail (confirmar conta, trocar senha) e o login do Google voltam: a tela de conta
export function accountReturnUrl() {
  return `${window.location.origin}${window.location.pathname}#/account`
}
