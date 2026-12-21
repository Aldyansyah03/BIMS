import axios from 'axios'
import { clearSession, getToken, getUser, setStoredUser } from '../utils/authStorage'

const API_BASE =
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.DEV ? 'http://127.0.0.1:8000/api' : 'https://api.bims.biz.id/api')

const api = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    'ngrok-skip-browser-warning': 'true',
  },
})

// Setiap request, otomatis sisipkan token dan preferensi bahasa kalau ada
api.interceptors.request.use((config) => {
  const token = getToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  const savedLang = localStorage.getItem('bims_lang') || 'id'
  config.headers['Accept-Language'] = savedLang
  return config
})

// Kalau BE return 401, otomatis logout (kecuali di halaman registrasi / login)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const hadToken = Boolean(getToken())
      clearSession()
      if (
        typeof window !== 'undefined' &&
        !window.location.pathname.startsWith('/register') &&
        !window.location.pathname.startsWith('/login') &&
        !window.location.pathname.startsWith('/forgot-password') &&
        !window.location.pathname.startsWith('/reset-password') &&
        !window.location.pathname.startsWith('/verify-email')
      ) {
        window.location.href = hadToken ? '/login?reason=session_ended' : '/login'
      }
    }
    if (
      error.response?.status === 403 &&
      error.response?.data?.status_code === 'TENANT_RESTRICTED' &&
      typeof window !== 'undefined' &&
      !window.location.pathname.startsWith('/workspace-status') &&
      !window.location.pathname.startsWith('/login')
    ) {
      try {
        const parsed = getUser()
        if (parsed?.tenant) {
          parsed.tenant.status = error.response?.data?.tenant_status || 'nonaktif'
          setStoredUser(parsed)
        }
      } catch { /* ignore */ }
      window.location.href = '/workspace-status'
    }
    return Promise.reject(error)
  }
)

// Resolusi URL gambar/logo (Supabase Storage / local storage / relative path)
export const getImageUrl = (path) => {
  if (!path) return null
  if (typeof path !== 'string') return path

  // Jika URL mengarah ke localhost/127.0.0.1 lama, bersihkan agar mengarah ke host yang benar
  if (path.includes('localhost:8000') || path.includes('127.0.0.1:8000')) {
    path = path.replace(/^https?:\/\/(localhost|127\.0\.0\.1):8000/, '')
  }

  if (
    path.startsWith('http://') ||
    path.startsWith('https://') ||
    path.startsWith('blob:') ||
    path.startsWith('data:')
  ) {
    return path
  }
  const apiBase = API_BASE
  const backendBase = apiBase.replace(/\/api\/?$/, '')
  let cleanPath = path.startsWith('/') ? path : `/${path}`
  if (!cleanPath.startsWith('/storage/')) {
    cleanPath = `/storage${cleanPath}`
  }
  return `${backendBase}${cleanPath}`
}

export default api
