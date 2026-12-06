import { useSyncExternalStore } from 'react'

// true/false para uma media query, atualizando quando a tela muda (ex.: celular deitado ou em pé)
export default function useMediaQuery(query) {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query)
      list.addEventListener('change', onChange)
      return () => list.removeEventListener('change', onChange)
    },
    () => window.matchMedia(query).matches,
  )
}
