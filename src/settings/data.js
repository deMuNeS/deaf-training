import { STORAGE_KEYS, STORAGE_PREFIX } from '../config.js'

// Baixar e apagar os dados guardados neste navegador (página Configurações → Privacidade).
// Só as chaves do site (STORAGE_PREFIX): a sessão da conta fica de fora.

// Um arquivo .json com tudo o que o site guardou aqui
export function exportData(now = new Date()) {
  const data = {}
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (!key?.startsWith(STORAGE_PREFIX)) continue
    const raw = localStorage.getItem(key)
    try {
      data[key.slice(STORAGE_PREFIX.length)] = JSON.parse(raw)
    } catch {
      data[key.slice(STORAGE_PREFIX.length)] = raw
    }
  }
  const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const file = JSON.stringify({ exportedAt: now.toISOString(), data }, null, 2)
  const url = URL.createObjectURL(new Blob([file], { type: 'application/json' }))
  const link = Object.assign(document.createElement('a'), { href: url, download: `${STORAGE_PREFIX.replace(/\.$/, '')}-${day}.json` })
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// O que conta como progresso: XP, nível, ofensiva, domínio de cada item e o que o radar mostra.
// Configurações, opções das ferramentas e treinos salvos continuam.
const PROGRESS_KEYS = ['player', 'proficiency', 'skills', 'fretboardProgress', 'scalesProgress', 'earProgress', 'chordsProgress', 'streakSeen']

export function clearLocalProgress() {
  for (const name of PROGRESS_KEYS) localStorage.removeItem(STORAGE_KEYS[name])
  // os recordes da técnica ficam junto com as opções dela: sai só a parte dos recordes
  try {
    const technique = JSON.parse(localStorage.getItem(STORAGE_KEYS.technique))
    if (technique?.records) {
      delete technique.records
      localStorage.setItem(STORAGE_KEYS.technique, JSON.stringify(technique))
    }
  } catch {
    // opções ilegíveis: nada a apagar
  }
}
