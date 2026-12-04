import { useState, useEffect } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import api from '../services/api'
import { useAuth } from '../hooks/useAuth'
import { useLang } from '../hooks/useLang'
import { translateNotif, extractApiError } from '../utils/i18n'
import OnboardingStepper from '../components/OnboardingStepper'

const TEXT = {
  en: {
    stepLabel: 'Step 2 of 5',
    verifyingTitle: 'Verifying Email...',
    successTitle: 'Verification Successful!',
    redirecting: 'Redirecting to payment automatically...',
    invalidTitle: 'Invalid Link',
    sending: 'Sending...',
    resendNewBtn: 'Resend New Verification Link',
    checkTitle: 'Check Your Email Inbox',
    sentTo: 'We have sent a verification link to:',
    yourEmail: 'your email',
    hintA: 'Please open your email inbox (or Spam folder) and click ',
    hintBtn: '"Verify My Email"',
    hintB: ' to proceed to payment.',
    openGmail: 'Open Gmail →',
    resendEmail: 'Resend Email',
    checkingStatus: 'Checking account status...',
    refreshBtn: 'Already clicked the link in your email? Click here to refresh',
    wrongEmail: 'Entered the wrong email?',
    reRegister: 'Register again with a different email',
  },
  id: {
    stepLabel: 'Langkah 2 dari 5',
    verifyingTitle: 'Memverifikasi Email...',
    successTitle: 'Verifikasi Berhasil!',
    redirecting: 'Mengarahkan ke tahap pembayaran otomatis...',
    invalidTitle: 'Tautan Tidak Valid',
    sending: 'Mengirim...',
    resendNewBtn: 'Kirim Ulang Tautan Verifikasi Baru',
    checkTitle: 'Periksa Kotak Masuk Email Anda',
    sentTo: 'Kami telah mengirimkan tautan verifikasi ke alamat email:',
    yourEmail: 'email Anda',
    hintA: 'Silakan buka kotak masuk (Inbox atau Spam) pada email Anda dan klik tombol ',
    hintBtn: '"Verifikasi Email Saya"',
    hintB: ' untuk melanjutkan ke pembayaran.',
    openGmail: 'Buka Gmail →',
    resendEmail: 'Kirim Ulang Email',
    checkingStatus: 'Memeriksa status akun...',
    refreshBtn: 'Sudah klik tautan di email? Klik di sini untuk segarkan',
    wrongEmail: 'Salah memasukkan email?',
    reRegister: 'Daftar ulang dengan email lain',
  },
}

const btnOn = 'h-8 min-w-[40px] px-3 rounded-full bg-[#0D47A1] text-white text-sm font-bold border-0 cursor-pointer transition-all'
const btnOff = 'h-8 min-w-[40px] px-3 rounded-full bg-transparent text-[#1F2937] text-sm font-bold border-0 cursor-pointer transition-all'

export default function VerifyEmail() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { user, setUser } = useAuth()
  const { lang, setLang } = useLang()
  const t = TEXT[lang]

  const tokenParam = searchParams.get('token')
  const emailParam = searchParams.get('email')

  const [loading, setLoading] = useState(false)
  const [status, setStatus] = useState(tokenParam ? 'verifying' : 'idle')
  const [message, setMessage] = useState('')
  const [resending, setResending] = useState(false)
  const [resendMsg, setResendMsg] = useState('')
  const [resendError, setResendError] = useState(false)
  const [checkMsg, setCheckMsg] = useState('')

  const activeEmail = emailParam || user?.email || sessionStorage.getItem('registered_email') || ''

  useEffect(() => {
    if (tokenParam && emailParam) {
      handleVerify(tokenParam, emailParam)
    } else if (user?.email_verified_at) {
      navigate('/payment', { replace: true })
    }
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [tokenParam, emailParam, user, navigate])

  const handleVerify = async (token, email) => {
    if (!token || !email) {
      setStatus('error')
      setMessage('Tautan verifikasi tidak lengkap. Pastikan Anda mengklik tautan resmi dari email Anda.')
      return
    }

    setLoading(true)
    setStatus('verifying')
    setMessage('Memvalidasi token verifikasi dari email Anda...')

    try {
      const res = await api.post('/verify-email', {
        token: token.trim(),
        email: email.trim(),
      })

      if (res.data?.success) {
        setStatus('success')
        setMessage(res.data.message || 'Email Anda berhasil diverifikasi!')

        if (res.data.data?.token) {
          sessionStorage.setItem('token', res.data.data.token)
        }
        if (res.data.data?.user) {
          sessionStorage.setItem('user', JSON.stringify(res.data.data.user))
          if (setUser) setUser(res.data.data.user)
        }

        setTimeout(() => {
          navigate('/payment', { replace: true })
        }, 1500)
      } else {
        setStatus('error')
        setMessage(res.data?.message || 'Verifikasi gagal. Token tidak valid atau telah kedaluwarsa.')
      }
    } catch (err) {
      setStatus('error')
      setMessage(extractApiError(err, 'Tautan verifikasi tidak valid atau telah kedaluwarsa.'))
    } finally {
      setLoading(false)
    }
  }

  const handleResend = async () => {
    if (!activeEmail) {
      setResendError(true)
      setResendMsg('Alamat email tidak ditemukan. Silakan lakukan pendaftaran ulang.')
      return
    }
    setResending(true)
    setResendMsg('')
    setResendError(false)
    setCheckMsg('')
    try {
      const res = await api.post('/resend-verification', { email: activeEmail })
      setResendMsg(res.data?.message || 'Tautan verifikasi baru berhasil dikirim ke kotak masuk email Anda!')
    } catch (err) {
      setResendError(true)
      setResendMsg(extractApiError(err, 'Gagal mengirim ulang email verifikasi. Pastikan alamat email benar.'))
    } finally {
      setResending(false)
    }
  }

  const handleCheckStatus = async () => {
    if (!activeEmail) {
      setCheckMsg('Alamat email tidak ditemukan. Silakan lakukan pendaftaran ulang.')
      return
    }
    setLoading(true)
    setCheckMsg('')
    try {
      const res = await api.post('/check-email-verified', { email: activeEmail })
      if (res.data?.verified && res.data?.data) {
        const { token, user: verifiedUser } = res.data.data
        if (token) sessionStorage.setItem('token', token)
        if (verifiedUser) {
          sessionStorage.setItem('user', JSON.stringify(verifiedUser))
          if (setUser) setUser(verifiedUser)
        }
        navigate('/payment', { replace: true })
      } else {
        setCheckMsg(res.data?.message || 'Email Anda belum terverifikasi di sistem kami. Silakan buka kotak masuk email Anda dan klik tombol "Verifikasi Email Saya".')
      }
    } catch {
      setCheckMsg('Gagal memeriksa status. Silakan periksa koneksi internet Anda.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#F3F6FA] text-[#1F2937] font-['Plus_Jakarta_Sans',system-ui,sans-serif] p-4 sm:p-6 md:p-8 flex flex-col items-center justify-center">
      <div className="w-full max-w-2xl">
        {/* Header Logo */}
        <div className="flex items-center justify-between gap-3 mb-6">
          <Link to="/" className="flex items-center gap-2 no-underline text-inherit">
            <span className="w-8 h-8 rounded-lg bg-[#0D47A1] text-white flex items-center justify-center font-bold text-lg shadow-xs">
              B
            </span>
            <span className="font-extrabold text-xl tracking-tight text-[#0D47A1]">BIMS</span>
          </Link>
          <div className="flex items-center gap-3">
            <div role="group" aria-label="Language / Bahasa" className="flex gap-0.5 p-[3px] border border-[#E6E6EA] rounded-full items-center bg-white">
              <button type="button" onClick={() => setLang('en')} aria-pressed={lang === 'en'} className={lang === 'en' ? btnOn : btnOff}>EN</button>
              <button type="button" onClick={() => setLang('id')} aria-pressed={lang === 'id'} className={lang === 'id' ? btnOn : btnOff}>ID</button>
            </div>
            <span className="text-sm font-semibold text-[#71717A]">{t.stepLabel}</span>
          </div>
        </div>

        {/* Stepper Progress */}
        <OnboardingStepper currentStep={2} />

        {/* Main Card */}
        <div className="bg-white border border-[#E6E6EA] rounded-2xl p-6 sm:p-8 shadow-sm text-center">
          {status === 'verifying' && (
            <div className="py-8 flex flex-col items-center gap-4">
              <div className="w-12 h-12 border-4 border-[#0D47A1] border-t-transparent rounded-full animate-spin" />
              <h2 className="text-xl font-bold text-[#1F2937]">{t.verifyingTitle}</h2>
              <p className="text-sm text-[#71717A] max-w-md">{translateNotif(message, lang)}</p>
            </div>
          )}

          {status === 'success' && (
            <div className="py-8 flex flex-col items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-[#E8F5E9] text-[#1E6B3A] flex items-center justify-center text-3xl font-bold shadow-sm">
                ✓
              </div>
              <h2 className="text-2xl font-extrabold text-[#1E6B3A]">{t.successTitle}</h2>
              <p className="text-sm text-[#4A4A55] max-w-md">{translateNotif(message, lang)}</p>
              <div className="mt-4 flex items-center gap-2 text-xs font-semibold text-[#0D47A1] bg-[#EFF6FF] px-4 py-2.5 rounded-full">
                <span className="inline-block w-2 h-2 rounded-full bg-[#0D47A1] animate-ping" />
                {t.redirecting}
              </div>
            </div>
          )}

          {status === 'error' && (
            <div className="py-6 flex flex-col items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-[#FEE2E2] text-[#DC2626] flex items-center justify-center text-2xl font-bold">
                ✕
              </div>
              <h2 className="text-xl font-extrabold text-[#DC2626]">{t.invalidTitle}</h2>
              <p className="text-sm text-[#4A4A55] max-w-md">{translateNotif(message, lang)}</p>
              <div className="flex flex-wrap gap-3 justify-center mt-2 w-full max-w-md">
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={resending}
                  className="w-full py-3 px-4 bg-[#0D47A1] hover:bg-[#0A3880] text-white text-sm font-bold rounded-xl transition cursor-pointer shadow-sm disabled:opacity-60"
                >
                  {resending ? t.sending : t.resendNewBtn}
                </button>
              </div>
              {resendMsg && (
                <p className={`text-xs font-semibold mt-2 ${resendError ? 'text-[#DC2626]' : 'text-[#1E6B3A]'}`}>
                  {translateNotif(resendMsg, lang)}
                </p>
              )}
            </div>
          )}

          {status === 'idle' && (
            <div className="py-4 flex flex-col items-center">
              <div className="w-16 h-16 rounded-full bg-[#EFF6FF] text-[#0D47A1] flex items-center justify-center text-3xl mb-4 shadow-xs">
                ✉️
              </div>
              <h2 className="text-2xl font-extrabold text-[#1F2937] mb-2 tracking-tight">{t.checkTitle}</h2>
              <p className="text-sm text-[#4A4A55] max-w-md mb-2 leading-relaxed">{t.sentTo}</p>
              <strong className="text-[#0D47A1] text-base mb-4 break-all font-bold bg-[#EFF6FF] px-4 py-1.5 rounded-full border border-[#DBEAFE]">
                {activeEmail || t.yourEmail}
              </strong>
              <p className="text-xs text-[#71717A] max-w-md mb-6 leading-relaxed">
                {t.hintA}<strong>{t.hintBtn}</strong>{t.hintB}
              </p>

              <div className="flex flex-col sm:flex-row gap-3 w-full max-w-md">
                <a
                  href="https://mail.google.com"
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 py-3 px-4 bg-[#0D47A1] hover:bg-[#0A3880] text-white font-bold text-sm rounded-xl transition shadow-sm flex items-center justify-center gap-2 no-underline cursor-pointer"
                >
                  {t.openGmail}
                </a>
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={resending}
                  className="flex-1 py-3 px-4 bg-white border border-[#C7C7CF] hover:border-[#0D47A1] text-[#1F2937] font-semibold text-sm rounded-xl transition cursor-pointer disabled:opacity-50"
                >
                  {resending ? t.sending : t.resendEmail}
                </button>
              </div>

              {resendMsg && (
                <div
                  role={resendError ? 'alert' : 'status'}
                  className={`mt-4 p-3 text-xs font-semibold rounded-xl max-w-md w-full text-center border ${
                    resendError
                      ? 'bg-[#FEE2E2] border-[#F87171] text-[#B91C1C]'
                      : 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
                  }`}
                >
                  {translateNotif(resendMsg, lang)}
                </div>
              )}

              {checkMsg && (
                <div role="alert" className="mt-4 p-3 bg-[#FFFBEB] border border-[#FDE68A] text-[#B45309] text-xs font-semibold rounded-xl max-w-md w-full text-center">
                  ⚠️ {translateNotif(checkMsg, lang)}
                </div>
              )}

              <div className="mt-6 pt-4 border-t border-[#F1F5F9] w-full max-w-md text-center">
                <button
                  type="button"
                  onClick={handleCheckStatus}
                  disabled={loading}
                  className="text-xs font-semibold text-[#64748B] hover:text-[#0D47A1] transition cursor-pointer underline bg-transparent border-0"
                >
                  {loading ? t.checkingStatus : t.refreshBtn}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer info */}
        <div className="text-center mt-6 text-xs text-[#71717A]">
          {t.wrongEmail}{' '}
          <Link to="/register" className="text-[#0D47A1] font-bold hover:underline">
            {t.reRegister}
          </Link>
        </div>
      </div>
    </div>
  )
}
