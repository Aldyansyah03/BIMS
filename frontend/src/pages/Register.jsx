import { useState, useEffect } from 'react'
import { Link, useSearchParams, useNavigate } from 'react-router-dom'
import api from '../services/api'
import { usePackages } from '../hooks/usePackages'
import { useLang } from '../hooks/useLang'
import { translateNotif, extractApiError } from '../utils/i18n'
import OnboardingStepper from '../components/OnboardingStepper'

const formatPrice = (price) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(price)

const DOMAIN_TYPOS = {
  'gmai.com': 'gmail.com',
  'gamil.com': 'gmail.com',
  'gmial.com': 'gmail.com',
  'gmaill.com': 'gmail.com',
  'gmaik.com': 'gmail.com',
  'gmai.co': 'gmail.com',
  'gmaul.com': 'gmail.com',
  'yaho.com': 'yahoo.com',
  'yahooo.com': 'yahoo.com',
  'yaho.co.id': 'yahoo.co.id',
  'hotmial.com': 'hotmail.com',
  'hotmai.com': 'hotmail.com',
  'outloo.com': 'outlook.com',
  'outlok.com': 'outlook.com',
}

const DISPOSABLE_DOMAINS = [
  'mailinator.com',
  'tempmail.com',
  'temp-mail.org',
  '10minutemail.com',
  'guerrillamail.com',
  'sharklasers.com',
  'throwawaymail.com',
  'yopmail.com',
  'trashmail.com',
  'dispostable.com',
]

const TEXT = {
  en: {
    hasAccount: 'Already have an account?',
    login: 'Log in',
    title: 'Register Bimbel Admin Account',
    sub: 'Create your tutoring institution admin account. After signing up, we will send a verification link to your email.',
    secAccount: 'Personal Account Information',
    fullName: 'Full Name *',
    fullNamePh: 'Bimbel Admin Name',
    email: 'Email Address *',
    emailPh: 'admin@bimbel.id',
    didYouMean: 'Did you mean:',
    useBtn: 'Use',
    phone: 'Phone / WhatsApp Number',
    password: 'Password *',
    passwordPh: 'Minimum 6 characters',
    confirmPwd: 'Confirm Password *',
    confirmPwdPh: 'Repeat password',
    secPlan: 'Select Subscription Plan',
    popular: 'Popular',
    planMeta: (users, days) => `Up to ${users} users · ${days} days`,
    consent: 'I agree that tutoring institution, student, and learning material data will be managed according to BIMS security standards and terms of service.',
    submitting: 'Registering Account...',
    submitBtn: 'Sign Up & Proceed to Email Verification →',
  },
  id: {
    hasAccount: 'Sudah punya akun?',
    login: 'Masuk',
    title: 'Registrasi Akun Admin Bimbel',
    sub: 'Buat akun pengelola bimbingan belajar Anda. Setelah mendaftar, kami akan mengirimkan tautan verifikasi ke email Anda.',
    secAccount: 'Informasi Akun Pribadi',
    fullName: 'Nama Lengkap *',
    fullNamePh: 'Nama Admin Bimbel',
    email: 'Alamat Email *',
    emailPh: 'admin@bimbel.id',
    didYouMean: 'Maksud Anda:',
    useBtn: 'Gunakan',
    phone: 'Nomor Telepon / WhatsApp',
    password: 'Kata Sandi *',
    passwordPh: 'Minimal 6 karakter',
    confirmPwd: 'Konfirmasi Kata Sandi *',
    confirmPwdPh: 'Ulangi kata sandi',
    secPlan: 'Pilih Paket Langganan',
    popular: 'Populer',
    planMeta: (users, days) => `Hingga ${users} pengguna · ${days} hari`,
    consent: 'Saya setuju data bimbingan belajar, siswa, dan materi akan dikelola sesuai standar keamanan dan ketentuan layanan sistem BIMS.',
    submitting: 'Mendaftarkan Akun...',
    submitBtn: 'Daftar & Lanjut ke Verifikasi Email →',
  },
}

const inputCls =
  'h-11 box-border border border-[#C7C7CF] rounded-[10px] px-3 text-[15px] font-medium text-[#1F2937] focus:outline-none focus:border-[#0D47A1] transition w-full bg-white'

const btnOn = 'h-8 min-w-[40px] px-3 rounded-full bg-[#0D47A1] text-white text-sm font-bold border-0 cursor-pointer transition-all'
const btnOff = 'h-8 min-w-[40px] px-3 rounded-full bg-transparent text-[#1F2937] text-sm font-bold border-0 cursor-pointer transition-all'

export default function Register() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { packages, loading: pkgLoading } = usePackages()
  const { lang, setLang } = useLang()
  const t = TEXT[lang]

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    password_confirmation: '',
  })

  const [selectedPkgId, setSelectedPkgId] = useState(null)
  const [consent, setConsent] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [emailSuggestion, setEmailSuggestion] = useState('')

  useEffect(() => {
    const pkgId = searchParams.get('package')
    if (pkgId) setSelectedPkgId(Number(pkgId))
  }, [searchParams])

  useEffect(() => {
    if (packages.length > 0 && !selectedPkgId) {
      const featured = packages.find((p) => p.is_featured) || packages[0]
      setSelectedPkgId(featured.id)
    }
  }, [packages, selectedPkgId])

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  const handleEmailChange = (e) => {
    const val = e.target.value
    setForm((f) => ({ ...f, email: val }))

    if (val.includes('@')) {
      const parts = val.split('@')
      const domain = parts[1]?.toLowerCase().trim()
      if (domain && DOMAIN_TYPOS[domain]) {
        setEmailSuggestion(`${parts[0]}@${DOMAIN_TYPOS[domain]}`)
      } else {
        setEmailSuggestion('')
      }
    } else {
      setEmailSuggestion('')
    }
  }

  const validate = () => {
    if (!form.name.trim()) return 'Nama lengkap wajib diisi.'
    if (!form.email.trim()) return 'Alamat email wajib diisi.'

    const emailTrim = form.email.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailTrim)) {
      return 'Format alamat email tidak valid. Pastikan menyertakan @ dan domain yang benar (contoh: nama@gmail.com).'
    }

    const domain = emailTrim.split('@')[1]?.toLowerCase()
    if (domain && DOMAIN_TYPOS[domain]) {
      return `Domain email '@${domain}' sepertinya salah ketik. Apakah maksud Anda '@${DOMAIN_TYPOS[domain]}'?'`
    }

    if (domain && DISPOSABLE_DOMAINS.includes(domain)) {
      return 'Alamat email sementara (disposable/temp email) tidak diizinkan. Silakan gunakan email aktif Anda.'
    }

    if (!form.password) return 'Kata sandi wajib diisi.'
    if (form.password.length < 6) return 'Kata sandi minimal 6 karakter.'
    if (form.password !== form.password_confirmation) return 'Konfirmasi kata sandi tidak cocok.'
    if (!selectedPkgId) return 'Silakan pilih salah satu paket langganan.'
    if (!consent) return 'Anda harus menyetujui ketentuan layanan dan privasi data.'
    return null
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    const validationError = validate()
    if (validationError) {
      setError(validationError)
      return
    }

    setLoading(true)

    try {
      const res = await api.post('/register', {
        name: form.name,
        email: form.email,
        phone: form.phone,
        password: form.password,
        password_confirmation: form.password_confirmation,
        package_id: selectedPkgId,
      })

      if (res.data?.success) {
        sessionStorage.setItem('registered_email', form.email)
        if (selectedPkgId) {
          sessionStorage.setItem('selected_package_id', selectedPkgId.toString())
        }
        sessionStorage.removeItem('token')
        sessionStorage.removeItem('user')
        sessionStorage.removeItem('last_verification_token')

        navigate('/verify-email')
      } else {
        setError(res.data?.message || 'Pendaftaran gagal. Silakan periksa kembali data Anda.')
      }
    } catch (err) {
      setError(extractApiError(err, 'Terjadi kesalahan pada server saat pendaftaran.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#F3F6FA] text-[#1F2937] font-['Plus_Jakarta_Sans',system-ui,sans-serif] p-4 sm:p-6 md:p-8 flex flex-col items-center justify-center">
      <div className="w-full max-w-4xl">
        {/* Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <Link to="/" className="flex items-center gap-2 no-underline text-inherit">
            <span className="w-8 h-8 rounded-lg bg-[#0D47A1] text-white flex items-center justify-center font-bold text-lg">
              B
            </span>
            <span className="font-extrabold text-xl tracking-tight text-[#0D47A1]">BIMS</span>
          </Link>
          <div className="flex items-center gap-3">
            <div role="group" aria-label="Language / Bahasa" className="flex gap-0.5 p-[3px] border border-[#E6E6EA] rounded-full items-center bg-white">
              <button type="button" onClick={() => setLang('en')} aria-pressed={lang === 'en'} className={lang === 'en' ? btnOn : btnOff}>EN</button>
              <button type="button" onClick={() => setLang('id')} aria-pressed={lang === 'id'} className={lang === 'id' ? btnOn : btnOff}>ID</button>
            </div>
            <div className="text-sm">
              {t.hasAccount}{' '}
              <Link to="/login" className="text-[#0D47A1] font-bold hover:underline">
                {t.login}
              </Link>
            </div>
          </div>
        </div>

        {/* Stepper Progress */}
        <OnboardingStepper currentStep={1} />

        {/* Main Card */}
        <div className="bg-white border border-[#E6E6EA] rounded-2xl p-6 sm:p-8 shadow-sm">
          <div className="mb-6">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1F2937] tracking-tight mb-2">
              {t.title}
            </h1>
            <p className="text-sm text-[#71717A]">{t.sub}</p>
          </div>

          {error && (
            <div role="alert" className="bg-[#FEE2E2] border border-[#F87171] text-[#B91C1C] text-sm p-4 rounded-xl mb-6 font-semibold">
              {translateNotif(error, lang)}
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-6">
            {/* Informasi Akun */}
            <div className="flex flex-col gap-4">
              <h2 className="text-base font-bold text-[#1F2937] border-b border-[#ECECF0] pb-2">
                {t.secAccount}
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-[#1F2937]">{t.fullName}</label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={set('name')}
                    className={inputCls}
                    placeholder={t.fullNamePh}
                    required
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-[#1F2937]">{t.email}</label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={handleEmailChange}
                    className={inputCls}
                    placeholder={t.emailPh}
                    required
                  />
                  {emailSuggestion && (
                    <div className="text-xs bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] p-2 rounded-lg flex items-center justify-between mt-0.5">
                      <span>
                        {t.didYouMean} <strong>{emailSuggestion}</strong>?
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setForm((f) => ({ ...f, email: emailSuggestion }))
                          setEmailSuggestion('')
                        }}
                        className="text-xs font-bold text-[#0D47A1] underline hover:text-[#0A3880] cursor-pointer ml-2"
                      >
                        {t.useBtn}
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-[#1F2937]">{t.phone}</label>
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={set('phone')}
                    className={inputCls}
                    placeholder="081234567890"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-[#1F2937]">{t.password}</label>
                  <input
                    type="password"
                    value={form.password}
                    onChange={set('password')}
                    className={inputCls}
                    placeholder={t.passwordPh}
                    required
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-[#1F2937]">{t.confirmPwd}</label>
                  <input
                    type="password"
                    value={form.password_confirmation}
                    onChange={set('password_confirmation')}
                    className={inputCls}
                    placeholder={t.confirmPwdPh}
                    required
                  />
                </div>
              </div>
            </div>

            {/* Pilihan Paket Langganan */}
            <div className="flex flex-col gap-3">
              <h2 className="text-base font-bold text-[#1F2937] border-b border-[#ECECF0] pb-2">
                {t.secPlan}
              </h2>
              {pkgLoading ? (
                <div className="h-28 bg-[#F3F6FA] rounded-xl animate-pulse" />
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {packages.map((pkg) => {
                    const isSelected = selectedPkgId === pkg.id
                    return (
                      <div
                        key={pkg.id}
                        onClick={() => setSelectedPkgId(pkg.id)}
                        className={`cursor-pointer rounded-xl p-4 border transition flex flex-col justify-between ${
                          isSelected
                            ? 'border-[#0D47A1] bg-[#EFF6FF] ring-2 ring-[#0D47A1]/20'
                            : 'border-[#E6E6EA] hover:border-[#0D47A1]/50 bg-white'
                        }`}
                      >
                        <div>
                          <div className="flex justify-between items-center mb-1">
                            <span className="font-bold text-sm text-[#1F2937]">{pkg.name}</span>
                            {pkg.is_featured && (
                              <span className="bg-[#0D47A1] text-white text-[10px] font-bold px-1.5 py-0.5 rounded">
                                {t.popular}
                              </span>
                            )}
                          </div>
                          <div className="text-base font-extrabold text-[#0D47A1] mb-1">
                            {formatPrice(pkg.price)}
                          </div>
                          <div className="text-xs text-[#71717A]">
                            {t.planMeta(pkg.max_users, pkg.duration_days)}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Consent & Persetujuan */}
            <label className="flex items-start gap-3 cursor-pointer select-none text-xs text-[#4A4A55] leading-relaxed">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 w-4 h-4 text-[#0D47A1] rounded border-[#C7C7CF] focus:ring-[#0D47A1]"
              />
              <span>{t.consent}</span>
            </label>

            {/* Tombol Registrasi */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 px-4 bg-[#0D47A1] hover:bg-[#0A3880] text-white font-extrabold text-base rounded-xl transition shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>{t.submitting}</span>
                  </>
                ) : (
                  <span>{t.submitBtn}</span>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
