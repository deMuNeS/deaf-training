import { useEffect, useState } from 'react'
import { readPlayer, XP_EVENT } from '../progress/player.js'

// O perfil do jogador, atualizado sozinho quando ele ganha XP (aviso XP_EVENT de src/progress/player.js).
// refresh: lê de novo (ex.: depois de trocar a meta do dia, que não dá XP)
export default function usePlayer() {
  const [player, setPlayer] = useState(readPlayer)
  useEffect(() => {
    const update = () => setPlayer(readPlayer())
    window.addEventListener(XP_EVENT, update)
    return () => window.removeEventListener(XP_EVENT, update)
  }, [])
  return [player, () => setPlayer(readPlayer())]
}
