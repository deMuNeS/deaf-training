// Ícones simples desenhados em código (24x24, traço). Sem biblioteca de ícones.
const PATHS = {
  metronome: (
    <>
      <path d="M8.5 21 10.6 3.5h2.8L15.5 21Z" />
      <path d="M6.5 21h11" />
      <path d="m12 16.5 3.4-8.2" />
    </>
  ),
  tuner: (
    <>
      <path d="M3.5 17a8.5 8.5 0 0 1 17 0" />
      <path d="m12 17 3.6-7.6" />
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
  scales: <path d="M3 19h4.5v-4.5H12V10h4.5V5.5H21" />,
  rhythm: <path d="M4 10v4M8 5v14M12 8v8M16 3v18M20 10v4" />,
  arrow: <path d="M5 12h14m-6-6 6 6-6 6" />,
  down: <path d="M12 5v14m-6-6 6 6 6-6" />,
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
