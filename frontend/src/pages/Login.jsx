import { useState } from 'react'
import { useNavigate, useLocation, Link } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'

const ROLE_REDIRECT = {
  super_admin: '/super-admin',
  admin_bimbel: '/admin/dashboard',
  tutor: '/tutor',
  student: '/student',
}

const DEV_USERS = [
  { label: 'Super Admin', email: 'superadmin@bims.com' },
  { label: 'Admin Bimbel', email: 'admin@geya.com' },
  { label: 'Tutor', email: 'tutor@geya.com' },
  { label: 'Siswa', email: 'siswa@geya.com' },
]

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [email, setEmail] = useState(location.state?.email || '')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [successMsg, setSuccessMsg] = useState(location.state?.resetSuccess || '')
  const [error, setError] = useState('')
  const [errorCode, setErrorCode] = useState(null)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setErrorCode(null)
    setSuccessMsg('')
    if (!email || !password) {
      setError('Masukkan email dan kata sandi.')
      return
    }
    setLoading(true)
    try {
      const user = await login(email, password)
      const status = (user.tenant?.status || user.workspace_status || '').toLowerCase()
      if (user.role !== 'super_admin' && (status === 'menunggu' || status === 'pending')) {
        navigate('/workspace-status', { replace: true })
        return
      }
      if (user.role === 'admin_bimbel') {
        const slug = user.tenant?.slug || (user.tenant?.name ? user.tenant.name.toLowerCase().replace(/\s+/g, '-') : '')
        navigate(slug ? `/${slug}/admin/dashboard` : '/admin/dashboard', { replace: true })
        return
      }
      const redirect = ROLE_REDIRECT[user.role] || '/student'
      navigate(redirect, { replace: true })
    } catch (err) {
      setError(err.message || 'Login gagal. Coba lagi.')
      setErrorCode(err.statusCode || null)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex font-['Plus_Jakarta_Sans',system-ui,sans-serif]">

      {/* Sisi kiri — desktop only */}
      <aside className="flex-1 bg-[#0D47A1] text-white p-10 flex-col gap-10 hidden md:flex">
        <Link to="/" className="no-underline">
          <img src="/logo.png" alt="BIMS" className="h-12 w-auto object-contain" />
        </Link>

        <div className="mt-auto flex flex-col gap-4">
          <h1 className="text-4xl font-extrabold leading-tight">
            Selamat datang kembali di ruang kelas Anda.
          </h1>
          <p className="text-[#93C5FD] text-lg">
            Admin, tutor, dan siswa masuk dari sini. Anda akan langsung diarahkan ke tampilan sesuai peran.
          </p>
        </div>

        {/* Dev quick login */}
        <div className="flex flex-col gap-2">
          <span className="text-xs font-bold tracking-widest uppercase text-[#93C5FD]">
            Dev · lihat sebagai
          </span>
          <div className="grid grid-cols-2 gap-2">
            {DEV_USERS.map((u) => (
              <button
                key={u.email}
                type="button"
                onClick={() => { setEmail(u.email); setPassword('password123') }}
                className="text-left px-4 py-3 rounded-xl border border-white/30 text-white text-sm font-semibold bg-white/10 hover:bg-white/20 transition cursor-pointer"
              >
                {u.label}
              </button>
            ))}
          </div>
        </div>
      </aside>

      {/* Sisi kanan — form */}
      <main className="flex-1 flex flex-col bg-white min-h-screen">

        {/* Mobile: header — logo kiri + batik kanan */}
        <div className="md:hidden w-full flex items-center justify-between overflow-hidden">
          <div className="px-6 py-4 flex-none">
            <Link to="/" className="no-underline">
              <img src="/logo.png" alt="BIMS" className="h-10 w-auto object-contain" />
            </Link>
          </div>
          <div className="flex-none w-32 h-20 overflow-hidden">
            <img
              src="/bg_login.png"
              alt=""
              aria-hidden="true"
              className="h-40 w-auto object-cover object-right-top ml-auto block"
            />
          </div>
        </div>

        {/* Mobile: divider */}
        <div className="md:hidden border-b border-[#E6E6EA]" />

        {/* Form */}
        <div className="flex-1 flex items-center justify-center p-6">
          <form onSubmit={handleSubmit} className="w-full max-w-sm flex flex-col gap-5">
            <div className="flex flex-col gap-1">
              <h2 className="text-3xl font-extrabold text-[#1F2937]">Masuk</h2>
              <p className="text-[#4A4A55] text-sm">
                Gunakan akun yang dibuat oleh admin bimbel Anda.
              </p>
            </div>

            {successMsg && (
              <div className="px-4 py-3.5 rounded-xl border bg-[#E8F5E9] border-[#A5D6A7] text-[#1E6B3A] text-sm font-semibold flex items-start gap-2">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="flex-none mt-0.5">
                  <path d="M20 6 9 17l-5-5" />
                </svg>
                <span>{successMsg}</span>
              </div>
            )}

            {error && (
              <div className={`px-4 py-3.5 rounded-xl border text-sm font-semibold flex flex-col gap-2 ${
                errorCode === 'TENANT_PENDING'
                  ? 'bg-amber-50 border-amber-200 text-amber-900'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}>
                <div className="flex items-start gap-2">
                  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="flex-none mt-0.5">
                    <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z M12 9v4 M12 17h.01" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <span>{error}</span>
                </div>
                {errorCode === 'TENANT_PENDING' && (
                  <Link
                    to="/workspace-status"
                    className="inline-flex items-center text-xs font-bold text-[#0D47A1] underline hover:text-[#0a3880]"
                  >
                    Buka Halaman Status Ruang Kerja →
                  </Link>
                )}
              </div>
            )}

            <div className="flex flex-col gap-2">
              <label htmlFor="email" className="text-sm font-bold text-[#1F2937]">Email</label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@bimbel.id"
                autoComplete="email"
                className="h-12 px-4 rounded-xl border border-[#C7C7CF] text-sm focus:outline-none focus:border-[#0D47A1] transition"
              />
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="password" className="text-sm font-bold text-[#1F2937]">Kata sandi</label>
                <Link
                  to="/forgot-password"
                  state={email ? { email } : undefined}
                  className="text-xs font-bold text-[#0D47A1] no-underline hover:underline"
                >
                  Lupa kata sandi?
                </Link>
              </div>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  className="w-full h-12 pl-4 pr-12 rounded-xl border border-[#C7C7CF] text-sm focus:outline-none focus:border-[#0D47A1] transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  title={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-[#5F6368] hover:text-[#0D47A1] hover:bg-[#F3F6FA] transition cursor-pointer bg-transparent border-0 flex items-center justify-center"
                >
                  {showPassword ? (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                      <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                      <line x1="1" y1="1" x2="23" y2="23" />
                    </svg>
                  ) : (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="h-12 rounded-xl bg-[#0D47A1] text-white font-bold text-base disabled:opacity-60 disabled:cursor-not-allowed hover:bg-[#0a3880] transition cursor-pointer"
            >
              {loading ? 'Memeriksa akun...' : 'Masuk'}
            </button>

            <p className="text-center text-sm text-[#4A4A55]">
              Mengelola bimbel?{' '}
              <Link to="/register" className="font-bold text-[#0D47A1] no-underline hover:underline">
                Daftarkan di BIMS
              </Link>
            </p>
          </form>
        </div>

        {/* Mobile: footer — toga+buku */}
        <div className="md:hidden w-full overflow-hidden">
          <img
            src="/bg_login.png"
            alt=""
            aria-hidden="true"
            className="w-full h-36 object-cover object-bottom"
          />
        </div>

      </main>
    </div>
  )
}
