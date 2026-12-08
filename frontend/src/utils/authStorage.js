const TOKEN_KEY = 'token'
const USER_KEY = 'user'
const ACTIVITY_KEY = 'bims_last_activity'
const SESSION_COOKIE = 'bims_browser_session'
export const AUTH_CHANNEL_NAME = 'bims_auth_sync'

function hasSessionCookie() {
  if (typeof document === 'undefined') return true
  if (typeof navigator !== 'undefined' && navigator.cookieEnabled === false) return true
  return document.cookie.split(';').some((item) => item.trim().startsWith(`${SESSION_COOKIE}=`))
}

function setSessionCookie() {
  if (typeof document === 'undefined') return
  document.cookie = `${SESSION_COOKIE}=1; path=/; SameSite=Lax`
}

function clearSessionCookie() {
  if (typeof document === 'undefined') return
  document.cookie = `${SESSION_COOKIE}=; path=/; max-age=0; SameSite=Lax`
}

function broadcastAuth(type, payload = {}) {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return
  try {
    const ch = new BroadcastChannel(AUTH_CHANNEL_NAME)
    ch.postMessage({ type, ...payload })
    ch.close()
  } catch {
    // ignore environments without BroadcastChannel support
  }
}

export function clearLegacySessionStorage() {
  if (typeof sessionStorage === 'undefined') return
  sessionStorage.removeItem(TOKEN_KEY)
  sessionStorage.removeItem(USER_KEY)
  sessionStorage.removeItem(ACTIVITY_KEY)
}

/**
 * Ensures any stale persisted session from a closed Chrome instance is purged
 * while keeping a single active session shared across all tabs of an open Chrome browser.
 */
export function ensureBrowserSessionAlive() {
  if (typeof localStorage === 'undefined') return false
  clearLegacySessionStorage()
  const token = localStorage.getItem(TOKEN_KEY)
  if (!token) return false
  if (!hasSessionCookie()) {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
    localStorage.removeItem(ACTIVITY_KEY)
    return false
  }
  return true
}

export function getToken() {
  if (!ensureBrowserSessionAlive()) return null
  return localStorage.getItem(TOKEN_KEY)
}

export function getUser() {
  if (!ensureBrowserSessionAlive()) return null
  try {
    const raw = localStorage.getItem(USER_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function getLastActivity() {
  if (!ensureBrowserSessionAlive()) return 0
  return Number(localStorage.getItem(ACTIVITY_KEY) || 0)
}

export function touchActivity() {
  if (typeof localStorage === 'undefined') return
  if (localStorage.getItem(TOKEN_KEY)) {
    setSessionCookie()
    localStorage.setItem(ACTIVITY_KEY, String(Date.now()))
  }
}

export function setSession({ token, user }) {
  if (typeof localStorage === 'undefined') return
  clearLegacySessionStorage()
  setSessionCookie()
  if (token) {
    localStorage.setItem(TOKEN_KEY, token)
  }
  if (user !== undefined) {
    localStorage.setItem(USER_KEY, JSON.stringify(user))
  }
  localStorage.setItem(ACTIVITY_KEY, String(Date.now()))
  broadcastAuth('SESSION_UPDATED', { user: user ?? null })
}

export function setStoredUser(user) {
  if (typeof localStorage === 'undefined') return
  clearLegacySessionStorage()
  if (localStorage.getItem(TOKEN_KEY)) {
    setSessionCookie()
  }
  localStorage.setItem(USER_KEY, JSON.stringify(user))
  broadcastAuth('USER_UPDATED', { user })
}

export function clearSession({ notify = true } = {}) {
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
    localStorage.removeItem(ACTIVITY_KEY)
  }
  clearLegacySessionStorage()
  clearSessionCookie()
  if (notify) {
    broadcastAuth('SESSION_CLEARED')
  }
}
