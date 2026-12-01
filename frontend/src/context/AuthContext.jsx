import { createContext, useState, useEffect } from 'react'
import api from '../services/api'

export const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('user')
      return saved ? JSON.parse(saved) : null
    } catch {
      return null
    }
  })
  const [loading, setLoading] = useState(true)

  // Validasi token saat app pertama dibuka
  useEffect(() => {
    const savedToken = localStorage.getItem('token')
    if (savedToken) {
      api.get('/me')
        .then((res) => {
          if (res.data.success) {
            const userData = res.data.data
            setUser(userData)
            localStorage.setItem('user', JSON.stringify(userData))
          } else {
            localStorage.removeItem('token')
            localStorage.removeItem('user')
          }
        })
        .catch(() => {
          localStorage.removeItem('token')
          localStorage.removeItem('user')
        })
        .finally(() => setLoading(false))
    } else {
      setLoading(false)
    }
  }, [])

  // Polling /me setiap 30 detik & saat tab kembali aktif — deteksi token dicabut (nonaktif / ganti password / hapus akun)
  useEffect(() => {
    const token = localStorage.getItem('token')
    if (!token || !user) return

    let isChecking = false
    const verifySession = () => {
      const currentToken = localStorage.getItem('token')
      if (!currentToken || isChecking) return
      isChecking = true

      api.get('/me')
        .then((res) => {
          if (res.data.success) {
            const userData = res.data.data
            setUser(userData)
            localStorage.setItem('user', JSON.stringify(userData))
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
        verifySession()
      }
    }

    const interval = setInterval(verifySession, 30_000)
    window.addEventListener('focus', verifySession)
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      clearInterval(interval)
      window.removeEventListener('focus', verifySession)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id])

  const login = async (email, password) => {
    try {
      const response = await api.post('/login', { email, password })
      const result = response.data

      if (!result.success) {
        throw new Error(result.message || 'Login gagal.')
      }

      const { token } = result.data

      // Simpan token
      localStorage.setItem('token', token)

      // Fetch /api/me untuk data lengkap (termasuk tenant)
      const meRes = await api.get('/me')
      const userData = meRes.data.data

      localStorage.setItem('user', JSON.stringify(userData))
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
        localStorage.setItem('user', JSON.stringify(userData))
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
    } catch (e) {
      // tetap logout meski API error
    }
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, setUser, refreshUser, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}
