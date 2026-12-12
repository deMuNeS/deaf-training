import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

// Fontes servidas pelo próprio site (nada é pedido ao Google)
import '@fontsource/cormorant-garamond/600.css'
import '@fontsource/cormorant-garamond/700.css'
import '@fontsource-variable/manrope'

import './styles/theme.css'
import './styles/global.css'
import './styles/layout.css'
import './styles/hero.css'
import './styles/skills.css'
import './styles/tools.css'
import './styles/metronome.css'
import './styles/tuner.css'
import './styles/fretboard.css'
import './styles/fretboard-trainer.css'
import './styles/scales.css'
import './styles/ear.css'
import './styles/chords.css'
import './styles/theory.css'
import './styles/technique.css'
import './styles/workout.css'
import './styles/songs.css'
import './styles/account.css'
import './styles/settings.css'
import './styles/challenge.css'
import './styles/player.css'
import './styles/stats.css'
import './styles/tour.css'
import './styles/loader.css'
import './styles/motion.css'
import './styles/grain.css'

import App from './App.jsx'
import { applySettings } from './settings/settings.js'

// Cor de destaque, tamanho do texto e animações escolhidos em Configurações, antes de desenhar a tela
applySettings()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
