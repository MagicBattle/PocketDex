import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { api } from './api'

// Fired by the watchlist after marking alerts read, so the menu badge updates
// right away instead of on the next page change.
export const ALERTS_CHANGED = 'pokevault:alerts-changed'

// How many price alerts the user hasn't read yet. Checked again on every page
// change, since new alerts only show up once a day anyway.
export function useUnreadAlerts(user) {
  const { pathname } = useLocation()
  const [unread, setUnread] = useState(0)

  useEffect(() => {
    if (!user) return // not signed in yet, so there's nothing to ask for
    let live = true
    function load() {
      api
        .unreadAlerts()
        .then((r) => live && setUnread(r.unread))
        .catch(() => {}) // the badge is extra, a failed check just hides it
    }
    load()
    window.addEventListener(ALERTS_CHANGED, load)
    return () => {
      live = false
      window.removeEventListener(ALERTS_CHANGED, load)
    }
  }, [pathname, user])

  return unread
}
