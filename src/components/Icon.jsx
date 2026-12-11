// Ícones simples desenhados em código (24x24, traço). Sem biblioteca de ícones.
const PATHS = {
  metronome: (
    <>
      <path d="M8.5 21 10.6 3.5h2.8L15.5 21Z" />
      <path d="M6.5 21h11" />
      <path className="icon__arm" d="m12 16.5 3.4-8.2" />
    </>
  ),
  tuner: (
    <>
      <path d="M3.5 17a8.5 8.5 0 0 1 17 0" />
      <path className="icon__needle" d="m12 17 3.6-7.6" />
      <path d="M12 6v1.8M5.4 9.6l1.3 1.3M18.6 9.6l-1.3 1.3" />
      <circle cx="12" cy="17" r="1.2" />
    </>
  ),
  fretboard: (
    <>
      <rect x="3" y="6" width="18" height="12" rx="1.8" />
      <path d="M8.5 6v12M14 6v12M3 10h18M3 14h18" />
      <circle cx="11.2" cy="12" r="1.1" fill="currentColor" stroke="none" />
    </>
  ),
  // Palheta: técnica (velocidade e limpeza)
  technique: <path d="M12 20.5c-1.3 0-6.6-7.4-7.3-11C4.1 6.3 7.7 3.5 12 3.5s7.9 2.8 7.3 6c-.7 3.6-6 11-7.3 11z" />,
  ear: (
    <>
      <path d="M6.5 9.5a5.5 5.5 0 0 1 11 0c0 3.2-2.4 4.3-3 6-.6 1.8-1.7 3.5-3.7 3.5-1.4 0-2.5-1-2.5-2.3" />
      <path d="M9.6 9.6a2.4 2.4 0 0 1 4.8 0c0 1.1-.9 1.6-1.4 2.4" />
    </>
  ),
  // Diagrama de acorde: cordas, trastes e três dedos
  chords: (
    <>
      <path d="M6 4.5h12M6 4.5v15M10 4.5v15M14 4.5v15M18 4.5v15M6 9.5h12M6 14.5h12" />
      <circle cx="10" cy="7" r="1.5" />
      <circle cx="14" cy="12" r="1.5" />
      <circle cx="18" cy="12" r="1.5" />
    </>
  ),
  theory: (
    <>
      <path d="M9 17.5V5.5l10-2v12" />
      <circle cx="6.8" cy="17.5" r="2.2" />
      <circle cx="16.8" cy="15.5" r="2.2" />
    </>
  ),
  arrow: <path d="M5 12h14m-6-6 6 6-6 6" />,
  down: <path d="M12 5v14m-6-6 6 6 6-6" />,
  play: <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" />,
  stop: <rect x="6.5" y="6.5" width="11" height="11" rx="1.5" fill="currentColor" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  up: <path d="M12 19V5m-6 6 6-6 6 6" />,
  close: <path d="M6.5 6.5l11 11m0-11-11 11" />,
  pause: <path d="M9 6v12m6-12v12" strokeWidth="2.6" />,
  skip: (
    <>
      <path d="M6 6.5v11l8-5.5z" fill="currentColor" />
      <path d="M17.5 6v12" strokeWidth="2.2" />
    </>
  ),
  // Ofensiva (dias seguidos): uma chama
  flame: (
    <>
      <path d="M12 21.2c3.7 0 6.2-2.5 6.2-5.9 0-3.4-2.3-5.4-3.6-8-.5 1.7-1.4 2.8-2.5 3.3.3-3-1-5.8-3.5-7.8.3 3.6-2.8 6.1-2.8 10.5 0 4.6 2.5 7.9 6.2 7.9Z" />
      <path d="M12 21.2c-1.6 0-2.6-1.2-2.6-2.8 0-1.8 1.5-2.7 2-4.3 1.4 1 3.2 2.3 3.2 4.3 0 1.6-1 2.8-2.6 2.8Z" />
    </>
  ),
  // Meu treino: uma lista de blocos (como o setlist de um show)
  workout: (
    <>
      <path d="M9.5 6.5h10M9.5 12h10M9.5 17.5h6" />
      <circle cx="5" cy="6.5" r="1.1" fill="currentColor" />
      <circle cx="5" cy="12" r="1.1" fill="currentColor" />
      <circle cx="5" cy="17.5" r="1.1" fill="currentColor" />
    </>
  ),
  sound: (
    <>
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
      <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
    </>
  ),
  mic: (
    <>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
    </>
  ),
  // Ponto de interrogação num círculo: ajuda (apresentação da página)
  help: (
    <>
      <circle cx="12" cy="12" r="8.75" />
      <path d="M9.7 9.6a2.4 2.4 0 0 1 4.7.6c0 1.6-2.4 2-2.4 3.6" />
      <path d="M12 17h.01" strokeWidth="2.4" />
    </>
  ),
  // Pessoa: conta
  user: (
    <>
      <circle cx="12" cy="8.5" r="3.75" />
      <path d="M4.75 20c.9-3.6 3.8-5.5 7.25-5.5s6.35 1.9 7.25 5.5" />
    </>
  ),
  // Cadeado: privacidade
  lock: (
    <>
      <rect x="5" y="10.5" width="14" height="9.5" rx="2" />
      <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
    </>
  ),
  // Três traços: menu
  // (três traços separados: o menu do topo anima cada um e vira um X quando abre)
  menu: (
    <>
      <path d="M4.5 7h15" />
      <path d="M4.5 12h15" />
      <path d="M4.5 17h15" />
    </>
  ),
  // Barras: estatísticas
  chart: (
    <>
      <path d="M5.5 19.5v-7" strokeWidth="2.2" />
      <path d="M12 19.5v-15" strokeWidth="2.2" />
      <path d="M18.5 19.5v-10" strokeWidth="2.2" />
    </>
  ),
  // Controles deslizantes: configurações
  settings: (
    <>
      <path d="M4 7.5h8.5M17.5 7.5H20M4 16.5h2.5M11.5 16.5H20" />
      <circle cx="15" cy="7.5" r="2.5" />
      <circle cx="9" cy="16.5" r="2.5" />
    </>
  ),
  // Paleta: aparência
  palette: (
    <>
      <path d="M12 3.5a8.5 8.5 0 0 0 0 17c1.3 0 1.9-.8 1.9-1.7 0-1.3-1.2-1.6-1.2-2.8 0-1 .8-1.7 1.8-1.7h2.1a3.9 3.9 0 0 0 3.9-3.9c0-3.8-3.8-6.9-8.5-6.9Z" />
      <circle cx="7.9" cy="11.2" r="1.15" fill="currentColor" stroke="none" />
      <circle cx="10.4" cy="7.6" r="1.15" fill="currentColor" stroke="none" />
      <circle cx="14.8" cy="7.8" r="1.15" fill="currentColor" stroke="none" />
    </>
  ),
  // Sino: notificações
  bell: (
    <>
      <path d="M6.2 16.5h11.6l-1.5-2.1V10a4.3 4.3 0 0 0-8.6 0v4.4Z" />
      <path d="M10.2 19.3a2 2 0 0 0 3.6 0M12 4.2v1.5" />
    </>
  ),
  // Lupa: pesquisar
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6" />
      <path d="m15 15 5 5" />
    </>
  ),
  // Seta saindo da caixa: abre em outra aba
  external: <path d="M13.5 4.5h6v6M19.5 4.5 11 13M17.5 14v4a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 18V8A1.5 1.5 0 0 1 6 6.5h4" />,
  // Faísca de 4 pontas: XP
  star: <path d="M12 3.5c.6 4.4 2.6 6.9 7.5 8.5-4.9 1.6-6.9 4.1-7.5 8.5-.6-4.4-2.6-6.9-7.5-8.5 4.9-1.6 6.9-4.1 7.5-8.5z" />,
}

export default function Icon({ name, size = 24 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name]}
    </svg>
  )
}
