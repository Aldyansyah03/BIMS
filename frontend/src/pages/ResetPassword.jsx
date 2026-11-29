import { useState, useEffect } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import api from '../services/api'

function EyeIcon({ open }) {
  if (open) {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
        <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
        <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
        <line x1="1" y1="1" x2="23" y2="23" />
      </svg>
    )
  }
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

export default function ResetPassword() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const token = searchParams.get('token') || ''
  const email = searchParams.get('email') || ''
  const hasValidParams = Boolean(token.trim() && email.trim())

  const [password, setPassword] = useState('')
  const [passwordConfirmation, setPasswordConfirmation] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [tokenInvalid, setTokenInvalid] = useState(false)
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    if (!success) return undefined
    const timer = setTimeout(() => {
      navigate('/login', {
        replace: true,
        state: {
          email,
          resetSuccess: 'Kata sandi berhasil diperbarui! Silakan masuk menggunakan kata sandi baru Anda.',
        },
      })
    }, 2000)
    return () => clearTimeout(timer)
  }, [success, navigate, email])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setTokenInvalid(false)

    if (!password) {
      setError('Kata sandi baru wajib diisi.')
      return
    }
    if (password.length < 6) {
      setError('Kata sandi baru minimal 6 karakter.')
      return
    }
    if (password !== passwordConfirmation) {
      setError('Konfirmasi kata sandi tidak cocok.')
      return
    }

    setLoading(true)
    try {
      const res = await api.post('/reset-password', {
        token: token.trim(),
        email: email.trim(),
        password,
        password_confirmation: passwordConfirmation,
      })

      if (res.data?.success) {
        setSuccess(true)
      } else {
        setError(res.data?.message || 'Gagal memperbarui kata sandi.')
      }
    } catch (err) {
      const status = err.response?.status
      const resp = err.response?.data
      if (status === 400) {
        setTokenInvalid(true)
      }
      if (resp?.errors) {
        const firstKey = Object.keys(resp.errors)[0]
        setError(resp.errors[firstKey][0])
      } else {
        setError(resp?.message || 'Terjadi kesalahan saat mengatur ulang kata sandi.')
      }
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
            Atur kata sandi baru untuk akun Anda.
          </h1>
          <p className="text-[#93C5FD] text-lg">
            Gunakan kombinasi kata sandi yang kuat dan mudah Anda ingat agar akun tetap terlindungi.
          </p>
        </div>

        <div className="p-4 rounded-xl border border-white/20 bg-white/10 text-sm text-[#DBEAFE] leading-relaxed">
          Setelah kata sandi berhasil diperbarui, sesi lama pada perangkat lain akan otomatis diakhiri demi keamanan.
        </div>
      </aside>

      {/* Sisi kanan — form */}
      <main className="flex-1 flex flex-col bg-white min-h-screen">
        {/* Mobile: header */}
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

        <div className="md:hidden border-b border-[#E6E6EA]" />

        {/* Content */}
        <div className="flex-1 flex items-center justify-center p-6">
          {!hasValidParams ? (
            <div className="w-full max-w-sm flex flex-col items-center text-center gap-4">
              <div className="w-14 h-14 rounded-full bg-red-50 text-red-600 flex items-center justify-center text-2xl font-bold">
                ✕
              </div>
              <h2 className="text-2xl font-extrabold text-[#1F2937]">Tautan Tidak Valid</h2>
              <p className="text-sm text-[#4A4A55] leading-relaxed">
                Tautan pengaturan ulang kata sandi tidak lengkap atau rusak. Pastikan Anda membuka tautan langsung dari email yang dikirimkan oleh BIMS.
              </p>
              <Link
                to="/forgot-password"
                className="w-full h-12 rounded-xl bg-[#0D47A1] hover:bg-[#0a3880] text-white font-bold text-sm flex items-center justify-center no-underline transition mt-1"
              >
                Minta Tautan Reset Baru
              </Link>
              <Link to="/login" className="text-sm font-bold text-[#0D47A1] no-underline hover:underline">
                ← Kembali ke halaman masuk
              </Link>
            </div>
          ) : success ? (
            <div className="w-full max-w-sm flex flex-col items-center text-center gap-4">
              <div className="w-16 h-16 rounded-full bg-[#E8F5E9] text-[#1E6B3A] flex items-center justify-center text-3xl font-bold shadow-xs">
                ✓
              </div>
              <h2 className="text-2xl font-extrabold text-[#1E6B3A]">Kata Sandi Diperbarui!</h2>
              <p className="text-sm text-[#4A4A55] leading-relaxed">
                Kata sandi akun Anda berhasil diubah. Anda akan diarahkan otomatis ke halaman masuk...
              </p>
              <Link
                to="/login"
                state={{
                  email,
                  resetSuccess: 'Kata sandi berhasil diperbarui! Silakan masuk menggunakan kata sandi baru Anda.',
                }}
                className="w-full h-12 rounded-xl bg-[#0D47A1] hover:bg-[#0a3880] text-white font-bold text-sm flex items-center justify-center no-underline transition mt-2"
              >
                Masuk Sekarang →
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="w-full max-w-sm flex flex-col gap-5">
              <div className="flex flex-col gap-1.5">
                <h2 className="text-3xl font-extrabold text-[#1F2937]">Buat Kata Sandi Baru</h2>
                <p className="text-[#4A4A55] text-sm">
                  Mengatur ulang kata sandi untuk akun{' '}
                  <strong className="text-[#0D47A1] break-all">{email}</strong>
                </p>
              </div>

              {error && (
                <div className="px-4 py-3.5 rounded-xl border bg-red-50 border-red-200 text-red-700 text-sm font-semibold flex flex-col gap-2">
                  <div className="flex items-start gap-2">
                    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="flex-none mt-0.5">
                      <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z M12 9v4 M12 17h.01" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <span>{error}</span>
                  </div>
                  {tokenInvalid && (
                    <Link
                      to="/forgot-password"
                      state={{ email }}
                      className="inline-flex items-center text-xs font-bold text-[#0D47A1] underline hover:text-[#0a3880]"
                    >
                      Minta tautan pengaturan ulang baru →
                    </Link>
                  )}
                </div>
              )}

              <div className="flex flex-col gap-2">
                <label htmlFor="new-password" className="text-sm font-bold text-[#1F2937]">
                  Kata Sandi Baru
                </label>
                <div className="relative">
                  <input
                    id="new-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    autoComplete="new-password"
                    className="w-full h-12 pl-4 pr-12 rounded-xl border border-[#C7C7CF] text-sm focus:outline-none focus:border-[#0D47A1] transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi baru' : 'Tampilkan kata sandi baru'}
                    title={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-[#5F6368] hover:text-[#0D47A1] hover:bg-[#F3F6FA] transition cursor-pointer bg-transparent border-0 flex items-center justify-center"
                  >
                    <EyeIcon open={showPassword} />
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <label htmlFor="confirm-password" className="text-sm font-bold text-[#1F2937]">
                  Konfirmasi Kata Sandi Baru
                </label>
                <div className="relative">
                  <input
                    id="confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={passwordConfirmation}
                    onChange={(e) => setPasswordConfirmation(e.target.value)}
                    placeholder="Ulangi kata sandi baru"
                    autoComplete="new-password"
                    className="w-full h-12 pl-4 pr-12 rounded-xl border border-[#C7C7CF] text-sm focus:outline-none focus:border-[#0D47A1] transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={showConfirmPassword ? 'Sembunyikan konfirmasi kata sandi' : 'Tampilkan konfirmasi kata sandi'}
                    title={showConfirmPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-[#5F6368] hover:text-[#0D47A1] hover:bg-[#F3F6FA] transition cursor-pointer bg-transparent border-0 flex items-center justify-center"
                  >
                    <EyeIcon open={showConfirmPassword} />
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="h-12 rounded-xl bg-[#0D47A1] text-white font-bold text-base disabled:opacity-60 disabled:cursor-not-allowed hover:bg-[#0a3880] transition cursor-pointer"
              >
                {loading ? 'Menyimpan kata sandi...' : 'Simpan Kata Sandi Baru'}
              </button>

              <p className="text-center text-sm text-[#4A4A55]">
                Ingat kata sandi Anda?{' '}
                <Link to="/login" className="font-bold text-[#0D47A1] no-underline hover:underline">
                  Kembali masuk
                </Link>
              </p>
            </form>
          )}
        </div>

        {/* Mobile: footer */}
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
