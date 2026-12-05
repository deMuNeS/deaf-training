# DEAF Treino — site de treino de violão e guitarra

Site de treino do jogo DEAF. Habilidades (pontas do radar da página inicial): notas no braço, escalas, treino de ouvido, progressões, teoria musical. Ferramentas de apoio: metrônomo e afinador. É um projeto separado do teaser. O documento completo está em `docs/BRIEF.md`: leia só a seção relevante para a tarefa atual, não o arquivo inteiro.

## Quem está pedindo
- Iniciante em programação, 18 anos, usa **Windows**. Sabe After Effects muito bem. **Toca violão e guitarra**, então pode testar o afinador de verdade.
- Responda **em português**, curto e claro. Ao terminar uma tarefa, explique em 2 a 4 linhas o que fez e por quê, para ele aprender.
- Se algo exigir decisão de arte, produto ou conteúdo, **pergunte** em vez de inventar. Uma pergunta de cada vez.

## Como trabalhar
- Faça **uma etapa por vez**, na ordem de `docs/BRIEF.md` → seção "Etapas". Não adiante etapas.
- Passos pequenos. Depois de cada passo que funciona: rode o projeto, confira se não quebrou e faça um commit no git com mensagem em português, sem aspas duplas.
- Antes de instalar uma biblioteca nova, diga qual e por quê em uma linha. Mantenha a lista de dependências curta.
- Código simples e legível, com comentários curtos em português nas partes não óbvias.
- A teoria musical fica em `src/music/`, em funções puras, sem React, com testes.
- Comandos de terminal compatíveis com Windows (PowerShell).
- Teste visual em 1280×720 e também em tamanho de celular. Volte o navegador ao padrão depois.

## Stack
- Vite + React (JavaScript, não TypeScript) + CSS próprio.
- Web Audio API (metrônomo e som de referência). Detecção de nota do afinador: algoritmo conhecido (YIN/autocorrelação), de preferência a biblioteca `pitchy`, avisando antes de instalar.
- Vitest só para a teoria musical e as conversões de frequência.
- leva (ajustes ao vivo) só em desenvolvimento, se ajudar.
- Estático, sem backend. Hospedagem ainda não decidida.

## Regras de conteúdo
- Texto em **inglês**, com tradução **pt-BR** (arquivos em `src/i18n/`). Nunca escreva texto dentro de imagens.
- Nome do jogo e constantes ficam em `src/config.js`, nunca escritos direto no código.
- Nada de nomes, lugares, logos ou visuais de Cyberpunk 2077, Edgerunners ou Arcane. Nada de músicas protegidas por direitos autorais.
- Som desligado até o clique. Microfone só pedido ao abrir o afinador, com explicação, e o áudio nunca sai do aparelho.
- Respeite `prefers-reduced-motion`. Acessível por teclado, com bom contraste.

## Cuidados do Windows (aprendidos no teaser)
- Windows não diferencia maiúsculas de minúsculas: nunca crie dois arquivos que só diferem por isso (`clima.js` e `Clima.jsx`).
- Não edite arquivos com `Get-Content`/`Set-Content` do PowerShell (estraga acentos e põe BOM). Use as ferramentas de edição.

## Economia de tokens
- Não releia arquivos que você acabou de editar. Não reescreva arquivos inteiros para mudar poucas linhas.
- Não gere relatórios longos. Resumo curto no fim de cada tarefa.
- Imagens gastam muitos tokens: abra só as que a tarefa mencionar.
