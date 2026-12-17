import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Icon, Mark, paths } from './Mark'

const links = [
  { to: '/dashboard', label: 'Overview', short: 'Vault', icon: paths.overview },
  { to: '/search', label: 'Find cards', short: 'Find', icon: paths.search },
  { to: '/binders', label: 'Binders', short: 'Binders', icon: paths.binders },
  { to: '/rip-or-skip', label: 'Rip or skip', short: 'Rip', icon: paths.rip },
  { to: '/watchlist', label: 'Watchlist', short: 'Watch', icon: paths.watchlist },
]

// The number of unread price alerts, shown next to the Watchlist link.
function AlertBadge({ count, className = '' }) {
  if (!count) return null
  return (
    <span
      className={`rounded-sm bg-accent px-1.5 font-mono text-[10px] leading-4 font-semibold text-accent-ink ${className}`}
      title={`${count} unread price ${count === 1 ? 'alert' : 'alerts'}`}
    >
      {count > 9 ? '9+' : count}
    </span>
  )
}

function Brand({ className = '' }) {
  return (
    <Link
      to="/"
      title="Back to the landing page"
      className={`group flex items-center gap-2.5 rounded-sm ${className}`}
    >
      <Mark className="h-6 w-6 text-accent transition-transform duration-500 group-hover:rotate-90" />
      <span className="font-mono text-sm font-semibold tracking-[0.14em] text-ink uppercase">
        PokeVault
      </span>
    </Link>
  )
}

/* Signing out has to leave the signed in app, not just clear the session.
   While account login is paused, any signed in route immediately takes the
   betatester account again, so a logout that stayed put would look broken. */
function useSignOut() {
  const { logout } = useAuth()
  const navigate = useNavigate()
  return () => {
    // Leave the route first. Clearing the session while a signed in route is
    // still mounted lets its auto sign in effect fire one last time and take a
    // fresh token, so the session would come back the moment it was dropped.
    navigate('/', { replace: true })
    logout()
  }
}

/* Desktop rail. The active destination is marked the way the rest of the app
   marks direction: an arrow that slides in, not a filled pill. */
export default function Sidebar({ unreadAlerts = 0 }) {
  const { user } = useAuth()
  const signOut = useSignOut()

  return (
    <aside className="hidden h-screen w-60 shrink-0 flex-col border-r border-border bg-surface px-4 py-6 lg:flex">
      <div className="mb-9 px-2">
        <Brand />
      </div>

      <nav className="flex flex-1 flex-col">
        {links.map(({ to, label, icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `group flex items-center gap-3 rounded-sm px-2 py-2.5 font-mono text-[11px] font-medium tracking-[0.12em] uppercase transition-colors ${
                isActive
                  ? 'text-accent'
                  : 'text-ink-muted hover:text-ink'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={`w-3 shrink-0 transition-all duration-300 ${
                    isActive ? 'translate-x-0 opacity-100' : '-translate-x-1 opacity-0'
                  }`}
                >
                  &gt;
                </span>
                <Icon d={icon} className="h-4.5 w-4.5 shrink-0" />
                {label}
                {to === '/watchlist' && (
                  <AlertBadge count={unreadAlerts} className="ml-auto" />
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="mt-4 border-t border-border pt-4">
        <div className="mb-3 flex items-center gap-3 px-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border border-border-input font-mono text-xs font-semibold text-accent">
            {user?.username?.[0]?.toUpperCase() || '?'}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-ink">{user?.username}</p>
            <p className="truncate font-mono text-[10px] tracking-[0.08em] text-ink-muted">
              {user?.email}
            </p>
          </div>
        </div>
        <Link
          to="/"
          className="block w-full rounded-sm px-2 py-2 text-left font-mono text-[11px] tracking-[0.12em] text-ink-muted uppercase transition-colors hover:text-accent"
        >
          Home page
        </Link>
        <button
          onClick={signOut}
          className="w-full rounded-sm px-2 py-2 text-left font-mono text-[11px] tracking-[0.12em] text-ink-muted uppercase transition-colors hover:text-negative"
        >
          Log out
        </button>
      </div>
    </aside>
  )
}

/* Small screens: a brand bar up top and a thumb-reachable tab bar at the bottom,
   using the same destinations and icons as the desktop rail. */
export function MobileTopBar() {
  const { user } = useAuth()
  const signOut = useSignOut()

  return (
    <header className="flex items-center justify-between border-b border-border bg-surface px-5 py-3 lg:hidden">
      <Brand />
      <button
        onClick={signOut}
        className="flex items-center gap-2.5 rounded-sm px-2 py-1.5 font-mono text-[11px] tracking-[0.12em] text-ink-muted uppercase transition-colors hover:text-negative"
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-sm border border-border-input font-mono text-[11px] font-semibold text-accent">
          {user?.username?.[0]?.toUpperCase() || '?'}
        </span>
        Log out
      </button>
    </header>
  )
}

export function MobileTabBar({ unreadAlerts = 0 }) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t border-border bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden">
      {links.map(({ to, short, icon }) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) =>
            `relative flex flex-1 flex-col items-center gap-1 py-2.5 font-mono text-[10px] font-medium tracking-[0.1em] uppercase transition-colors ${
              isActive ? 'text-accent' : 'text-ink-muted'
            }`
          }
        >
          {({ isActive }) => (
            <>
              {/* The active tab is topped by the same hairline the rest of the
                  app uses for structure, lit. */}
              <span
                className={`absolute inset-x-4 top-0 h-px transition-opacity duration-300 ${
                  isActive ? 'bg-accent opacity-100' : 'opacity-0'
                }`}
              />
              <Icon d={icon} className="h-5 w-5 shrink-0" />
              {to === '/watchlist' && (
                <AlertBadge count={unreadAlerts} className="absolute top-1.5 left-1/2 ml-2" />
              )}
              {short}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  )
}
