import { createContext, useState, useEffect, useRef } from 'react'
import api from '../services/api'
import {
  AUTH_CHANNEL_NAME,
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
  const userRef = useRef(user)
  userRef.current = user

  const clearSession = () => {
    clearStoredSession()
  }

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
      setUser(null)
      setLoading(false)
    }
  }, [])

  // Sinkronisasi sesi antar tab di Chrome yang sama (1 Chrome = 1 sesi aktif)
  useEffect(() => {
    const syncFromStorage = () => {
      const token = getToken()
      const nextUser = token ? getUser() : null
      const prevUser = userRef.current

      if (!token || !nextUser) {
        if (prevUser) {
          setUser(null)
        }
        return
      }

      if (prevUser?.id && nextUser?.id && prevUser.id !== nextUser.id) {
        setUser(nextUser)
        window.location.href = '/'
        return
      }

      setUser(nextUser)
    }

    const handleStorage = (e) => {
      if (!e.key || e.key === 'token' || e.key === 'user') {
        syncFromStorage()
      }
    }

    window.addEventListener('storage', handleStorage)

    let channel = null
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        channel = new BroadcastChannel(AUTH_CHANNEL_NAME)
        channel.onmessage = () => {
          syncFromStorage()
        }
      } catch {
        channel = null
      }
    }

    return () => {
      window.removeEventListener('storage', handleStorage)
      if (channel) channel.close()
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

  const login = async (email, password) => {
    try {
      // Cegah login akun kedua di Chrome yang sama jika sesi lain sudah aktif
      const activeToken = getToken()
      const activeUser = getUser()
      if (activeToken && activeUser) {
        setUser(activeUser)
        throw new Error(
          `Sesi aktif sudah berjalan untuk ${activeUser.email}. Keluar terlebih dahulu untuk masuk dengan akun lain.`
        )
      }

      const response = await api.post('/login', { email, password })
      const result = response.data

      if (!result.success) {
        throw new Error(result.message || 'Login gagal.')
      }

      const { token } = result.data

      // Simpan sesi di localStorage + session cookie agar 1 Chrome hanya memiliki 1 sesi aktif
      setSession({ token })

      // Fetch /api/me untuk data lengkap (termasuk tenant)
      const meRes = await api.get('/me')
      const userData = meRes.data.data

      setSession({ token, user: userData })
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
