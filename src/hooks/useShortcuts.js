import { useEffect, useRef } from 'react'

// Atalhos de teclado de uma página. onKey(e) recebe a tecla e devolve true se usou a tecla
// (aí o navegador não faz o padrão, como rolar a página com o Espaço).
// Não age com Ctrl/Alt/Cmd nem quando o foco está num botão ou campo: lá a tecla já tem função.
export default function useShortcuts(onKey) {
  const ref = useRef(onKey)
  ref.current = onKey // sempre a versão mais nova, sem refazer o ouvinte a cada render

  useEffect(() => {
    const listener = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
      if (e.target.closest?.('button, input, select, textarea, a, summary')) return
      if (ref.current(e)) e.preventDefault()
    }
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])
}
