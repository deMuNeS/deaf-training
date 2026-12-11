# BRIEF — Site de treino do DEAF

Briefing do segundo projeto: o **núcleo de treino gratuito** do jogo DEAF, como um site à parte do teaser. Leia só a seção necessária para a tarefa atual.

Índice: 1. Visão · 2. O que entra e o que fica de fora · 3. Funcionalidades · 4. Técnica · 5. Identidade visual · 6. Regras · 7. Etapas · 8. Decisões em aberto · 9. Lições do teaser

---

## 1. Visão

DEAF é um jogo de treino de violão e guitarra com história de RPG, num mundo cyberpunk (inspirado em São Paulo) onde a música está deixando de existir. O **teaser** (outro projeto, em `C:\dev\teaser`) apresenta o mundo e coleta e-mails.

Este projeto é a **ferramenta de treino de verdade**: um site que funciona sozinho, útil mesmo sem a história. Quem aprende violão ou guitarra usa o site para afinar, tocar no tempo, decorar as notas no braço e treinar escalas. A história, os chefes e o PvP vêm depois, em cima desta base.

- Público: global (inglês e português do Brasil). Quem treina costuma estar com o instrumento no colo e **o celular no suporte**: o site precisa funcionar muito bem no celular.
- Objetivo: ser genuinamente útil e de graça, e servir de peça de portfólio e de porta de entrada para o jogo.
- Tom: ferramenta limpa e confiável, com a identidade do DEAF (melancólica, noturna), sem atrapalhar o uso.

## 2. O que entra e o que fica de fora

**Entra (versão 1):** metrônomo, afinador, notas no braço, escalas, treino de ritmo simples, progresso salvo no próprio aparelho.

**Fica de fora por enquanto** (mas deixe o código preparado para receber depois, sem implementar):
- História em capítulos, chefes com música original, PvP.
- Integração com sites de cifra e player do YouTube.
- Contas, login, banco de dados, servidor próprio, pagamento.
- Ranking e compartilhamento social.

## 3. Funcionalidades

**Metrônomo.** BPM de 30 a 300, compasso (2/4, 3/4, 4/4, 6/8), acento no primeiro tempo, tap tempo, volume, indicador visual do tempo. Precisa ser **preciso**: usar o relógio do Web Audio (`AudioContext.currentTime`) com agendamento adiantado, nunca `setInterval` puro.

**Afinador.** Usa o microfone. Mostra a nota mais próxima, a diferença em cents e uma agulha ou barra que indica grave, afinado ou agudo. Afinações: padrão de violão/guitarra (E A D G B E), Drop D, meio tom abaixo, e uma opção livre. Modo "por corda" (escolhe a corda e toca) e modo automático. O áudio **nunca sai do aparelho**: nada é gravado nem enviado.

**Notas no braço.** Braço de violão desenhado em SVG (6 cordas, 12 a 24 trastes, opção canhoto). Dois exercícios: (a) aparece uma casa marcada e você escolhe qual é a nota; (b) aparece o nome de uma nota e uma corda, você toca no violão e o microfone confere se acertou. Um seletor escolhe o modo ("Na tela" ou "No violão"). Visual decidido pelo autor: "braço noturno realista" (madeira escura, trastes de metal, marcações que brilham). Opções: só algumas cordas, só até certo traste, com ou sem sustenidos e bemóis, notação C D E ou Dó Ré Mi. Mostra acertos, erros e tempo médio de resposta.

**Escalas.** (Agora é a seção Escalas da Teoria musical; o endereço antigo /scales leva para lá.) Escolhe o tom e a escala (maior, menor natural, pentatônica maior e menor, blues, e os modos mais comuns). Mostra as notas no braço, com a tônica destacada e opção de ver graus (1 b3 5…). Modo treino: tocar a escala acompanhada do metrônomo. Feito assim: menor harmônica também; grafia certa em qualquer tom (Fá maior tem Bb); desenhos para decorar (5 desenhos de 2 notas por corda nas pentatônicas e no blues, 7 de 3 notas por corda nas escalas de 7 notas) com as outras notas apagadas em volta; nota característica de cada modo destacada; fórmula em tons e semitons, para que serve cada escala e a relativa; "ouvir" com as gravações reais do violão; "tocar junto" com contagem de 4 cliques, 1, 2 ou 4 notas por clique e ordens sobe e desce, terças e grupos de 3; dicas de estudo (começar a 80 BPM, subir de 10 em 10); microfone opcional no "tocar junto", que confere cada nota (o guia fica mudo) e conta para o nível de Técnica do radar (cada desenho de cada escala é um item).

**Treino de ouvido.** Feito assim: uma página com 5 exercícios, todos com o som real do violão. (1) **Que nota é?**: o violão toca uma nota e a pessoa diz qual é, com referência (um Dó antes; ouvido relativo) ou sem (ouvido absoluto), com progresso separado. (2) **Ache no violão**: o site toca uma nota e a pessoa toca a mesma no violão; o microfone confere (qualquer oitava ou mesma altura) e só ouve depois que a nota do site termina. (3) **Intervalos**: 2ª menor a oitava, subindo, descendo, juntas ou misturado. (4) **Acordes**: maior, menor, diminuto, aumentado, sus4, sus2, 7, 7M e m7, em batida ou arpejo. (5) **Repita a melodia**: frase de 2 a 8 notas repetida no violão (microfone) ou na tela; em "Tom e mais opções": tom (ou aleatório a cada frase), escala, notas vizinhas ou com saltos, começo na tônica ou em qualquer nota (aí a tônica toca antes) e velocidade. Nos exercícios 1 a 4 os itens entram aos poucos (90% de acerto nas últimas 20, critério de estudos com adultos, Van Hedger 2019 e Wong 2025) ou a pessoa escolhe à mão quais treinar (aí não libera itens). Ao errar: comparar o que respondeu com o certo. Itens mais fracos saem mais. Atalhos de teclado e dicas em cada exercício. O nível de ouvido do radar é a média dos 5 exercícios (cada item de cada um é um item do modelo de domínio).

**Acordes.** Feito assim (as progressões completas mudaram para a Teoria musical; o endereço antigo /progressions leva para lá). No Avançado são duas partes, Dicionário e Treino; no Iniciante continua o Tocar junto com as sequências prontas. Partes: (1) **Dicionário**: 19 tipos (maior, menor, power chord, 7, 7M, m7, m7(♭5), °7, sus2, sus4, 7sus4, °, +, 6, m6, add9, 9, m9, 7M(9)) em qualquer tônica, com grafia certa; cada desenho no braço (acordes abertos e os móveis de Mi, Lá e Ré, com dedos, pestana e cordas abafadas com X), ou "braço todo" com todas as notas do acorde; mostrar notas, graus ou dedos; fórmula e para que serve cada tipo; batida e arpejo com as cordas vibrando; canhoto. (2) **Progressões** (agora na Teoria musical): tom maior ou menor, campo harmônico em tríades ou com sétima (algarismos romanos), 12 progressões prontas (pop, anos 50, três acordes, ii–V–I, Cânone de Pachelbel em domínio público, blues de 12 compassos, cadência andaluza…) ou montar a sua clicando no campo harmônico; tocar junto com batidas de violão (uma por acorde, uma por tempo, batida pop, colcheias), 1 a 8 tempos por acorde, clique, contagem de 4 e o próximo acorde apagado no braço; desenhos abertos, perto um do outro ou com pestana. (3) **Treino**: "Que acorde é esse?" (o braço mostra um desenho e a pessoa escolhe entre 4 nomes; escolhe os tipos e se são abertos, móveis ou todos) e "Trocas de 1 minuto" (dois acordes, 30 ou 60 s, um toque a cada troca, recorde por par). Nível de acordes no radar: metade reconhecer 14 acordes abertos básicos, metade as trocas de 6 pares do começo (meta: 30 por minuto), pelo modelo de domínio. Conferir o acorde pelo microfone ficou para depois. **Níveis:** a página abre no modo **Iniciante** (escolha salva no aparelho), que mostra só o essencial e em palavras simples: em Aprender, os 8 primeiros acordes (C, D, E, G, A, Am, Em, Dm) como botões, o desenho aberto com o número de cada dedo e uma legenda (número = dedo, bolinha sem número = corda solta, X = não tocar); em Tocar junto, 5 sequências prontas num tom fácil só com acordes abertos (pop em Sol, três acordes em Ré, anos 50 e pop melancólica em Sol, blues em Lá), com velocidade e batida (uma por acorde ou uma por tempo); em Treinar, o quiz só com maiores e menores abertos e as trocas escolhidas por botões. O modo **Avançado** mostra tudo (19 tipos, graus, campo harmônico, progressões em qualquer tom, montar a sua, ritmos e opções).: padrões de batida (semínimas, colcheias, síncopes) para tocar junto com o metrônomo. Versão 1: visual e de ouvir; avaliação automática pelo microfone só se for simples e confiável (decidir na etapa).

**Teoria musical.** Feito assim: uma página com 5 seções. (1) **Treino**: perguntas de múltipla escolha com 7 assuntos misturados (misturar e espaçar ajuda a lembrar depois): intervalos (nome de C até E, ou qual nota fica uma 3ª acima), intervalos no braço (o desenho da tônica até a casa marcada), tons e armaduras (quantos acidentes, qual tom tem 3 bemóis, relativa menor, próximo no círculo), campo harmônico (qual acorde é o vi de Sol, que grau é Em em Ré), acordes (notas de um acorde e nome a partir das notas), escalas (notas e nome) e progressões (I V vi IV em qualquer tom, capotraste). Toda resposta vem com uma explicação curta; botão de ouvir nos intervalos; teclas 1 a 4 e Enter. (2) **Intervalos**: tabela dos 12, a partir de qualquer nota, com semitons, nota de chegada, som e o desenho no braço com a tônica na 6ª e na 5ª corda. (3) **Escalas**: a página de escalas inteira. (4) **Progressões**: a parte de progressões que era de Acordes. (5) **Círculo das quintas**: maiores por fora, relativas menores por dentro e armaduras; escolher um tom mostra armadura, relativa, tons vizinhos e campo harmônico, com um botão que leva o campo harmônico para Progressões. Base: musictheory.net, teoria.com, sistema de números de Nashville e estudos sobre prática de recuperação e prática misturada.

**Técnica.** Feito assim (entrou no radar no lugar de Escalas): duas partes. (1) **Exercícios**, com o braço mostrando o número do dedo em cada casa, um dedo por casa a partir da casa escolhida (1 a 12): **cromático** com 6 ordens de dedos (1234, 1324, 1243, 1342, 1423, 1432; descendo, ao contrário), **aranha cruzada** (1 e 3 numa corda, 2 e 4 na de cima), **pulando cordas** (6ª, 4ª, 5ª, 3ª…), **ligados** (6 pares de dedos, martelo e puxada, palheta só na primeira nota de cada corda) e **palhetada alternada** (cada nota para baixo e para cima). Ouvir ou tocar junto com o clique, contagem de 4, 1, 2 ou 4 notas por clique, guia com o som do violão, canhoto. Com o microfone (opcional): confere cada nota, guarda o **recorde limpo** de cada exercício (volta com 90% das notas certas) e a **escada de velocidade** sobe 4 BPM depois de 3 voltas limpas seguidas e desce 4 depois de 2 voltas com erros. (2) **Rotina do dia**: 6 exercícios de 2 minutos seguidos, a 80% do recorde limpo; a ordem dos dedos e o par dos ligados mudam a cada dia. Dicas de estudo: limpo antes de rápido, subir 2 a 5 BPM por vez, mão solta, palhetada sempre alternada, trechos curtos acima do limite, pouco todo dia e parar se doer. O motor de tocar junto (clique, som e microfone) é o mesmo das escalas (src/hooks/usePlayAlong.js). Base: Guitar World, Premier Guitar, MusicRadar, Guitar Player e estudos sobre prática variada e devagar.

**Meu treino (feito).** Página /workout ("Treino" no fim do menu principal, separado das habilidades por um fio; no celular e no tablet, sexta aba da barra de baixo; e a seção "Monte seu treino" na página inicial, logo depois do radar, com 3 treinos como setlists: os salvos primeiro, depois rotinas prontas). A pessoa junta até 12 **blocos** de 16 atividades das 5 habilidades, cada um com uma meta: **perguntas** (notas no braço, os 5 exercícios de ouvido, "que acorde é esse?", perguntas de teoria), **rodadas** (trocas de acordes) ou **minutos** (os 5 exercícios de técnica, escalas tocando junto e progressões tocando junto). Muda a meta com − e +, muda a ordem, tira, dá nome e salva em "Meus treinos" (no aparelho). **Rotinas prontas** (aquecimento primeiro e a música no fim): Aquecimento, Dia corrido, Equilibrado, Completo, Ouvido e teoria e Velocidade. **Sugestões**: as 2 habilidades mais fracas do radar que faltam no treino e aquecer com o cromático se o treino não começa pela técnica. Ao começar, tudo roda na mesma página: uma barra em cima mostra o bloco, o progresso e o próximo (pausar nos blocos por tempo, pular bloco, encerrar) e embaixo aparece a ferramenta do bloco, na parte e no exercício certos, sem o título e a troca de parte. Cada resposta das ferramentas avisa a página (evento `deaf:practice`) e conta para o bloco; o relógio dos blocos por tempo para com a aba escondida. Ao bater a meta, o próximo começa sozinho em 4 s. **XP:** as respostas dão o XP de sempre; cada bloco feito até a meta dá +10, cada minuto de bloco por tempo dá +10 (também sem microfone) e o treino inteiro sem pular bloco dá +50. O tempo dos blocos por tempo entra no "tempo praticado". No fim, um resumo (blocos, tempo, respostas e acertos, XP ganho). Lógica em src/progress/workout.js, com testes.

**Progresso.** Guardado em `localStorage`: tempo treinado, sequência de dias, melhores resultados nos exercícios. Sem conta. Botão para apagar tudo.

**Medição discreta, XP e estatísticas (feito).** Não há aba nem botão de teste: o domínio é medido **dentro do treino, sem aviso**. Metade das perguntas (quando dá) é uma medição de um item que não apareceu na última hora e não foi medido nas últimas 12 h (o que nunca foi medido vem primeiro), então mede memória de longo prazo, não o que acabou de ver. Valor da medição: certa em até 3 s vale 1, mais devagar cai até 0,2 (10 s); errar tira 1/(opções − 1), então chutar vale zero na média (no violão, com microfone, errar vale 0); mostrar a resposta vale 0. A medição nova substitui a anterior; o domínio de uma habilidade é a soma das notas de todos os itens ÷ total de itens (o radar mostra isso). Itens: **braço**, as 78 casas (0 a 12, 6 cordas); **ouvido**, 12 notas com o Dó antes, 12 intervalos e 9 tipos de acorde (sem o Dó antes não entra); **acordes**, 14 abertos e 8 desenhos com pestana; **teoria**, 63 itens (12 intervalos, 12 desenhos de intervalo no braço, 12 tons maiores, 7 graus do campo harmônico, 9 tipos de acorde e 11 escalas; certa em até 5 s vale 1, cai até 0,2 em 15 s, porque ler a pergunta leva mais tempo). **Técnica**, metade os 15 exercícios (6 ordens do cromático, aranha, pulando cordas, 6 pares de ligados e palhetada; uma volta limpa com semicolcheias a 90 BPM vale 1, colcheias a 40 BPM valem 0,2) e metade os 71 desenhos das 11 escalas tocados junto (250 ms por nota vale 1, 1 s vale 0,2); as duas partes pesam igual porque as escalas têm muito mais itens. Só conta o que o microfone conferiu. As escalas medidas antes da mudança passaram para Técnica. Quando um item que valia 0,5 ou mais cai para 0 ou menos, fica anotado como "esqueceu"; o contrário, "aprendeu". 100% = tudo certo e rápido.

O **XP** mede o esforço e nunca desce: resposta certa vale de 10 (item fraco) a 2 XP (item dominado), uma volta de escala até 20, uma rodada de trocas 15. Nível: cada um pede 100 × nível^1,3 XP. O **perfil** (src/progress/player.js, versão 2) guarda id, data de criação, nome, título, XP, XP de cada dia, respostas, acertos e tempo de cada habilidade, conquistas e títulos liberados: tudo pronto para virar conta (perfil, títulos, ranking, moedas, loja e personagem precisam de servidor: decidir depois). **Conquistas**: só a base (src/progress/achievements.js, lista vazia). O **painel de estatísticas** (#/stats, pelo nível do cabeçalho ou pelo cartão do início) mostra nível, tempo praticado, respostas, acertos, dias com treino, a ofensiva, domínio de cada habilidade, domínio de cada nota no braço e o que a pessoa esqueceu ou aprendeu por último.

**Ofensiva e meta do dia (feito).** Abrir o site num dia já conta para a ofensiva (dias seguidos) e dá +5 XP, uma vez por dia (também ao voltar para a aba). A pessoa escolhe a **meta do dia** no painel: Leve (30 XP, bônus +5), Regular (100 XP, +20, a padrão), Puxada (200 XP, +50) ou Intensa (400 XP, +120). Ao bater a meta, ganha o bônus uma vez por dia e o nível do cabeçalho avisa "Meta do dia!". O cartão do início mostra os dias de ofensiva e o XP de hoje contra a meta; o painel mostra a ofensiva, o recorde, o XP de hoje, da semana (desde domingo) e do mês, as 4 metas e o calendário do mês (treinou em âmbar apagado, bateu a meta em âmbar cheio, hoje com anel ciano). Lógica em src/progress/streak.js, com testes.

**Comece por aqui e textos enxutos (feito).** O botão do hero virou "Comece por aqui" e abre uma apresentação em balões (src/components/Tour.jsx, passos em PAGE_TOURS no config): suas habilidades (radar), nível e ofensiva, monte seu treino, e afinador e metrônomo no cabeçalho. Cada balão rola até a parte, contorna ela em âmbar e escurece o resto, sem travar a página; Próximo, Pular, Esc fecha e o foco volta para o botão. No celular o balão fica preso embaixo da tela. Subtítulo do hero: tudo para treinar violão e guitarra, num lugar só e de graça. Textos do início e do painel mais curtos; o cartão de nível mostra só quanto falta para o próximo nível e a meta do dia em texto (a barra da meta fica no painel).

**Balões em todas as páginas (feito).** Cada página (braço, técnica, ouvido, acordes, teoria, meu treino, painel, metrônomo e afinador) tem a sua apresentação em balões, com 3 ou 4 passos de poucas palavras (título curto e uma frase). Ela abre sozinha na primeira visita da página (guardado em deaf-treino.tours) e o botão ? do cabeçalho mostra de novo a da página aberta. A da inicial continua no Comece por aqui e ganhou as abas (primeiro passo, só no computador) e o botão ?. Passos em PAGE_TOURS no config; os que apontam para algo que não está na tela são pulados (ex.: outra parte da página aberta).

**Tocar junto mais justo (feito).** Conferir com o microfone ficou mais rápido para BPM alto: nas escalas e na técnica o microfone usa uma janela menor (2048 amostras) e a nota vale quando o som certo soma 30 ms dentro da janela dela (antes ela precisava ficar firme 0,1 s, mais que uma nota rápida dura). A contagem antes de tocar junto (escalas, técnica e progressões) dura sempre de 3 a 5 segundos, com mais cliques nos andamentos rápidos, e a tela mostra os segundos que faltam (src/music/countIn.js, COUNT_IN no config). No celular, ao começar, a tela vai até as casas do exercício (e não só até o começo do braço) e segue a nota acesa se ela chegar perto da borda (src/scroll/followBoard.js).

**Mapa das notas no braço (feito).** A página do braço tem duas partes: **Mapa** (a primeira na primeira visita) e **Treinar** (o "que nota é essa?" de antes; o treino montado abre direto nela). O mapa mostra as notas no braço com o nome; a pessoa escolhe quais notas (12 botões, Todas, Só naturais, Limpar), quais cordas, casas 0 a 5 ou 0 a 12, nomes com bemol e canhoto (o mesmo do treino). **Dicas para decorar**, cada uma com o desenho no braço (partida em âmbar, destino em ciano): duas cordas e duas casas (oitava; três casas saindo da 4ª e da 3ª corda, por causa da corda Si), casa 5 = próxima corda solta (casa 4 na corda Sol), casa 12 = corda solta, 6ª e 1ª corda iguais, Mi–Fá e Si–Dó coladas, e as notas das casas com bolinha na 6ª e 5ª cordas. Lógica em src/music/fretboardTips.js, com testes.

## 4. Técnica

Recomendação, para manter a lista de dependências curta (o autor é iniciante):

- **Vite + React (JavaScript, não TypeScript)** e CSS próprio, igual ao teaser.
- **Roteamento simples** (`react-router`) com uma página por ferramenta, ou abas, se for mais simples.
- **Áudio:** Web Audio API direto para o metrônomo e para o som de referência. Decisão do autor: o som de referência do afinador usa gravações reais do instrumento (banco FluidR3 GM, CC BY 3.0, em `public/samples/` com créditos), nunca som sintetizado, que soava como teclado. Para a detecção de nota do afinador, usar um algoritmo de pitch conhecido (autocorrelação ou YIN); considerar a biblioteca `pitchy` (pequena) em vez de escrever do zero. Dizer qual biblioteca e por quê antes de instalar. Tone.js só se realmente ajudar.
- **Braço:** SVG gerado em código a partir de dados (afinação, número de trastes), nunca desenhado à mão. Um componente reutilizado pelas notas, escalas e afinador.
- **Teoria musical:** um módulo puro (`src/music/`) com notas, intervalos, escalas e afinações, **sem React dentro**, para ser fácil de testar e de reaproveitar no jogo depois.
- **Testes:** testes unitários só para o módulo de teoria musical e para a conversão frequência → nota/cents (Vitest). O resto se confere rodando.
- **Estado e progresso:** estado local do React e `localStorage`. Nada de backend.
- **Idiomas:** `en` e `pt-BR` em `src/i18n/`, igual ao teaser. Detectar `navigator.language`, guardar a escolha.
- **PWA (etapa final):** instalável e funcionando offline (metrônomo e braço não precisam de internet). Decidir na etapa de polimento.
- **Deploy:** hospedagem ainda não decidida (o autor desistiu do Netlify). Manter o projeto como site estático.

**Estrutura de pastas sugerida**

```
src/
  music/        teoria musical pura (notas, escalas, afinações) + testes
  audio/        metrônomo e afinador (Web Audio, microfone)
  components/   braço (SVG), botões, controles
  tools/        uma pasta por ferramenta (Metronome, Tuner, Fretboard, Scales, Rhythm)
  progress/     progresso salvo
  i18n/         en.json, pt-BR.json
  styles/
  config.js     nome do jogo, constantes, cores
```

## 5. Identidade visual

Segue o universo do DEAF, mas **funcional primeiro**. Use as constantes de cor abaixo em variáveis CSS. As decisões de estilo (pixel art ou interface limpa, nível de efeitos) estão em aberto, na seção 8.

| Nome             | Hex       | Uso                                   |
| ---------------- | --------- | ------------------------------------- |
| Preto azulado    | `#0B0E14` | Fundo                                 |
| Concreto molhado | `#2A2F38` | Superfícies, cartões                  |
| Ciano apagado    | `#4FB3BF` | Interface, ações, "afinado"           |
| Âmbar/ferrugem   | `#C2652E` | Música, erro suave, destaque          |
| Âmbar claro      | `#F0A35E` | Luzes quentes, foco do teclado        |
| Texto            | `#D9E4EC` | Texto principal                       |

Fontes provisórias: uma serifada para títulos e uma sem serifa para o texto, em variáveis CSS (`--font-title`, `--font-text`), para trocar fácil. Só Google Fonts.

Todas as telas precisam ser **legíveis em sala escura** e **com a mão ocupada**: alvos de toque grandes, textos grandes, pouca coisa por tela.

## 6. Regras

- Texto em inglês, com tradução pt-BR, sempre pelos arquivos de `src/i18n/`. Nunca texto dentro de imagens.
- Nome do jogo e termos fixos vêm de `src/config.js`, nunca escritos no meio do código.
- Nada de nomes, lugares, logos ou visuais de Cyberpunk 2077, Edgerunners, Arcane ou outro jogo existente.
- **Nada de músicas protegidas por direitos autorais.** Exercícios usam só escalas, padrões e músicas gravadas pelo autor ou livres de direitos.
- Som sempre desligado até o usuário clicar. O microfone só é pedido quando a pessoa abre o afinador, com uma frase explicando o porquê.
- Respeite `prefers-reduced-motion`. Navegável por teclado, com contraste suficiente, `aria-label` nos controles.
- Privacidade (LGPD): sem cadastro e sem envio de dados. Se um dia houver analytics, ele entra com aviso e sem dados pessoais.
- Fontes e bibliotecas só com licença livre.

## 7. Etapas

Uma por vez, na ordem. Cada etapa termina com o site rodando e um commit.

- **T1 — Base.** Projeto Vite + React, estrutura de pastas, `config.js`, git, tema (cores e fontes), i18n com troca de idioma, navegação entre ferramentas (vazias). Pronto quando: a navegação funciona no celular e no computador.
- **T2 — Teoria musical.** Módulo `src/music/` com notas, intervalos, escalas, afinações e conversão frequência ↔ nota, com testes. Pronto quando: os testes passam.
- **T3 — Metrônomo.** Pronto quando: o tempo não escorrega mesmo com a aba em segundo plano por alguns segundos e com a tela em uso.
- **T4 — Braço em SVG.** Componente reutilizável (afinação, trastes, canhoto, marcar casas). Pronto quando: renderiza bem no celular em pé e deitado.
- **T5 — Notas no braço.** Os dois exercícios e as estatísticas. Pronto quando: dá para treinar uma sessão inteira e ver o resultado.
- **T6 — Afinador.** Microfone, detecção, agulha, afinações. Testar com guitarra ou violão de verdade (o autor toca) e com tons sintéticos. Pronto quando: a nota é estável e o erro em cents é plausível.
- **T7 — Escalas.** Pronto quando: todas as escalas listadas aparecem corretas em qualquer tom.
- **T8 — Ritmo e progresso.** Exercícios de ritmo e o progresso salvo. Pronto quando: fechar e abrir o site mantém o progresso.
- **T9 — Polimento e deploy.** Celular, desempenho, acessibilidade, PWA se fizer sentido, hospedagem escolhida pelo autor. Pronto quando: o site está no ar e funciona offline nas ferramentas que não precisam de internet.
- **T10 — Chatbot professor (por último, ideia do autor).** Um assistente que ensina os usuários (tira dúvidas de teoria, explica exercícios). Ainda não decidido: qual serviço de IA, custo, privacidade (o site hoje é estático, sem backend) e o que ele pode ver do progresso. Só começar depois do T9, perguntando essas decisões ao autor.
- **T11 — Online (próximas, escolhidas pelo autor).** Contas e nomes de usuário já existem (Supabase). Uma de cada vez, nesta ordem salvo pedido diferente:
  1. **Desafio do dia:** um jogo diário de música no estilo do "krillion" que o autor citou (perguntar a ele como é antes de começar). Mesmo desafio para todos, uma tentativa por dia, ranking do dia e resultado para compartilhar.
  2. **Rankings:** XP da semana, com ligas que sobem e descem.
  3. **Treinos compartilhados:** publicar um treino montado; outros copiam e curtem.
  4. **Recordes de técnica:** ranking do BPM mais alto tocado limpo em cada exercício.
  5. **Duelos ao vivo 1 contra 1:** mesma pergunta para os dois ao mesmo tempo (Supabase Realtime).
  - **Anti-trapaça (vale para todos):** pontos conferidos no banco, não no navegador (funções no Supabase que recebem as respostas e calculam a nota); limite de XP por hora e por dia; o servidor sorteia as perguntas do desafio e dos duelos e guarda a hora de cada resposta; detecção de padrão suspeito (respostas rápidas demais para uma pessoa, acerto perfeito com tempo sempre igual, XP fora da curva da pessoa) que marca a conta numa tabela de suspeitas; conta marcada sai dos rankings públicos até alguém revisar, sem avisar nem apagar o progresso dela.

## 8. Decisões em aberto (perguntar ao autor, uma de cada vez e curtas)

**Já decididas:**
- **Nome:** o site se chama DEAF (hero com o título DEAF e um subtítulo apresentando a ferramenta). Endereço ainda aberto.
- **Projeto separado:** repositório próprio em `C:\dev\treino`, com as mesmas cores e fontes do teaser.
- **Estilo visual:** interface limpa e funcional com o clima do DEAF, mas com um hero bem apresentável. O fundo do hero é desenhado em código (SVG) a partir do moodboard (`C:\dev\teaser\docs\referencias\`: cidade-alta.jpg e cidade-baixa.jpg). Mais tarde o autor troca por uma pixel art própria (PixelLab).
- **Ferramentas (mudou a lista da seção 3):** as habilidades de treino agora são **notas no braço, técnica, treino de ouvido, acordes e teoria musical (com escalas, progressões e círculo das quintas dentro)**. Técnica entrou no lugar de Escalas, a pedido do autor. A página inicial mostra um **radar** com uma ponta para cada uma, que se enche conforme o nível sobe (0 a 1, salvo em `localStorage`). **Metrônomo e afinador** viram ferramentas de apoio (sem nível, fora do radar). O **ritmo** saiu da navegação por enquanto. As etapas T5 a T8 precisam ser replanejadas para as ferramentas novas.
- **Metrônomo (visual):** a corda do loader "afinando" leva um puxão a cada tempo (âmbar no acento), com uma bolinha por tempo do compasso e o BPM grande. No 6/8 são 6 cliques, com o 1º forte e o 4º meio forte. Configurações salvas no aparelho. BPM digitável e compasso livre (1 a 16 sobre 2, 4, 8 ou 16).
- **Afinador (visual):** as cordas do instrumento na horizontal (como a corda do loader); a corda tocada vibra com o som do microfone e acende quando afina. Funciona para qualquer número de cordas. Instrumentos: violão/guitarra 6, 7 cordas, 12 cordas, cavaquinho, baixo 4 e 5, ukulele, cada um com suas afinações (padrão, meio tom e um tom abaixo, drops, open, DADGAD, 7ª em Dó do choro…) e uma afinação livre salva no aparelho. Lá de referência ajustável (415 a 466 Hz). Modo automático ou por corda. Detecção com a biblioteca `pitchy`.

**Ainda em aberto:**

1. **Nome e endereço:** o site de treino é parte do DEAF (ex.: um subdomínio) ou um produto com nome próprio?
2. **Projeto separado:** recomendo um repositório novo, com o mesmo conjunto de cores e fontes. Confirmar.
3. **Estilo visual:** interface limpa e funcional com o clima do DEAF, ou ir mais longe (pixel art, cena ao fundo)? O autor está testando pixel art no teaser (feita no PixelLab).
4. **Instrumento no início:** só violão/guitarra de 6 cordas, ou já prever baixo e ukulele nas afinações?
5. **Notação padrão:** C D E (internacional) ou Dó Ré Mi, ou escolha do usuário (recomendo escolha do usuário, com padrão pelo idioma).
6. **Ritmo:** a avaliação automática pelo microfone entra na versão 1 ou fica para depois?
7. **Hospedagem:** não decidida (Cloudflare Pages e GitHub Pages são opções grátis).
8. **Ligação com o teaser:** o botão do teaser leva para este site? (Não bloqueia nada agora.)

## 9. Lições do teaser (para não repetir os mesmos problemas)

- **Windows não diferencia maiúsculas de minúsculas em nomes de arquivo.** Não crie `clima.js` e `Clima.jsx` na mesma pasta (nem `predios.js` e `Predios.jsx`): o Vite resolve o arquivo errado. Dê nomes diferentes, como `configPredios.js`.
- **Não edite arquivos com `Get-Content` e `Set-Content` do PowerShell:** isso estraga os acentos e põe BOM no arquivo. Use as ferramentas de edição de arquivo.
- **Servidor de desenvolvimento:** `npm run dev` em segundo plano. Para o navegador de testes, use um tamanho fixo (1280×720) e depois volte ao padrão.
- **Painel leva** (ajustes ao vivo) é ótimo para o autor mexer sem programar; vale usar de novo em desenvolvimento, desligado no build.
- **Tokens:** imagens e arquivos grandes custam caro. Leia só a seção necessária deste documento, não releia arquivos recém-editados, e dê resumos curtos.
