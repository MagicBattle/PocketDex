import { useEffect, useRef, useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { allowAutoSignIn, useAuth } from '../context/AuthContext'
import Sidebar, { MobileTabBar, MobileTopBar } from './Sidebar'
import { Spinner } from './ui'
import { useUnreadAlerts } from '../lib/useUnreadAlerts'

// Guards the authenticated app and renders the sidebar shell around child routes.
export default function AppLayout() {
  const { user, loading, demoLogin } = useAuth()
  const location = useLocation()
  const scroller = useRef(null)
  const [signingIn, setSigningIn] = useState(false)
  const [demoFailed, setDemoFailed] = useState(false)
  const unreadAlerts = useUnreadAlerts(user)

  // Arriving here is the deliberate act of entering the app, so it clears any
  // suppression left by a previous sign out. Declared before the sign in effect
  // so it has already run by the time that one fires.
  useEffect(() => {
    allowAutoSignIn()
  }, [])

  // Account login is paused. Arriving at a signed in route takes the shared
  // betatester account instead of the login screen. If the server is not in
  // demo mode this fails and the redirect below still applies.
  useEffect(() => {
    if (loading || user || signingIn || demoFailed) return
    setSigningIn(true)
    demoLogin({ auto: true })
      // A null result means a sign out is in flight and this route is already
      // being left. Deliberately not treated as a failure: falling through to
      // the login redirect below would bounce into the login route, which signs
      // straight back in, and the sign out would undo itself.
      .then(() => {})
      // A real failure means the server is not in demo mode, so the login
      // screen genuinely applies again.
      .catch(() => setDemoFailed(true))
      .finally(() => setSigningIn(false))
  }, [loading, user, signingIn, demoFailed, demoLogin])

  // Each view should start at the top rather than inheriting the last scroll.
  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 })
  }, [location.pathname])

  if (loading || signingIn || (!user && !demoFailed)) {
    return (
      <div className="film flex h-screen items-center justify-center bg-bg">
        <Spinner className="h-8 w-8" />
      </div>
    )
  }

  if (!user) return <Navigate to="/login" replace />

  return (
    <div className="film flex h-screen bg-bg">
      <Sidebar unreadAlerts={unreadAlerts} />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileTopBar />
        {/* overflow-x-clip guards the body against horizontal scroll: the fan's
            rotated cards can extend past their layout box on narrow screens. */}
        <main ref={scroller} className="flex-1 overflow-x-clip overflow-y-auto">
          {/* Keying on the path replays the arrival for each view, so navigation
              reads as a change of place rather than a swap of text. */}
          <div
            key={location.pathname}
            className="animate-enter mx-auto max-w-6xl px-5 pt-8 pb-28 sm:px-8 sm:pt-10 lg:pb-14"
          >
            <Outlet />
          </div>
        </main>
      </div>
      <MobileTabBar unreadAlerts={unreadAlerts} />
    </div>
  )
}
