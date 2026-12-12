// Deixa uma resposta num formato só, para achar no dicionário mesmo com acento,
// maiúscula ou pontuação diferente: "The Beatles!" e "beatles" viram "beatles".
// O banco tem uma cópia igual a esta (challenge_norm, em supabase/03_desafio.sql), que é
// a que vale no jogo: esta aqui só serve para o gerar.mjs achar respostas repetidas.
export function normalize(text) {
  return String(text)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // tira os acentos
    .toLowerCase()
    .replace(/[#♯]/g, ' sustenido ') // "C#" = "C sustenido"
    .replace(/♭/g, ' bemol ')
    .replace(/['’`´]/g, '') // "don't" vira "dont"
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/ e (?=\S)/g, ' and ') // "Simon e Garfunkel" = "Simon and Garfunkel"
    .replace(/^(the|o|os|as) /, '') // artigo no começo não conta
    .replace(/^a (?=\S+ \S)/, '') // "A Day at the Races", mas "A menor" (a nota Lá) fica
}
