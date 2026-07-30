import { NavLink } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

// Inline icons keep the bundle dependency-free.
const icons = {
  overview: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6',
  search: 'M21 21l-5.2-5.2M17 11a6 6 0 11-12 0 6 6 0 0112 0z',
  binders:
    'M5 3h11a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2zm0 0v18M9 3v18',
  rip: 'M12 2l2.5 6.5L21 9l-5 4 1.5 7L12 16l-5.5 4L8 13 3 9l6.5-.5z',
  watchlist:
    'M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z',
}

const links = [
  { to: '/dashboard', label: 'Overview', icon: icons.overview },
  { to: '/search', label: 'Find Cards', icon: icons.search },
  { to: '/binders', label: 'Binders', icon: icons.binders },
  { to: '/rip-or-skip', label: 'Rip or Skip', icon: icons.rip },
  { to: '/watchlist', label: 'Watchlist', icon: icons.watchlist },
]

function Icon({ d }) {
  return (
    <svg
      className="h-5 w-5 shrink-0"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d} />
    </svg>
  )
}

export default function Sidebar() {
  const { user, logout } = useAuth()

  return (
    <aside className="flex h-screen w-60 shrink-0 flex-col border-r border-border bg-surface px-4 py-6">
      <div className="mb-8 flex items-center gap-2.5 px-2">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-sm font-bold text-accent-ink">
          PV
        </span>
        <span className="font-display text-lg font-bold text-ink">PokeVault</span>
      </div>

      <nav className="flex flex-1 flex-col gap-1">
        {links.map(({ to, label, icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-surface-active text-accent'
                  : 'text-ink-secondary hover:bg-surface-hover hover:text-ink'
              }`
            }
          >
            <Icon d={icon} />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="mt-4 border-t border-border pt-4">
        <div className="mb-3 flex items-center gap-3 px-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-hover text-xs font-bold text-ink">
            {user?.username?.[0]?.toUpperCase() || '?'}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-ink">{user?.username}</p>
            <p className="truncate text-xs text-ink-faint">{user?.email}</p>
          </div>
        </div>
        <button
          onClick={logout}
          className="w-full rounded-lg px-3 py-2 text-left text-sm text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink"
        >
          Log out
        </button>
      </div>
    </aside>
  )
}
