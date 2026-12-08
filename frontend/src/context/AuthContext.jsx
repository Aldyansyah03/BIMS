import { createContext, useState, useEffect } from 'react'
import api from '../services/api'

export const AuthContext = createContext(null)

const IDLE_TIMEOUT_MS = 30 * 60 * 1000 // 30 menit tidak aktif -> otomatis logout
const ACTIVITY_KEY = 'bims_last_activity'
// Key di localStorage yang di-broadcast ke semua tab (nilai = timestamp login terakhir)
const SESSION_BROADCAST_KEY = 'bims_session_id'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      // Hapus sesi lama dari localStorage agar penutupan browser selalu mewajibkan login ulang
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      const saved = sessionStorage.getItem('user')
      return saved ? JSON.parse(saved) : null
    } catch {
      return null
    }
  })
  const [loading, setLoading] = useState(true)

  const clearSession = () => {
    sessionStorage.removeItem('token')
    sessionStorage.removeItem('user')
    sessionStorage.removeItem(ACTIVITY_KEY)
    sessionStorage.removeItem(SESSION_BROADCAST_KEY)
    localStorage.removeItem('token')
    localStorage.removeItem('user')
  }

  // Validasi token saat app pertama dibuka
  useEffect(() => {
    const savedToken = sessionStorage.getItem('token')
    if (savedToken) {
      const lastAct = Number(sessionStorage.getItem(ACTIVITY_KEY) || 0)
      if (lastAct && Date.now() - lastAct > IDLE_TIMEOUT_MS) {
        clearSession()
        setUser(null)
        setLoading(false)
        return
      }
      sessionStorage.setItem(ACTIVITY_KEY, String(Date.now()))
      api.get('/me')
        .then((res) => {
          if (res.data.success) {
            const userData = res.data.data
            setUser(userData)
            sessionStorage.setItem('user', JSON.stringify(userData))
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
    const token = sessionStorage.getItem('token')
    if (!token || !user) return

    let isChecking = false
    let lastMeFetchAt = Date.now()
    const touchActivity = () => {
      sessionStorage.setItem(ACTIVITY_KEY, String(Date.now()))
    }

    const checkIdleOrSession = (force = false) => {
      const lastAct = Number(sessionStorage.getItem(ACTIVITY_KEY) || 0)
      if (lastAct && Date.now() - lastAct > IDLE_TIMEOUT_MS) {
        api.post('/logout').catch(() => {})
        clearSession()
        setUser(null)
        return
      }

      if (!force && Date.now() - lastMeFetchAt < 20_000) return

      const currentToken = sessionStorage.getItem('token')
      if (!currentToken || isChecking) return
      isChecking = true
      lastMeFetchAt = Date.now()

      api.get('/me')
        .then((res) => {
          if (res.data.success) {
            const userData = res.data.data
            setUser(userData)
            sessionStorage.setItem('user', JSON.stringify(userData))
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

    const interval = setInterval(() => checkIdleOrSession(true), 90_000)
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
      const mySessionId = sessionStorage.getItem(SESSION_BROADCAST_KEY)
      if (e.newValue && e.newValue !== mySessionId) {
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

      // Buat session ID unik untuk tab ini
      const sessionId = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`

      // Simpan token di sessionStorage (hilang otomatis saat Chrome ditutup)
      sessionStorage.setItem('token', token)
      sessionStorage.setItem(ACTIVITY_KEY, String(Date.now()))
      sessionStorage.setItem(SESSION_BROADCAST_KEY, sessionId)

      // Broadcast ke semua tab lain bahwa ada session baru — tab lain akan logout
      localStorage.setItem(SESSION_BROADCAST_KEY, sessionId)

      // Fetch /api/me untuk data lengkap (termasuk tenant)
      const meRes = await api.get('/me')
      const userData = meRes.data.data

      sessionStorage.setItem('user', JSON.stringify(userData))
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
        sessionStorage.setItem('user', JSON.stringify(userData))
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
