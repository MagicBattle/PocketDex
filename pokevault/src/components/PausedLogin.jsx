import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Spinner } from './ui'

/* ===========================================================================
   Account login is paused.

   Wraps the login and signup routes so nobody lands on a form while the app is
   being built out: arriving here takes the shared betatester account and goes
   straight to the vault.

   It falls back to the real page rather than replacing it. If the server is not
   running with DEMO_MODE on, the demo call fails and the wrapped form renders
   exactly as before, so this is the only file that has to be removed to put
   accounts back.
   =========================================================================== */

export default function PausedLogin({ children }) {
  const { user, loading, demoLogin } = useAuth()
  const [state, setState] = useState('idle')

  useEffect(() => {
    if (loading || user || state !== 'idle') return
    setState('signing-in')
    demoLogin()
      .then(() => setState('done'))
      // Demo mode is off on this server, so the real form is still the answer.
      .catch(() => setState('unavailable'))
  }, [loading, user, state, demoLogin])

  if (user) return <Navigate to="/dashboard" replace />

  if (state === 'unavailable') return children

  return (
    <div className="film flex h-screen flex-col items-center justify-center gap-4 bg-bg">
      <Spinner className="h-7 w-7" />
      <p className="label text-ink-faint">Opening the vault</p>
    </div>
  )
}
