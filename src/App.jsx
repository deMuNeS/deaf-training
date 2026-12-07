import { lazy, useEffect, useState } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router'
import Layout from './components/Layout.jsx'
import TuningLoader from './components/TuningLoader.jsx'
import { I18nProvider } from './i18n/I18nContext.jsx'
import Home from './pages/Home.jsx'
import { startSmoothScroll } from './scroll/smoothScroll.js'

// Cada ferramenta vira um arquivo separado, baixado só quando a pessoa abre a página dela
// (a página inicial abre mais rápido). A espera fica por conta do <Suspense> em Layout.jsx.
const Chords = lazy(() => import('./tools/Chords/Chords.jsx'))
const EarTraining = lazy(() => import('./tools/EarTraining/EarTraining.jsx'))
const Fretboard = lazy(() => import('./tools/Fretboard/Fretboard.jsx'))
const Metronome = lazy(() => import('./tools/Metronome/Metronome.jsx'))
const Scales = lazy(() => import('./tools/Scales/Scales.jsx'))
const Theory = lazy(() => import('./tools/Theory/Theory.jsx'))
const Tuner = lazy(() => import('./tools/Tuner/Tuner.jsx'))

// HashRouter (URLs com #) funciona em qualquer hospedagem estática, sem configurar redirecionamento.
// Se a hospedagem escolhida suportar, dá para trocar por BrowserRouter depois.
export default function App() {
  const [ready, setReady] = useState(false)

  // Quando a tela de carregamento libera: as animações de entrada começam (html.is-ready, ver motion.css)
  // e a rolagem suave liga
  useEffect(() => {
    if (!ready) return
    document.documentElement.classList.remove('is-loading')
    document.documentElement.classList.add('is-ready')
    return startSmoothScroll()
  }, [ready])

  return (
    <I18nProvider>
      <TuningLoader onReady={() => setReady(true)} />
      <HashRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            {/* Habilidades (pontas do radar) */}
            <Route path="fretboard" element={<Fretboard />} />
            <Route path="scales" element={<Scales />} />
            <Route path="ear" element={<EarTraining />} />
            <Route path="chords" element={<Chords />} />
            {/* Endereço antigo: as progressões agora ficam dentro de Acordes */}
            <Route path="progressions" element={<Navigate to="/chords" replace />} />
            <Route path="theory" element={<Theory />} />
            {/* Ferramentas de apoio */}
            <Route path="metronome" element={<Metronome />} />
            <Route path="tuner" element={<Tuner />} />
            <Route path="*" element={<Home />} />
          </Route>
        </Routes>
      </HashRouter>
      {/* Grão de filme bem leve por cima de tudo (só visual, ver grain.css) */}
      <div className="grain" aria-hidden="true" />
    </I18nProvider>
  )
}
