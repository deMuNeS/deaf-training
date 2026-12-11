import { useEffect, useState } from 'react'
import { readSettings, saveSetting, SETTINGS_EVENT } from '../settings/settings.js'

// As configurações do site e uma função para mudar uma delas. Atualiza se mudarem em outro lugar
export default function useSettings() {
  const [settings, setSettings] = useState(readSettings)
  useEffect(() => {
    const onChange = (e) => setSettings(e.detail)
    window.addEventListener(SETTINGS_EVENT, onChange)
    return () => window.removeEventListener(SETTINGS_EVENT, onChange)
  }, [])
  return [settings, saveSetting]
}
