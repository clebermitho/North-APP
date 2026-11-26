import { Suspense } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { Dumbbell, Home, Scale, Settings, UtensilsCrossed } from 'lucide-react'
import { Loading } from './ui'

const tabs = [
  { to: '/', label: 'Hoje', icon: Home, end: true },
  { to: '/treino', label: 'Treino', icon: Dumbbell },
  { to: '/dieta', label: 'Dieta', icon: UtensilsCrossed },
  { to: '/peso', label: 'Peso', icon: Scale },
  { to: '/ajustes', label: 'Ajustes', icon: Settings },
]

export function AppShell() {
  const { pathname } = useLocation()
  // Durante o treino a barra some para dar espaço aos controles
  const hideTabs = pathname.startsWith('/treino/sessao/')

  return (
    <div className="app">
      <Suspense fallback={<Loading />}>
        <Outlet />
      </Suspense>
      {!hideTabs && (
        <div className="tabbar">
          <nav>
            {tabs.map(({ to, label, icon: Icon, end }) => (
              <NavLink key={to} to={to} end={end} className={({ isActive }) => (isActive ? 'active' : '')}>
                <Icon strokeWidth={2.1} />
                {label}
              </NavLink>
            ))}
          </nav>
        </div>
      )}
    </div>
  )
}

export function BrandMark() {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path d="M16 4 L26 26 L16 20.5 L6 26 Z" fill="currentColor" />
    </svg>
  )
}
