// Deixa uma resposta num formato só, para achar no dicionário mesmo com acento,
// maiúscula ou pontuação diferente: "The Beatles!" e "beatles" viram "beatles".
// A função do servidor (supabase/functions/desafio-resposta/index.ts) tem uma cópia
// igual a esta: se mudar aqui, mude lá também e gere o SQL de novo.
export function normalize(text) {
  return String(text)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // tira os acentos
    .toLowerCase()
    .replace(/['’`´]/g, '') // "don't" vira "dont"
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/(^| )e( |$)/g, '$1and$2') // "Simon e Garfunkel" = "Simon and Garfunkel"
    .replace(/^(the|o|a|os|as) /, '') // artigo no começo não conta
}
