import { createContext, useState, useEffect } from 'react'
import api, { getImageUrl } from '../services/api'
import {
  SESSION_BROADCAST_KEY,
  clearSession as clearStoredSession,
  getLastActivity,
  getToken,
  getUser,
  setSession,
  setStoredUser,
  touchActivity as touchStoredActivity,
} from '../utils/authStorage'

export const AuthContext = createContext(null)

const IDLE_TIMEOUT_MS = 30 * 60 * 1000 // 30 menit tidak aktif -> otomatis logout

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getUser())
  const [loading, setLoading] = useState(true)

  const clearSession = () => {
    clearStoredSession()
  }

  // Sesuaikan judul & favicon tab browser dengan nama & logo bimbel yang login
  useEffect(() => {
    if (typeof document === 'undefined') return
    const bimbelName = user?.tenant?.name || user?.tenant_name || ''
    const rawLogo = user?.tenant?.logo || user?.tenant?.logo_url || ''
    const iconHref = (user && user.role !== 'super_admin' && rawLogo)
      ? (getImageUrl(rawLogo) || '/logo_bims_ikon.png')
      : '/logo_bims_ikon.png'

    if (user?.role === 'super_admin') {
      document.title = 'Super Admin — BIMS'
    } else if (bimbelName) {
      document.title = `${bimbelName} — BIMS`
    } else {
      document.title = 'BIMS — Bimbel Management System'
    }

    let link = document.querySelector("link[rel~='icon']")
    if (!link) {
      link = document.createElement('link')
      link.rel = 'icon'
      document.head.appendChild(link)
    }
    link.removeAttribute('type')
    link.href = iconHref
  }, [user])

  // Validasi token saat app pertama dibuka
  useEffect(() => {
    const savedToken = getToken()
    if (savedToken) {
      const lastAct = getLastActivity()
      if (lastAct && Date.now() - lastAct > IDLE_TIMEOUT_MS) {
        clearSession()
        setUser(null)
        setLoading(false)
        return
      }
      touchStoredActivity()
      api.get('/me')
        .then((res) => {
          if (res.data.success) {
            const userData = res.data.data
            setUser(userData)
            setStoredUser(userData)
          } else {
            clearSession()
            setUser(null)
          }
        })
        .catch(() => {
          clearSession()
          setUser(null)
        })
        .finally(() => setLoading(false))
    } else {
      setLoading(false)
    }
  }, [])

  // Polling /me setiap 90 detik (dengan jeda minimal 20 detik antar cek) & idle timeout 30 menit
  useEffect(() => {
    const token = getToken()
    if (!token || !user) return

    let isChecking = false
    let lastMeFetchAt = Date.now()
    const touchActivity = () => {
      touchStoredActivity()
    }

    const checkIdleOrSession = (force = false) => {
      const lastAct = getLastActivity()
      if (lastAct && Date.now() - lastAct > IDLE_TIMEOUT_MS) {
        api.post('/logout').catch(() => {})
        clearSession()
        setUser(null)
        return
      }

      if (!force && Date.now() - lastMeFetchAt < 20_000) return

      const currentToken = getToken()
      if (!currentToken || isChecking) return
      isChecking = true
      lastMeFetchAt = Date.now()

      api.get('/me')
        .then((res) => {
          if (res.data.success) {
            const userData = res.data.data
            setUser(userData)
            setStoredUser(userData)
          }
        })
        .catch(() => {
          // 401 sudah ditangani oleh interceptor di api.js (auto redirect /login)
        })
        .finally(() => {
          isChecking = false
        })
    }

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkIdleOrSession(false)
      }
    }
    const handleFocus = () => checkIdleOrSession(false)

    touchActivity()
    const activityEvents = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart']
    activityEvents.forEach((ev) => window.addEventListener(ev, touchActivity, { passive: true }))

    const interval = setInterval(() => checkIdleOrSession(true), 10_000)
    window.addEventListener('focus', handleFocus)
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      clearInterval(interval)
      activityEvents.forEach((ev) => window.removeEventListener(ev, touchActivity))
      window.removeEventListener('focus', handleFocus)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id])

  // ── Satu session per browser: dengarkan perubahan SESSION_BROADCAST_KEY ──────
  // Jika tab lain login (session ID berubah), logout tab ini secara paksa.
  useEffect(() => {
    const handleStorage = (e) => {
      if (e.key !== SESSION_BROADCAST_KEY) return
      // Jika nilai baru berbeda dari yang ada di sessionStorage tab ini,
      // berarti ada tab lain yang login — paksa logout tab ini.
      const currentToken = getToken()
      const mySessionId = sessionStorage.getItem(SESSION_BROADCAST_KEY)
      if (currentToken && mySessionId && e.newValue && e.newValue !== mySessionId) {
        clearSession()
        setUser(null)
        // Redirect ke login dengan pesan supaya user tahu
        if (typeof window !== 'undefined') {
          window.location.href = '/login?reason=new_session'
        }
      }
    }
    window.addEventListener('storage', handleStorage)
    return () => window.removeEventListener('storage', handleStorage)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const login = async (email, password) => {
    try {
      const response = await api.post('/login', { email, password })
      const result = response.data

      if (!result.success) {
        throw new Error(result.message || 'Login gagal.')
      }

      const { token } = result.data

      // Simpan token di sessionStorage & broadcast session ID ke tab lain
      setSession({ token })

      // Fetch /api/me untuk data lengkap (termasuk tenant)
      const meRes = await api.get('/me')
      const userData = meRes.data.data

      setStoredUser(userData)
      setUser(userData)
      return userData
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Login gagal.'
      const customErr = new Error(msg)
      customErr.statusCode = err.response?.data?.status_code
      throw customErr
    }
  }

  const refreshUser = async () => {
    try {
      const res = await api.get('/me')
      if (res.data?.success) {
        const userData = res.data.data
        setUser(userData)
        setStoredUser(userData)
        return userData
      }
    } catch (err) {
      console.warn('Gagal refresh user:', err)
    }
    return null
  }

  const logout = async () => {
    try {
      await api.post('/logout')
    } catch {
      // tetap logout meski API error
    }
    clearSession()
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, setUser, refreshUser, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}
