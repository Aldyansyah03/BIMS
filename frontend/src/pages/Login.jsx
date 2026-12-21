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
    headline: 'Learn Easier,\nAchieve More',
    sub: 'A modern LMS platform to support the teaching and learning process at your bimbel.',
    title: 'Log in',
    formSub: 'Use the account created by your bimbel admin.',
    email: 'Email', emailPh: 'name@bimbel.id',
    password: 'Password',
    forgot: 'Forgot password?',
    showPwd: 'Show password', hidePwd: 'Hide password',
    checking: 'Checking…', submit: 'Log in',
    runningBimbel: 'Running a bimbel?',
    registerLink: 'Register it on BIMS',
    openWsStatus: 'Open Workspace Status Page →',
    devLabel: 'Dev · preview as',
    studentRole: 'Student',
  },
  id: {
    headline: 'Belajar Lebih Mudah,\nCapai Masa Depan Lebih Baik',
    sub: 'Platform LMS modern untuk mendukung proses belajar mengajar di bimbel Anda.',
    title: 'Masuk',
    formSub: 'Gunakan akun yang dibuat oleh admin bimbel Anda.',
    email: 'Email', emailPh: 'nama@bimbel.id',
    password: 'Kata sandi',
    forgot: 'Lupa kata sandi?',
    showPwd: 'Tampilkan kata sandi', hidePwd: 'Sembunyikan kata sandi',
    checking: 'Memeriksa…', submit: 'Masuk',
    runningBimbel: 'Mengelola bimbel?',
    registerLink: 'Daftarkan di BIMS',
    openWsStatus: 'Buka Halaman Status Ruang Kerja →',
    devLabel: 'Dev · lihat sebagai',
    studentRole: 'Siswa',
  },
}

export default function Login() {
  const { login } = useAuth()
  const { lang, setLang } = useLang()
  const t = TEXT[lang]
  const navigate = useNavigate()
  const location = useLocation()

  const devUsers = [
    { label: 'Super Admin',  email: 'superadmin@bims.com' },
    { label: 'Admin Bimbel', email: 'admin@geya.com' },
    { label: 'Tutor',        email: 'tutor@geya.com' },
    { label: t.studentRole,  email: 'siswa@geya.com' },
  ]

  const [email,       setEmail]       = useState(location.state?.email || '')
  const [password,    setPassword]    = useState('')
  const [showPwd,     setShowPwd]     = useState(false)
  const [successMsg,  setSuccessMsg]  = useState(location.state?.resetSuccess || '')
  const [error,       setError]       = useState('')
  const [errorCode,   setErrorCode]   = useState(null)
  const [loading,     setLoading]     = useState(false)

  // Pesan saat diteruskan ke sini karena sesi berakhir / dilanjutkan di tab atau browser lain
  const reason = new URLSearchParams(location.search).get('reason')
  const sessionNotice = (reason === 'new_session' || reason === 'session_ended')
    ? (lang === 'id'
        ? 'Sesi Anda telah berakhir atau dilanjutkan di browser/tab lain. Silakan masuk kembali.'
        : 'Your session has ended or continued in another browser/tab. Please log in again.')
    : ''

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
      const subStatus = (user.tenant?.latest_subscription?.status || '').toLowerCase()
      const endDate = user.tenant?.latest_subscription?.end_date
      const isEndDatePast = endDate ? new Date(endDate).setHours(23, 59, 59, 999) < Date.now() : false
      if (
        user.role !== 'super_admin' &&
        (
          status === 'menunggu' || status === 'pending' ||
          status === 'nonaktif' || status === 'expired' || status === 'kedaluwarsa' ||
          subStatus === 'kedaluwarsa' || subStatus === 'expired' || isEndDatePast
        )
      ) {
        navigate('/workspace-status', { replace: true })
        return
      }
      if (user.role === 'admin_bimbel') {
        const slug = user.tenant?.slug || (user.tenant?.name ? user.tenant.name.toLowerCase().replace(/\s+/g, '-') : '')
        navigate(slug ? `/${slug}/admin/dashboard` : '/admin/dashboard', { replace: true })
        return
      }
      navigate(ROLE_REDIRECT[user.role] || '/student', { replace: true })
    } catch (err) {
      setError(err.message || 'Login gagal. Coba lagi.')
      setErrorCode(err.statusCode || null)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="min-h-screen relative overflow-hidden flex flex-col font-['Plus_Jakarta_Sans',system-ui,sans-serif] bg-white"
    >

      {/* ── Ornamen batik kanan atas ── */}
      <img
        src="/ornamen_batik_kanan_atas.png"
        alt=""
        aria-hidden="true"
        className="pointer-events-none select-none absolute top-0 right-0 w-[380px] lg:w-[460px] opacity-90"
        style={{ zIndex: 0 }}
      />

      {/* ── Ornamen batik kiri bawah ── */}
      <img
        src="/ornamen_batik_kiri_bawah.png"
        alt=""
        aria-hidden="true"
        className="pointer-events-none select-none absolute bottom-0 left-0 w-[380px] lg:w-[460px] opacity-90"
        style={{ zIndex: 0 }}
      />

      {/* ── Language toggle kanan atas ── */}
      <div className="relative z-10 flex justify-end px-8 pt-6">
        <div className="flex gap-0.5 p-[3px] rounded-full bg-white/70 backdrop-blur-sm border border-white/80 shadow-sm">
          <button
            type="button"
            onClick={() => setLang('en')}
            aria-pressed={lang === 'en'}
            className={`h-8 px-4 rounded-full text-[13px] font-bold border-0 cursor-pointer transition-all ${
              lang === 'en' ? 'bg-[#1565C0] text-white shadow-sm' : 'bg-transparent text-[#374151]'
            }`}
          >EN</button>
          <button
            type="button"
            onClick={() => setLang('id')}
            aria-pressed={lang === 'id'}
            className={`h-8 px-4 rounded-full text-[13px] font-bold border-0 cursor-pointer transition-all ${
              lang === 'id' ? 'bg-[#1565C0] text-white shadow-sm' : 'bg-transparent text-[#374151]'
            }`}
          >ID</button>
        </div>
      </div>

      {/* ── Main content ── */}
      <div className="relative z-10 flex-1 flex items-center justify-center px-6 py-8">
        <div className="w-full max-w-[960px] flex flex-col lg:flex-row items-center gap-10 lg:gap-16">

          {/* ── KIRI: branding + ilustrasi ── */}
          <div className="flex-1 flex flex-col items-start gap-5 lg:pb-8">

            {/* Logo — klik kembali ke landing */}
            <Link to="/" className="no-underline flex-none">
              <img
                src="/logo_bims_lengkap.png"
                alt="BIMS — LMS untuk Bimbel"
                className="h-14 w-auto object-contain hover:opacity-80 transition-opacity"
              />
            </Link>

            {/* Headline */}
            <div className="flex flex-col gap-2">
              <h1 className="m-0 text-[32px] lg:text-[38px] font-extrabold text-[#1E3A8A] leading-tight whitespace-pre-line">
                {t.headline}
              </h1>
              <p className="m-0 text-[15px] text-[#4B6CB7] leading-relaxed max-w-[320px]">
                {t.sub}
              </p>
            </div>

            {/* Ilustrasi edukasi */}
            <img
              src="/ilustrasi_edukasi_buku_topi_laptop.png"
              alt=""
              aria-hidden="true"
              className="w-full max-w-[380px] object-contain mt-2 drop-shadow-lg"
            />
          </div>

          {/* ── KANAN: form card ── */}
          <div className="w-full lg:w-[400px] flex-none">
            <div className="bg-white rounded-3xl shadow-[0_8px_40px_rgba(21,101,192,.13)] p-8 flex flex-col gap-5">

              {/* Form header */}
              <div className="flex flex-col gap-1">
                <h2 className="m-0 text-[28px] font-extrabold text-[#111827]">{t.title}</h2>
                <p className="m-0 text-[14px] text-[#6B7280]">{t.formSub}</p>
              </div>

              {/* Success */}
              {successMsg && (
                <div role="status" className="px-4 py-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] text-sm font-semibold flex items-start gap-2">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="flex-none mt-0.5">
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                  <span>{translateNotif(successMsg, lang)}</span>
                </div>
              )}

              {/* Session ended / kicked notice */}
              {sessionNotice && !error && (
                <div role="alert" className="px-4 py-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-sm font-semibold flex items-start gap-2">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="flex-none mt-0.5">
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" y1="8" x2="12" y2="12" />
                    <line x1="12" y1="16" x2="12.01" y2="16" />
                  </svg>
                  <span>{sessionNotice}</span>
                </div>
              )}

              {/* Error */}
              {error && (
                <div role="alert" className={`px-4 py-3 rounded-xl border text-sm font-semibold flex flex-col gap-1.5 ${
                  errorCode === 'TENANT_PENDING'
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-red-50 border-red-200 text-red-700'
                }`}>
                  <div className="flex items-start gap-2">
                    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" className="flex-none mt-0.5">
                      <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z M12 9v4 M12 17h.01" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <span>{translateNotif(error, lang)}</span>
                  </div>
                  {errorCode === 'TENANT_PENDING' && (
                    <Link to="/workspace-status" className="text-xs font-bold text-[#1565C0] underline hover:text-[#1255A8] ml-6">
                      {t.openWsStatus}
                    </Link>
                  )}
                </div>
              )}

              {/* Form */}
              <form onSubmit={handleSubmit} className="flex flex-col gap-4">

                {/* Email */}
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="email" className="text-[13px] font-bold text-[#374151]">{t.email}</label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9CA3AF]">
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <rect width="20" height="16" x="2" y="4" rx="2" />
                        <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                      </svg>
                    </span>
                    <input
                      id="email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={t.emailPh}
                      autoComplete="email"
                      className="w-full h-12 pl-10 pr-4 rounded-xl border border-[#D1D5DB] text-[14px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#1565C0] focus:ring-2 focus:ring-[#1565C0]/10 transition bg-white"
                    />
                  </div>
                </div>

                {/* Password */}
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <label htmlFor="password" className="text-[13px] font-bold text-[#374151]">{t.password}</label>
                    <Link
                      to="/forgot-password"
                      state={email ? { email } : undefined}
                      className="text-[12px] font-semibold text-[#1565C0] no-underline hover:underline"
                    >
                      {t.forgot}
                    </Link>
                  </div>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9CA3AF]">
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                      </svg>
                    </span>
                    <input
                      id="password"
                      type={showPwd ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      autoComplete="current-password"
                      className="w-full h-12 pl-10 pr-11 rounded-xl border border-[#D1D5DB] text-[14px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#1565C0] focus:ring-2 focus:ring-[#1565C0]/10 transition bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwd((v) => !v)}
                      aria-label={showPwd ? t.hidePwd : t.showPwd}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#9CA3AF] hover:text-[#374151] bg-transparent border-0 cursor-pointer transition-colors"
                    >
                      {showPwd ? (
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                          <line x1="1" y1="1" x2="23" y2="23" />
                        </svg>
                      ) : (
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      )}
                    </button>
                  </div>
                </div>

                {/* Submit */}
                <button
                  type="submit"
                  disabled={loading}
                  className="h-12 rounded-xl bg-[#1565C0] text-white font-extrabold text-[15px] hover:bg-[#1255A8] active:bg-[#0D47A1] transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer border-0 mt-1 shadow-[0_4px_14px_rgba(21,101,192,.30)]"
                >
                  {loading ? t.checking : t.submit}
                </button>
              </form>

              {/* Register link */}
              <p className="m-0 text-center text-[13px] text-[#6B7280]">
                {t.runningBimbel}{' '}
                <Link to="/register" className="font-bold text-[#1565C0] no-underline hover:underline">
                  {t.registerLink}
                </Link>
              </p>

              {/* Dev quick-fill — hanya tampil di development */}
              {import.meta.env.DEV && (
                <details className="border-t border-[#F3F4F6] pt-4">
                  <summary className="text-[11px] font-bold text-[#9CA3AF] uppercase tracking-wide cursor-pointer select-none">
                    {t.devLabel}
                  </summary>
                  <div className="grid grid-cols-2 gap-2 mt-3">
                    {devUsers.map((u) => (
                      <button
                        key={u.email}
                        type="button"
                        onClick={() => { setEmail(u.email); setPassword('password123') }}
                        className="text-left px-3 py-2 rounded-lg border border-[#E5E7EB] text-[12px] font-semibold text-[#374151] hover:border-[#1565C0] hover:text-[#1565C0] transition-colors bg-transparent cursor-pointer"
                      >
                        {u.label}
                      </button>
                    ))}
                  </div>
                </details>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ── Gelombang biru footer ── */}
      <div className="relative z-10 w-full overflow-hidden leading-none" style={{ marginTop: 'auto' }}>
        <img
          src="/gelombang_biru_footer.png"
          alt=""
          aria-hidden="true"
          className="w-full object-cover object-top"
          style={{ maxHeight: '90px', display: 'block' }}
        />
      </div>

    </div>
  )
}
