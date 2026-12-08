const TOKEN_KEY = 'token'
const USER_KEY = 'user'
const ACTIVITY_KEY = 'bims_last_activity'
export const SESSION_BROADCAST_KEY = 'bims_session_id'
const SESSION_COOKIE = 'bims_browser_session'

function clearLegacyLocalStorage() {
  if (typeof localStorage === 'undefined') return
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
}

function clearSessionCookie() {
  if (typeof document === 'undefined') return
  document.cookie = `${SESSION_COOKIE}=; path=/; max-age=0; SameSite=Lax`
}

export function getToken() {
  if (typeof sessionStorage === 'undefined') return null
  clearLegacyLocalStorage()
  return sessionStorage.getItem(TOKEN_KEY)
}

export function getUser() {
  if (typeof sessionStorage === 'undefined') return null
  try {
    const raw = sessionStorage.getItem(USER_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function getLastActivity() {
  if (typeof sessionStorage === 'undefined') return 0
  return Number(sessionStorage.getItem(ACTIVITY_KEY) || 0)
}

export function touchActivity() {
  if (typeof sessionStorage === 'undefined') return
  if (sessionStorage.getItem(TOKEN_KEY)) {
    sessionStorage.setItem(ACTIVITY_KEY, String(Date.now()))
  }
}

export function setSession({ token, user }) {
  if (typeof sessionStorage === 'undefined') return
  clearLegacyLocalStorage()

  if (token) {
    const sessionId = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
    sessionStorage.setItem(TOKEN_KEY, token)
    sessionStorage.setItem(ACTIVITY_KEY, String(Date.now()))
    sessionStorage.setItem(SESSION_BROADCAST_KEY, sessionId)
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(SESSION_BROADCAST_KEY, sessionId)
    }
  }

  if (user !== undefined) {
    sessionStorage.setItem(USER_KEY, JSON.stringify(user))
  }
}

export function setStoredUser(user) {
  if (typeof sessionStorage === 'undefined') return
  clearLegacyLocalStorage()
  sessionStorage.setItem(USER_KEY, JSON.stringify(user))
}

export function clearSession() {
  if (typeof sessionStorage !== 'undefined') {
    sessionStorage.removeItem(TOKEN_KEY)
    sessionStorage.removeItem(USER_KEY)
    sessionStorage.removeItem(ACTIVITY_KEY)
    sessionStorage.removeItem(SESSION_BROADCAST_KEY)
  }
  clearLegacyLocalStorage()
  clearSessionCookie()
}
