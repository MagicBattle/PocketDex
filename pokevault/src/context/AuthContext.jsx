import { createContext, useContext, useEffect, useState } from 'react'
import { api, getToken, setToken } from '../lib/api'

const AuthContext = createContext(null)

/* Set synchronously on sign out, at module scope rather than in state.
   Signing out and leaving the route are two updates in one commit, and the
   signed in shell can run its auto sign in effect once more in between. A piece
   of state would still be reading its old value at that moment; this is written
   before the effect can possibly run. */
let suppressAutoSignIn = false

/** Called when the visitor deliberately enters a signed in route again. */
export function allowAutoSignIn() {
  suppressAutoSignIn = false
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  // On boot, if we have a token, restore the session.
  useEffect(() => {
    const token = getToken()
    if (!token) {
      setLoading(false)
      return
    }
    api
      .me()
      .then(setUser)
      .catch(() => setToken(null))
      .finally(() => setLoading(false))
  }, [])

  /* Account login is paused while the app is being built out. Any visit to a
     signed in route lands here, gets the shared betatester account, and carries
     on. If the server is not running in demo mode this fails and the normal
     login screen takes over, so nothing is bypassed that the server has not
     agreed to bypass. */
  async function demoLogin({ auto = false } = {}) {
    // An automatic attempt right after a sign out is the race described above,
    // and must not quietly hand the session back. A deliberate one, from the
    // login route, always goes through.
    if (auto && suppressAutoSignIn) return null

    const data = await api.demoLogin()
    setToken(data.access_token)
    setUser(data.user)
    return data.user
  }

  async function login(email, password) {
    const data = await api.login({ email, password })
    setToken(data.access_token)
    setUser(data.user)
    return data.user
  }

  async function signup(email, username, password) {
    const data = await api.signup({ email, username, password })
    setToken(data.access_token)
    setUser(data.user)
    return data.user
  }

  function logout() {
    suppressAutoSignIn = true
    setToken(null)
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, signup, logout, demoLogin }}>
      {children}
    </AuthContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
