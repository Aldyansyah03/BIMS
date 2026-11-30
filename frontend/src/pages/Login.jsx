import { useState } from 'react'
import { useNavigate, useLocation, Link } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { useLang } from '../hooks/useLang'
import { translateNotif } from '../utils/i18n'

const ROLE_REDIRECT = {
  super_admin: '/super-admin',
  admin_bimbel: '/admin/dashboard',
  tutor: '/tutor',
  student: '/student',
  siswa: '/student',
}

const TEXT = {
  en: {
    sideTitle: 'Welcome back to your classroom.',
    sideSub: 'Admins, tutors and students all sign in here. You will land on the view for your role.',
    devLabel: 'Dev · preview as',
    studentRole: 'Student',
    title: 'Log in',
    sub: 'Use the account created by your bimbel admin.',
    openWsStatus: 'Open Workspace Status Page →',
    email: 'Email',
    emailPh: 'name@bimbel.id',
    password: 'Password',
    forgot: 'Forgot password?',
    showPwd: 'Show password',
    hidePwd: 'Hide password',
    checking: 'Checking account...',
    submit: 'Log in',
    runningBimbel: 'Running a bimbel?',
    registerLink: 'Register it on BIMS',
  },
  id: {
    sideTitle: 'Selamat datang kembali di ruang kelas Anda.',
    sideSub: 'Admin, tutor, dan siswa masuk dari sini. Anda akan langsung diarahkan ke tampilan sesuai peran.',
    devLabel: 'Dev · lihat sebagai',
    studentRole: 'Siswa',
    title: 'Masuk',
    sub: 'Gunakan akun yang dibuat oleh admin bimbel Anda.',
    openWsStatus: 'Buka Halaman Status Ruang Kerja →',
    email: 'Email',
    emailPh: 'nama@bimbel.id',
    password: 'Kata sandi',
    forgot: 'Lupa kata sandi?',
    showPwd: 'Tampilkan kata sandi',
    hidePwd: 'Sembunyikan kata sandi',
    checking: 'Memeriksa akun...',
    submit: 'Masuk',
    runningBimbel: 'Mengelola bimbel?',
    registerLink: 'Daftarkan di BIMS',
  },
}

const btnOn = 'h-8 min-w-[40px] px-3 rounded-full bg-[#0D47A1] text-white text-sm font-bold border-0 cursor-pointer transition-all'
const btnOff = 'h-8 min-w-[40px] px-3 rounded-full bg-transparent text-[#1F2937] text-sm font-bold border-0 cursor-pointer transition-all'

export default function Login() {
  const { login } = useAuth()
  const { lang, setLang } = useLang()
  const t = TEXT[lang]
  const navigate = useNavigate()
  const location = useLocation()

  const devUsers = [
    { label: 'Super Admin', email: 'superadmin@bims.com' },
    { label: 'Admin Bimbel', email: 'admin@geya.com' },
    { label: 'Tutor', email: 'tutor@geya.com' },
    { label: t.studentRole, email: 'siswa@geya.com' },
  ]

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
            {t.sideTitle}
          </h1>
          <p className="text-[#93C5FD] text-lg">
            {t.sideSub}
          </p>
        </div>

        {/* Dev quick login */}
        <div className="flex flex-col gap-2">
          <span className="text-xs font-bold tracking-widest uppercase text-[#93C5FD]">
            {t.devLabel}
          </span>
          <div className="grid grid-cols-2 gap-2">
            {devUsers.map((u) => (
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

        {/* Mobile: header — logo kiri + toggle bahasa + batik kanan */}
        <div className="md:hidden w-full flex items-center justify-between overflow-hidden">
          <div className="pl-6 pr-2 py-4 flex-none flex items-center gap-3">
            <Link to="/" className="no-underline">
              <img src="/logo.png" alt="BIMS" className="h-10 w-auto object-contain" />
            </Link>
            <div role="group" aria-label="Language / Bahasa" className="flex gap-0.5 p-[3px] border border-[#E6E6EA] rounded-full items-center bg-[#F3F6FA]">
              <button type="button" onClick={() => setLang('en')} aria-pressed={lang === 'en'} className={lang === 'en' ? btnOn : btnOff}>EN</button>
              <button type="button" onClick={() => setLang('id')} aria-pressed={lang === 'id'} className={lang === 'id' ? btnOn : btnOff}>ID</button>
            </div>
          </div>
          <div className="flex-none w-28 h-20 overflow-hidden">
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

        {/* Desktop top-right language toggle */}
        <div className="hidden md:flex justify-end px-8 pt-6">
          <div role="group" aria-label="Language / Bahasa" className="flex gap-0.5 p-[3px] border border-[#E6E6EA] rounded-full items-center bg-[#F3F6FA]">
            <button type="button" onClick={() => setLang('en')} aria-pressed={lang === 'en'} className={lang === 'en' ? btnOn : btnOff}>EN</button>
            <button type="button" onClick={() => setLang('id')} aria-pressed={lang === 'id'} className={lang === 'id' ? btnOn : btnOff}>ID</button>
          </div>
        </div>

        {/* Form */}
        <div className="flex-1 flex items-center justify-center p-6">
          <form onSubmit={handleSubmit} className="w-full max-w-sm flex flex-col gap-5">
            <div className="flex flex-col gap-1">
              <h2 className="text-3xl font-extrabold text-[#1F2937]">{t.title}</h2>
              <p className="text-[#4A4A55] text-sm">{t.sub}</p>
            </div>

            {successMsg && (
              <div role="status" className="px-4 py-3.5 rounded-xl border bg-[#E8F5E9] border-[#A5D6A7] text-[#1E6B3A] text-sm font-semibold flex items-start gap-2">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="flex-none mt-0.5">
                  <path d="M20 6 9 17l-5-5" />
                </svg>
                <span>{translateNotif(successMsg, lang)}</span>
              </div>
            )}

            {error && (
              <div role="alert" className={`px-4 py-3.5 rounded-xl border text-sm font-semibold flex flex-col gap-2 ${
                errorCode === 'TENANT_PENDING'
                  ? 'bg-amber-50 border-amber-200 text-amber-900'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}>
                <div className="flex items-start gap-2">
                  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="flex-none mt-0.5">
                    <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z M12 9v4 M12 17h.01" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <span>{translateNotif(error, lang)}</span>
                </div>
                {errorCode === 'TENANT_PENDING' && (
                  <Link
                    to="/workspace-status"
                    className="inline-flex items-center text-xs font-bold text-[#0D47A1] underline hover:text-[#0a3880]"
                  >
                    {t.openWsStatus}
                  </Link>
                )}
              </div>
            )}

            <div className="flex flex-col gap-2">
              <label htmlFor="email" className="text-sm font-bold text-[#1F2937]">{t.email}</label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.emailPh}
                autoComplete="email"
                className="h-12 px-4 rounded-xl border border-[#C7C7CF] text-sm focus:outline-none focus:border-[#0D47A1] transition"
              />
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="password" className="text-sm font-bold text-[#1F2937]">{t.password}</label>
                <Link
                  to="/forgot-password"
                  state={email ? { email } : undefined}
                  className="text-xs font-bold text-[#0D47A1] no-underline hover:underline"
                >
                  {t.forgot}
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
                  aria-label={showPassword ? t.hidePwd : t.showPwd}
                  title={showPassword ? t.hidePwd : t.showPwd}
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
              {loading ? t.checking : t.submit}
            </button>

            <p className="text-center text-sm text-[#4A4A55]">
              {t.runningBimbel}{' '}
              <Link to="/register" className="font-bold text-[#0D47A1] no-underline hover:underline">
                {t.registerLink}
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
