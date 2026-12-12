import { lazy, useEffect, useState } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router'
import { AccountProvider } from './account/AccountContext.jsx'
import Layout from './components/Layout.jsx'
import TuningLoader from './components/TuningLoader.jsx'
import { I18nProvider } from './i18n/I18nContext.jsx'
import Home from './pages/Home.jsx'
import { dailyCheckIn } from './progress/rewards.js'
import { startSmoothScroll } from './scroll/smoothScroll.js'

// Cada ferramenta vira um arquivo separado, baixado só quando a pessoa abre a página dela
// (a página inicial abre mais rápido). A espera fica por conta do <Suspense> em Layout.jsx.
const PAGES = {
  account: () => import('./pages/Account.jsx'),
  challenge: () => import('./pages/Challenge.jsx'),
  chords: () => import('./tools/Chords/Chords.jsx'),
  ear: () => import('./tools/EarTraining/EarTraining.jsx'),
  fretboard: () => import('./tools/Fretboard/Fretboard.jsx'),
  metronome: () => import('./tools/Metronome/Metronome.jsx'),
  technique: () => import('./tools/Technique/Technique.jsx'),
  settings: () => import('./pages/Settings.jsx'),
  stats: () => import('./pages/Stats.jsx'),
  theory: () => import('./tools/Theory/Theory.jsx'),
  tuner: () => import('./tools/Tuner/Tuner.jsx'),
  workout: () => import('./pages/Workout.jsx'),
}

// Página baixada sob demanda. Se o arquivo já chegou (ver preloadPages), ela aparece na hora,
// sem passar pelo <Suspense> (que deixaria a tela vazia por um instante)
function page(load) {
  let Ready = null
  const loadOnce = () => load().then((module) => ((Ready = module.default), module))
  const Lazy = lazy(loadOnce)
  function Page(props) {
    const [Component] = useState(() => Ready ?? Lazy) // decidido ao abrir a página: não troca no meio
    return <Component {...props} />
  }
  Page.preload = loadOnce
  return Page
}

const Account = page(PAGES.account)
const Challenge = page(PAGES.challenge)
const Chords = page(PAGES.chords)
const EarTraining = page(PAGES.ear)
const Fretboard = page(PAGES.fretboard)
const Metronome = page(PAGES.metronome)
const Technique = page(PAGES.technique)
const Settings = page(PAGES.settings)
const Stats = page(PAGES.stats)
const Theory = page(PAGES.theory)
const Tuner = page(PAGES.tuner)
const Workout = page(PAGES.workout)

// Depois que o site abre, baixa as outras páginas sem pressa (quando o navegador está à toa).
// Assim, ao trocar de página, ela já está pronta: nada de tela vazia esperando o arquivo chegar
function preloadPages() {
  const idle = window.requestIdleCallback ?? ((fn) => setTimeout(fn, 1500))
  idle(() => [Account, Challenge, Settings, Chords, EarTraining, Fretboard, Metronome, Stats, Technique, Theory, Tuner, Workout].forEach((p) => p.preload().catch(() => {})))
}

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
    preloadPages()
    // Ofensiva: a primeira visita do dia dá um pouco de XP. Volta para a aba: confere de novo (pode ter virado o dia)
    dailyCheckIn()
    const onVisible = () => document.visibilityState === 'visible' && dailyCheckIn()
    document.addEventListener('visibilitychange', onVisible)
    const stopScroll = startSmoothScroll()
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      stopScroll?.()
    }
  }, [ready])

  return (
    <I18nProvider>
      <AccountProvider>
      <TuningLoader onReady={() => setReady(true)} />
      <HashRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            {/* Habilidades (pontas do radar) */}
            <Route path="fretboard" element={<Fretboard />} />
            <Route path="technique" element={<Technique />} />
            <Route path="ear" element={<EarTraining />} />
            <Route path="chords" element={<Chords />} />
            {/* Endereços antigos: escalas e progressões agora ficam dentro de Teoria */}
            <Route path="scales" element={<Navigate to="/theory?section=scales" replace />} />
            <Route path="progressions" element={<Navigate to="/theory?section=progressions" replace />} />
            <Route path="theory" element={<Theory />} />
            {/* Ferramentas de apoio (o treino montado roda as habilidades, um bloco depois do outro) */}
            <Route path="workout" element={<Workout />} />
            <Route path="metronome" element={<Metronome />} />
            <Route path="tuner" element={<Tuner />} />
            {/* Estatísticas do jogador (o nível no cabeçalho leva para cá) */}
            <Route path="stats" element={<Stats />} />
            {/* Conta: entrar, criar conta, sair (Supabase) */}
            <Route path="account" element={<Account />} />
            <Route path="desafio" element={<Challenge />} />
            <Route path="settings" element={<Settings />} />
            <Route path="*" element={<Home />} />
          </Route>
        </Routes>
      </HashRouter>
      {/* Grão de filme bem leve por cima de tudo (só visual, ver grain.css) */}
      <div className="grain" aria-hidden="true" />
      </AccountProvider>
    </I18nProvider>
  )
}
