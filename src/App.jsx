import { HashRouter, Route, Routes } from 'react-router'
import Layout from './components/Layout.jsx'
import { I18nProvider } from './i18n/I18nContext.jsx'
import Home from './pages/Home.jsx'
import Fretboard from './tools/Fretboard/Fretboard.jsx'
import Metronome from './tools/Metronome/Metronome.jsx'
import Rhythm from './tools/Rhythm/Rhythm.jsx'
import Scales from './tools/Scales/Scales.jsx'
import Tuner from './tools/Tuner/Tuner.jsx'

// HashRouter (URLs com #) funciona em qualquer hospedagem estática, sem configurar redirecionamento.
// Se a hospedagem escolhida suportar, dá para trocar por BrowserRouter depois.
export default function App() {
  return (
    <I18nProvider>
      <HashRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="metronome" element={<Metronome />} />
            <Route path="tuner" element={<Tuner />} />
            <Route path="fretboard" element={<Fretboard />} />
            <Route path="scales" element={<Scales />} />
            <Route path="rhythm" element={<Rhythm />} />
            <Route path="*" element={<Home />} />
          </Route>
        </Routes>
      </HashRouter>
    </I18nProvider>
  )
}
