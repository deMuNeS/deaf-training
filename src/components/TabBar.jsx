import { NavLink } from 'react-router'
import { SKILLS, WORKOUT } from '../config.js'
import { useI18n } from '../i18n/I18nContext.jsx'
import Icon from './Icon.jsx'

// Barra de abas fixa embaixo, só no celular (fácil de alcançar com o polegar):
// as habilidades e Meu treino
const TABS = [...SKILLS, { id: 'workout', path: WORKOUT.path }]

export default function TabBar() {
  const { t } = useI18n()
  return (
    <nav className="tabbar" aria-label={t('a11y.toolsNav')}>
      <ul>
        {TABS.map((tool) => (
          <li key={tool.id}>
            <NavLink to={tool.path} className={({ isActive }) => (isActive ? 'tabbar__link is-active' : 'tabbar__link')}>
              <Icon name={tool.id} />
              <span>{t(`tools.${tool.id}.short`)}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
