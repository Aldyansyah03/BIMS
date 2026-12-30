import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useLang } from '../hooks/useLang'
import { translateNotif, extractApiError } from '../utils/i18n'
import api from '../services/api'

const TEXT = {
  en: {
    sideTitle: 'Recover access to your classroom safely.',
    sideSub: 'We will send a secure link to your email so you can quickly set a new password.',
    sideNoteA: 'For account security, password reset links expire in ',
    sideNoteStrong: '60 minutes',
    sideNoteB: ' and can only be used once.',
    backLogin: 'Back to login',
    title: 'Forgot Password?',
    sub: 'Enter your BIMS account email address. We will send a link to create a new password.',
    emailLabel: 'Registered Email',
    emailPh: 'name@bimbel.id',
    sending: 'Sending link...',
    sendBtn: 'Send Reset Link',
    noteTitle: 'Note for Students & Tutors:',
    noteBodyA: ' If you do not have access to your account email inbox, please ask your ',
    noteBodyStrong: 'Bimbel Admin',
    noteBodyB: ' to reset your password directly.',
    checkTitle: 'Check Your Email',
    checkSub: 'We have sent a password reset link to:',
    checkHintA: 'Please check your inbox (or Spam folder) and click ',
    checkHintBtn: '"Reset Password"',
    checkHintB: '. The link is valid for 60 minutes.',
    openGmail: 'Open Gmail →',
    resending: 'Sending...',
    resend: 'Resend',
    changeEmail: 'Entered the wrong email? Change email',
    backLoginArrow: '← Back to login',
  },
  id: {
    sideTitle: 'Pulihkan akses ruang kelas Anda dengan aman.',
    sideSub: 'Kami akan mengirimkan tautan khusus ke email Anda agar Anda dapat mengatur ulang kata sandi dengan cepat.',
    sideNoteA: 'Demi keamanan akun, tautan pengaturan ulang kata sandi hanya berlaku selama ',
    sideNoteStrong: '60 menit',
    sideNoteB: ' dan hanya dapat digunakan satu kali.',
    backLogin: 'Kembali ke halaman masuk',
    title: 'Lupa Kata Sandi?',
    sub: 'Masukkan alamat email akun BIMS Anda. Kami akan mengirimkan tautan untuk membuat kata sandi baru.',
    emailLabel: 'Email Terdaftar',
    emailPh: 'nama@bimbel.id',
    sending: 'Mengirim tautan...',
    sendBtn: 'Kirim Tautan Reset',
    noteTitle: 'Catatan untuk Siswa & Tutor:',
    noteBodyA: ' Jika Anda tidak memiliki akses ke kotak masuk email akun Anda, silakan hubungi ',
    noteBodyStrong: 'Admin Bimbel',
    noteBodyB: ' Anda untuk mereset kata sandi secara langsung.',
    checkTitle: 'Periksa Email Anda',
    checkSub: 'Kami telah mengirimkan tautan pengaturan ulang kata sandi ke:',
    checkHintA: 'Silakan periksa kotak masuk (Inbox atau folder Spam) dan klik tombol ',
    checkHintBtn: '"Atur Ulang Kata Sandi"',
    checkHintB: '. Tautan berlaku selama 60 menit.',
    openGmail: 'Buka Gmail →',
    resending: 'Mengirim...',
    resend: 'Kirim Ulang',
    changeEmail: 'Salah memasukkan alamat email? Ganti email',
    backLoginArrow: '← Kembali ke halaman masuk',
  },
}

const btnOn = 'h-8 min-w-[40px] px-3 rounded-full bg-[#0D47A1] text-white text-sm font-bold border-0 cursor-pointer transition-all'
const btnOff = 'h-8 min-w-[40px] px-3 rounded-full bg-transparent text-[#1F2937] text-sm font-bold border-0 cursor-pointer transition-all'

export default function ForgotPassword() {
  const location = useLocation()
  const { lang, setLang } = useLang()
  const t = TEXT[lang]

  const [email, setEmail] = useState(location.state?.email || '')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const [resending, setResending] = useState(false)
  const [resendMsg, setResendMsg] = useState('')
  const [resendError, setResendError] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setResendMsg('')

    const cleanEmail = email.trim()
    if (!cleanEmail) {
      setError('Masukkan alamat email akun Anda.')
      return
    }

    setLoading(true)
    try {
      const res = await api.post('/forgot-password', { email: cleanEmail })
      if (res.data?.success) {
        setEmail(cleanEmail)
        setSent(true)
      } else {
        setError(res.data?.message || 'Gagal mengirim tautan pengaturan ulang kata sandi.')
      }
    } catch (err) {
      setError(extractApiError(err, 'Terjadi kesalahan saat memproses permintaan Anda.'))
    } finally {
      setLoading(false)
    }
  }

  const handleResend = async () => {
    if (!email.trim()) return
    setResending(true)
    setResendMsg('')
    setResendError(false)
    try {
      const res = await api.post('/forgot-password', { email: email.trim() })
      setResendMsg(res.data?.message || 'Tautan pengaturan ulang baru berhasil dikirim ke email Anda.')
    } catch (err) {
      setResendError(true)
      setResendMsg(extractApiError(err, 'Gagal mengirim ulang email. Silakan coba beberapa saat lagi.'))
    } finally {
      setResending(false)
    }
  }

  return (
    <div className="min-h-screen flex font-['Plus_Jakarta_Sans',system-ui,sans-serif]">
      {/* Sisi kiri — desktop only */}
      <aside className="flex-1 bg-[#0D47A1] text-white p-10 flex-col gap-10 hidden md:flex">
        <Link to="/" className="no-underline">
          <img src="/bims-white.svg" alt="BIMS" className="h-12 w-auto object-contain" />
        </Link>

        <div className="mt-auto flex flex-col gap-4">
          <h1 className="text-4xl font-extrabold leading-tight">
            {t.sideTitle}
          </h1>
          <p className="text-[#93C5FD] text-lg">
            {t.sideSub}
          </p>
        </div>

        <div className="p-4 rounded-xl border border-white/20 bg-white/10 text-sm text-[#DBEAFE] leading-relaxed">
          {t.sideNoteA}<strong>{t.sideNoteStrong}</strong>{t.sideNoteB}
        </div>
      </aside>

      {/* Sisi kanan — form */}
      <main className="flex-1 flex flex-col bg-white min-h-screen">
        {/* Mobile: header */}
        <div className="md:hidden w-full flex items-center justify-between overflow-hidden">
          <div className="pl-6 pr-2 py-4 flex-none flex items-center gap-3">
            <Link to="/" className="no-underline">
              <img src="/bims.svg" alt="BIMS" className="h-10 w-auto object-contain" />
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

        <div className="md:hidden border-b border-[#E6E6EA]" />

        {/* Desktop top-right language toggle */}
        <div className="hidden md:flex justify-end px-8 pt-6">
          <div role="group" aria-label="Language / Bahasa" className="flex gap-0.5 p-[3px] border border-[#E6E6EA] rounded-full items-center bg-[#F3F6FA]">
            <button type="button" onClick={() => setLang('en')} aria-pressed={lang === 'en'} className={lang === 'en' ? btnOn : btnOff}>EN</button>
            <button type="button" onClick={() => setLang('id')} aria-pressed={lang === 'id'} className={lang === 'id' ? btnOn : btnOff}>ID</button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 flex items-center justify-center p-6">
          {!sent ? (
            <form onSubmit={handleSubmit} className="w-full max-w-sm flex flex-col gap-5">
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0D47A1] no-underline hover:underline self-start"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M19 12H5 M12 19l-7-7 7-7" />
                </svg>
                {t.backLogin}
              </Link>

              <div className="flex flex-col gap-1">
                <h2 className="text-3xl font-extrabold text-[#1F2937]">{t.title}</h2>
                <p className="text-[#4A4A55] text-sm leading-relaxed">{t.sub}</p>
              </div>

              {error && (
                <div role="alert" className="px-4 py-3.5 rounded-xl border bg-red-50 border-red-200 text-red-700 text-sm font-semibold flex items-start gap-2">
                  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="flex-none mt-0.5">
                    <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z M12 9v4 M12 17h.01" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <span>{translateNotif(error, lang)}</span>
                </div>
              )}

              <div className="flex flex-col gap-2">
                <label htmlFor="forgot-email" className="text-sm font-bold text-[#1F2937]">
                  {t.emailLabel}
                </label>
                <input
                  id="forgot-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t.emailPh}
                  autoComplete="email"
                  className="h-12 px-4 rounded-xl border border-[#C7C7CF] text-sm focus:outline-none focus:border-[#0D47A1] transition"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="h-12 rounded-xl bg-[#0D47A1] text-white font-bold text-base disabled:opacity-60 disabled:cursor-not-allowed hover:bg-[#0a3880] transition cursor-pointer"
              >
                {loading ? t.sending : t.sendBtn}
              </button>

              <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#4A4A55] leading-relaxed">
                <strong className="text-[#1F2937]">{t.noteTitle}</strong>
                {t.noteBodyA}<strong>{t.noteBodyStrong}</strong>{t.noteBodyB}
              </div>
            </form>
          ) : (
            <div className="w-full max-w-sm flex flex-col items-center text-center gap-4">
              <div className="w-16 h-16 rounded-full bg-[#EFF6FF] text-[#0D47A1] flex items-center justify-center shadow-xs">
                <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="2" y="4" width="20" height="16" rx="2" />
                  <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                </svg>
              </div>

              <div className="flex flex-col gap-1.5">
                <h2 className="text-2xl font-extrabold text-[#1F2937]">{t.checkTitle}</h2>
                <p className="text-sm text-[#4A4A55] leading-relaxed">{t.checkSub}</p>
              </div>

              <strong className="text-[#0D47A1] text-sm break-all font-bold bg-[#EFF6FF] px-4 py-1.5 rounded-full border border-[#DBEAFE]">
                {email}
              </strong>

              <p className="text-xs text-[#71717A] leading-relaxed">
                {t.checkHintA}<strong>{t.checkHintBtn}</strong>{t.checkHintB}
              </p>

              <div className="flex flex-col sm:flex-row gap-2.5 w-full mt-1">
                <a
                  href="https://mail.google.com"
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 h-11 px-4 bg-[#0D47A1] hover:bg-[#0a3880] text-white font-bold text-sm rounded-xl transition flex items-center justify-center no-underline"
                >
                  {t.openGmail}
                </a>
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={resending}
                  className="flex-1 h-11 px-4 bg-white border border-[#C7C7CF] hover:border-[#0D47A1] text-[#1F2937] font-semibold text-sm rounded-xl transition cursor-pointer disabled:opacity-50"
                >
                  {resending ? t.resending : t.resend}
                </button>
              </div>

              {resendMsg && (
                <div
                  role={resendError ? 'alert' : 'status'}
                  className={`w-full p-3 rounded-xl text-xs font-semibold border ${
                    resendError
                      ? 'bg-red-50 border-red-200 text-red-700'
                      : 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
                  }`}
                >
                  {translateNotif(resendMsg, lang)}
                </div>
              )}

              <div className="flex flex-col items-center gap-2 mt-2 pt-4 border-t border-[#F1F5F9] w-full">
                <button
                  type="button"
                  onClick={() => {
                    setSent(false)
                    setResendMsg('')
                  }}
                  className="text-xs font-semibold text-[#64748B] hover:text-[#0D47A1] bg-transparent border-0 cursor-pointer underline"
                >
                  {t.changeEmail}
                </button>
                <Link
                  to="/login"
                  className="text-sm font-bold text-[#0D47A1] no-underline hover:underline mt-1"
                >
                  {t.backLoginArrow}
                </Link>
              </div>
            </div>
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
