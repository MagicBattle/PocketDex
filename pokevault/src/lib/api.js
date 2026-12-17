// Thin fetch wrapper around the PokeVault API. Attaches the JWT from
// localStorage and normalizes error handling into a thrown ApiError.

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

const TOKEN_KEY = 'pokevault_token'

export function getToken() {
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token)
  else localStorage.removeItem(TOKEN_KEY)
}

export class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

async function request(path, { method = 'GET', body, auth = true } = {}) {
  const headers = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (auth) {
    const token = getToken()
    if (token) headers['Authorization'] = `Bearer ${token}`
  }

  let resp
  try {
    resp = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError('Cannot reach the server. Is the backend running?', 0)
  }

  if (resp.status === 204) return null

  let data = null
  const text = await resp.text()
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = text
    }
  }

  if (!resp.ok) {
    const detail =
      (data && data.detail) || `Request failed (${resp.status})`
    // FastAPI validation errors come back as an array of objects.
    const message = Array.isArray(detail)
      ? detail.map((d) => d.msg).join(', ')
      : detail
    throw new ApiError(message, resp.status)
  }

  return data
}

export const api = {
  // Auth
  signup: (payload) =>
    request('/api/auth/signup', { method: 'POST', body: payload, auth: false }),
  login: (payload) =>
    request('/api/auth/login', { method: 'POST', body: payload, auth: false }),
  me: () => request('/api/auth/me'),
  /* Signs in as the shared betatester account. The server answers 404 unless
     it is running with DEMO_MODE on, which is how the app knows whether the
     login screen still applies. */
  demoLogin: () => request('/api/auth/demo', { method: 'POST', auth: false }),

  // Cards
  searchCards: (q, pageSize = 24, page = 1) =>
    request(
      `/api/cards/search?q=${encodeURIComponent(q)}&page_size=${pageSize}&page=${page}`,
      { auth: false }
    ),
  searchSets: (q) =>
    request(`/api/cards/sets?q=${encodeURIComponent(q)}`, { auth: false }),
  getSetCards: (setId) =>
    request(`/api/cards/set/${encodeURIComponent(setId)}`, { auth: false }),
  getCard: (id) =>
    request(`/api/cards/${encodeURIComponent(id)}`, { auth: false }),

  // Binders (folders)
  listFolders: () => request('/api/folders'),
  topCards: (limit = 5) => request(`/api/folders/top-cards?limit=${limit}`),
  getFolder: (id) => request(`/api/folders/${id}`),
  createFolder: (payload) =>
    request('/api/folders', { method: 'POST', body: payload }),
  updateFolder: (id, payload) =>
    request(`/api/folders/${id}`, { method: 'PATCH', body: payload }),
  deleteFolder: (id) => request(`/api/folders/${id}`, { method: 'DELETE' }),
  addCardToFolder: (id, card) =>
    request(`/api/folders/${id}/cards`, { method: 'POST', body: card }),
  removeCardFromFolder: (id, rowId) =>
    request(`/api/folders/${id}/cards/${rowId}`, { method: 'DELETE' }),
  /* How the vault's value splits by binder and by rarity, aggregated server
     side so it describes the whole collection and not just the top few. */
  composition: () => request('/api/folders/composition'),

  getSharedFolder: (shareId) =>
    request(`/api/folders/shared/${shareId}`, { auth: false }),

  copySharedFolder: (shareId) =>
    request(`/api/folders/shared/${shareId}/copy`, { method: 'POST' }),

  // Rip or Skip: pack sets & pulls
  listPackSets: () => request('/api/packs'),
  packStats: (ids) =>
    request(`/api/packs/stats${ids && ids.length ? `?ids=${ids.join(',')}` : ''}`),
  getPackSet: (id) => request(`/api/packs/${id}`),
  createPackSet: (payload) =>
    request('/api/packs', { method: 'POST', body: payload }),
  updatePackSet: (id, payload) =>
    request(`/api/packs/${id}`, { method: 'PATCH', body: payload }),
  deletePackSet: (id) => request(`/api/packs/${id}`, { method: 'DELETE' }),
  addPull: (id, pull) =>
    request(`/api/packs/${id}/pulls`, { method: 'POST', body: pull }),
  updatePull: (id, pullId, payload) =>
    request(`/api/packs/${id}/pulls/${pullId}`, { method: 'PATCH', body: payload }),
  removePull: (id, pullId) =>
    request(`/api/packs/${id}/pulls/${pullId}`, { method: 'DELETE' }),

  // Wishlist
  listWishlist: () => request('/api/wishlist'),
  addWishlist: (payload) =>
    request('/api/wishlist', { method: 'POST', body: payload }),
  updateWishlist: (id, payload) =>
    request(`/api/wishlist/${id}`, { method: 'PATCH', body: payload }),
  refreshWishlist: (id) =>
    request(`/api/wishlist/${id}/refresh`, { method: 'POST' }),
  deleteWishlist: (id) => request(`/api/wishlist/${id}`, { method: 'DELETE' }),

  // Price history (saved once a day by the cron job)
  priceHistory: (cardId, days = 90) =>
    request(`/api/prices/${encodeURIComponent(cardId)}/history?days=${days}`),
  priceTrends: () => request('/api/prices/trends'),

  // Target price alerts (made by the daily price job)
  listAlerts: () => request('/api/alerts'),
  unreadAlerts: () => request('/api/alerts/unread'),
  markAlertRead: (id) => request(`/api/alerts/${id}/read`, { method: 'POST' }),
  markAllAlertsRead: () => request('/api/alerts/read-all', { method: 'POST' }),
}

// Set-browse cards arrive without a price (the set endpoint omits pricing), so
// before saving one we fetch its real market price from the single-card endpoint.
// Cards from name search already carry a price and skip the extra call.
//
// The lookup is capped: saving the card is the user's actual intent, and the
// upstream price API can be slow or rate-limited. If it does not answer in time
// we save at the price we have rather than hanging the action, and the price can
// be refreshed later.
const PRICE_LOOKUP_TIMEOUT_MS = 4000

export async function withFreshPrice(card) {
  if (card.market_price) return card
  try {
    const full = await Promise.race([
      api.getCard(card.card_id),
      new Promise((_, reject) =>
        setTimeout(
          () => reject(new Error('price lookup timed out')),
          PRICE_LOOKUP_TIMEOUT_MS
        )
      ),
    ])
    return {
      ...card,
      market_price: full.market_price || 0,
      image_url: card.image_url || full.image_url || '',
    }
  } catch {
    return card
  }
}
