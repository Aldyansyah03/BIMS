import { useState, useEffect, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api from '../services/api'
import { useAuth } from '../hooks/useAuth'
import { useLang } from '../hooks/useLang'
import { translateNotif, extractApiError } from '../utils/i18n'
import { usePackages } from '../hooks/usePackages'
import { setStoredUser } from '../utils/authStorage'
import OnboardingStepper from '../components/OnboardingStepper'

const formatPrice = (price) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(price)

const formatCountdown = (totalSeconds) => {
  const s = Math.max(0, Math.floor(totalSeconds))
  const hrs = String(Math.floor(s / 3600)).padStart(2, '0')
  const mins = String(Math.floor((s % 3600) / 60)).padStart(2, '0')
  const secs = String(s % 60).padStart(2, '0')
  return `${hrs}:${mins}:${secs}`
}

const formatLocalDeadline = (isoString, lang) => {
  if (!isoString) return ''
  try {
    return new Intl.DateTimeFormat(lang === 'id' ? 'id-ID' : 'en-US', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Jakarta',
    }).format(new Date(isoString)) + ' WIB'
  } catch {
    return ''
  }
}

const TEXT = {
  en: {
    stepLabel: 'Step 3 of 5',
    successTitle: 'Payment Successful!',
    successSub: 'Your registration fee has been verified. Your account is now ready to proceed to bimbel profile setup.',
    redirecting: 'Redirecting to complete profile...',
    title: 'Registration Payment',
    sub: 'Complete the official registration fee via Midtrans Payment Gateway to activate your bimbel workspace automatically.',
    pendingTitle: 'Waiting for Payment Completion...',
    pendingSub: 'Your transaction is being processed by the payment provider. This page will automatically advance once confirmed.',
    checking: 'Checking...',
    checkNow: 'Check Status Now',
    openPopup: 'Open Payment Window',
    summaryLbl: 'Selected Plan & Billing Summary',
    yourChoice: 'Your Choice',
    chosenAtReg: 'Selected during account registration',
    totalBill: 'Total Amount',
    userCap: 'User Capacity',
    upToAccounts: (n) => `Up to ${n} Accounts`,
    activeDur: 'Service Period',
    days: (n) => `${n} Days`,
    billStatus: 'Billing Status',
    awaitingPay: 'Awaiting Payment',
    preparing: 'Preparing Midtrans...',
    payNow: 'Pay Now via Midtrans',
    repayNow: 'Create New Payment',
    payDeadline: 'Payment time remaining',
    deadlinePrefix: 'Expires on',
    expiredTitle: 'Payment Session Expired',
    expiredSub: 'Your previous payment window has expired. Click below to start a new payment.',
    secureFoot: 'Transactions are secured & encrypted by Midtrans Payment Gateway',
  },
  id: {
    stepLabel: 'Langkah 3 dari 5',
    successTitle: 'Pembayaran Berhasil!',
    successSub: 'Pembayaran biaya registrasi telah diverifikasi. Akun Anda telah aktif untuk melanjutkan ke pengisian profil bimbel.',
    redirecting: 'Mengarahkan ke halaman lengkapi profil...',
    title: 'Pembayaran Registrasi',
    sub: 'Selesaikan pembayaran biaya registrasi resmi melalui Midtrans Payment Gateway untuk mengaktifkan akun bimbel Anda secara otomatis.',
    pendingTitle: 'Menunggu Penyelesaian Pembayaran...',
    pendingSub: 'Transaksi Anda sedang diproses oleh penyedia pembayaran. Halaman akan otomatis beralih begitu pembayaran selesai dikonfirmasi.',
    checking: 'Memeriksa...',
    checkNow: 'Cek Status Sekarang',
    openPopup: 'Buka Jendela Pembayaran',
    summaryLbl: 'Ringkasan Paket & Tagihan',
    yourChoice: 'Pilihan Anda',
    chosenAtReg: 'Dipilih saat registrasi akun bimbel',
    totalBill: 'Total Tagihan',
    userCap: 'Kapasitas Pengguna',
    upToAccounts: (n) => `Hingga ${n} Akun`,
    activeDur: 'Masa Aktif Layanan',
    days: (n) => `${n} Hari`,
    billStatus: 'Status Tagihan',
    awaitingPay: 'Menunggu Bayar',
    preparing: 'Menyiapkan Midtrans...',
    payNow: 'Bayar Sekarang via Midtrans',
    repayNow: 'Buat Pembayaran Baru',
    payDeadline: 'Sisa waktu pembayaran',
    deadlinePrefix: 'Berakhir pada',
    expiredTitle: 'Batas Waktu Pembayaran Berakhir',
    expiredSub: 'Sesi pembayaran sebelumnya sudah kedaluwarsa. Klik tombol di bawah untuk membuat pembayaran baru.',
    secureFoot: 'Transaksi aman & terenkripsi oleh Midtrans Payment Gateway',
  },
}

const btnOn = 'h-8 min-w-[40px] px-3 rounded-full bg-[#0D47A1] text-white text-sm font-bold border-0 cursor-pointer transition-all'
const btnOff = 'h-8 min-w-[40px] px-3 rounded-full bg-transparent text-[#1F2937] text-sm font-bold border-0 cursor-pointer transition-all'

export default function Payment() {
  const navigate = useNavigate()
  const { user, setUser, refreshUser } = useAuth()
  const { lang, setLang } = useLang()
  const t = TEXT[lang]
  const { packages, loading: pkgLoading } = usePackages()

  const [selectedPkg, setSelectedPkg] = useState(null)
  const [loading, setLoading] = useState(false)
  const [paying, setPaying] = useState(false)
  const [snapToken, setSnapToken] = useState(null)
  const [orderId, setOrderId] = useState(null)
  const [expiresAt, setExpiresAt] = useState(null)
  const [remainingSeconds, setRemainingSeconds] = useState(null)
  const [paymentStatus, setPaymentStatus] = useState(null)
  const [errorMessage, setErrorMessage] = useState('')

  const pollingRef = useRef(null)

  // Cek apakah sudah ada sesi pembayaran aktif saat halaman dimuat / di-refresh
  useEffect(() => {
    let mounted = true
    api.post('/payment/check-registration')
      .then(async (res) => {
        if (!mounted) return
        if (res.data?.paid || res.data?.data?.user?.onboarding_step === 'complete_profile') {
          setPaymentStatus('success')
          const updatedUser = res.data?.data?.user || (refreshUser ? await refreshUser() : null)
          if (updatedUser) {
            setStoredUser(updatedUser)
            if (setUser) setUser(updatedUser)
          }
          navigate('/complete-profile', { replace: true })
          return
        }
        if (res.data?.expired) {
          setPaymentStatus('expired')
          setSnapToken(null)
          setOrderId(null)
          setExpiresAt(null)
          return
        }
        if (res.data?.data?.order_id && res.data?.data?.expires_at) {
          setOrderId(res.data.data.order_id)
          setExpiresAt(res.data.data.expires_at)
          if (res.data.data.snap_token) {
            setSnapToken(res.data.data.snap_token)
          }
        }
      })
      .catch(() => {})
    return () => { mounted = false }
  }, [navigate, refreshUser, setUser])

  // Countdown batas waktu pembayaran (tetap berjalan sesuai waktu server meski halaman di-refresh)
  useEffect(() => {
    if (!expiresAt || paymentStatus === 'success') {
      setRemainingSeconds(null)
      return
    }

    const updateRemaining = () => {
      const diff = Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000)
      if (diff <= 0) {
        setRemainingSeconds(0)
        setPaymentStatus('expired')
        setOrderId(null)
        setExpiresAt(null)
        return false
      }
      setRemainingSeconds(diff)
      return true
    }

    if (!updateRemaining()) return
    const timer = setInterval(() => {
      if (!updateRemaining()) clearInterval(timer)
    }, 1000)

    return () => clearInterval(timer)
  }, [expiresAt, paymentStatus])

  useEffect(() => {
    if (user && !user.email_verified_at) {
      navigate('/verify-email', { replace: true })
    }
  }, [user, navigate])

  useEffect(() => {
    const snapScript = 'https://app.sandbox.midtrans.com/snap/snap.js'
    const clientKey = import.meta.env.VITE_MIDTRANS_CLIENT_KEY || 'Mid-client-MGwYn96vhavRomEQ'
    if (!document.querySelector(`script[src="${snapScript}"]`)) {
      const script = document.createElement('script')
      script.src = snapScript
      script.setAttribute('data-client-key', clientKey)
      script.async = true
      document.body.appendChild(script)
    }
  }, [])

  useEffect(() => {
    if (packages.length > 0 && !selectedPkg) {
      const userSubPkg = user?.subscriptions?.[0]?.package
      if (userSubPkg) {
        setSelectedPkg(userSubPkg)
        return
      }

      const storedPkgId = localStorage.getItem('selected_package_id') || sessionStorage.getItem('selected_package_id')
      if (storedPkgId) {
        const found = packages.find((p) => String(p.id) === String(storedPkgId))
        if (found) {
          setSelectedPkg(found)
          return
        }
      }

      const featured = packages.find((p) => p.is_featured) || packages[0]
      setSelectedPkg(featured)
    }
  }, [packages, selectedPkg, user])

  useEffect(() => {
    if (!orderId || paymentStatus === 'success') {
      if (pollingRef.current) clearTimeout(pollingRef.current)
      return
    }

    let cancelled = false
    const pollStatus = async () => {
      try {
        const res = await api.post('/payment/check-registration', { order_id: orderId })

        if (res.data?.paid || res.data?.data?.user?.onboarding_step === 'complete_profile') {
          setPaymentStatus('success')
          const updatedUser = res.data?.data?.user || (refreshUser ? await refreshUser() : null)
          if (updatedUser) {
            setStoredUser(updatedUser)
            if (setUser) setUser(updatedUser)
          }
          navigate('/complete-profile', { replace: true })
          return
        }
      } catch {
        // Silent poll
      }

      if (!cancelled) {
        pollingRef.current = setTimeout(pollStatus, 5000)
      }
    }

    pollingRef.current = setTimeout(pollStatus, 5000)

    return () => {
      cancelled = true
      if (pollingRef.current) clearTimeout(pollingRef.current)
    }
  }, [orderId, paymentStatus, navigate, refreshUser, setUser])

  const openSnapPopup = (token, targetOrderId) => {
    if (!window.snap || !token) return
    window.snap.pay(token, {
      onSuccess: (result) => handlePaymentDone(result?.order_id || targetOrderId, result),
      onPending: () => {
        setPaymentStatus('pending')
      },
      onError: () => {
        setPaymentStatus('error')
        setErrorMessage('Pembayaran gagal atau dibatalkan oleh pengguna.')
      },
      onClose: () => {
        setPaying(false)
      },
    })
  }

  const handlePay = async () => {
    if (!selectedPkg) return
    setErrorMessage('')

    // Jika snap_token masih aktif & belum expired, langsung buka popup tanpa memanggil backend lagi
    if (snapToken && orderId && expiresAt && paymentStatus !== 'expired' && new Date(expiresAt).getTime() > Date.now()) {
      openSnapPopup(snapToken, orderId)
      return
    }

    setPaying(true)
    try {
      const res = await api.post('/payment/checkout-registration', {
        package_id: selectedPkg.id,
      })

      if (res.data?.success) {
        const token = res.data.data.snap_token
        const newOrderId = res.data.data.order_id
        setSnapToken(token)
        setOrderId(newOrderId)
        if (res.data.data.expires_at) {
          setExpiresAt(res.data.data.expires_at)
        }
        if (paymentStatus === 'expired' || paymentStatus === 'error') {
          setPaymentStatus(null)
        }

        openSnapPopup(token, newOrderId)
      } else {
        setErrorMessage(res.data?.message || 'Gagal memulai transaksi pembayaran.')
      }
    } catch (err) {
      setErrorMessage(extractApiError(err, 'Terjadi kendala saat menghubungi server pembayaran.'))
    } finally {
      setPaying(false)
    }
  }

  const handlePaymentDone = async (targetOrderId, extraData = {}) => {
    setLoading(true)
    try {
      const res = await api.post('/payment/check-registration', {
        order_id: targetOrderId || orderId,
        ...extraData,
      })

      if (res.data?.paid || res.data?.data?.user?.onboarding_step === 'complete_profile') {
        setPaymentStatus('success')
        const updatedUser = res.data?.data?.user || (refreshUser ? await refreshUser() : null)
        if (updatedUser) {
          setStoredUser(updatedUser)
          if (setUser) setUser(updatedUser)
        }
        navigate('/complete-profile', { replace: true })
      } else if (extraData?.status === 'pending') {
        setPaymentStatus('pending')
      } else {
        setErrorMessage(res.data?.message || 'Pembayaran belum selesai.')
      }
    } catch (err) {
      if (refreshUser) {
        const refreshed = await refreshUser()
        if (refreshed?.onboarding_step === 'complete_profile') {
          navigate('/complete-profile', { replace: true })
          return
        }
      }
      setErrorMessage(extractApiError(err, 'Gagal memeriksa status pembayaran.'))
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
            <span className="text-sm font-semibold text-[#71717A]">{t.stepLabel}</span>
          </div>
        </div>

        {/* Stepper Progress */}
        <OnboardingStepper currentStep={3} />

        {/* Main Payment Card */}
        <div className="bg-white border border-[#E6E6EA] rounded-2xl p-6 sm:p-8 shadow-sm">
          {paymentStatus === 'success' ? (
            <div className="py-8 text-center flex flex-col items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-[#E8F5E9] text-[#1E6B3A] flex items-center justify-center text-3xl font-bold shadow-sm">
                ✓
              </div>
              <h2 className="text-2xl font-extrabold text-[#1E6B3A]">{t.successTitle}</h2>
              <p className="text-sm text-[#4A4A55] max-w-md">{t.successSub}</p>
              <div className="mt-4 flex items-center gap-2 text-xs font-semibold text-[#0D47A1] bg-[#EFF6FF] px-4 py-2 rounded-full">
                <span className="inline-block w-2 h-2 rounded-full bg-[#0D47A1] animate-ping" />
                {t.redirecting}
              </div>
            </div>
          ) : (
            <div>
              <div className="mb-6">
                <h1 className="text-2xl font-extrabold text-[#1F2937] tracking-tight mb-2">{t.title}</h1>
                <p className="text-sm text-[#71717A]">{t.sub}</p>
              </div>

              {errorMessage && (
                <div role="alert" className="bg-[#FEE2E2] border border-[#F87171] text-[#B91C1C] text-sm p-4 rounded-xl mb-6 font-semibold">
                  {translateNotif(errorMessage, lang)}
                </div>
              )}

              {paymentStatus === 'expired' && (
                <div role="alert" className="bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] p-4 rounded-xl mb-6 text-sm">
                  <div className="font-bold mb-1">⏰ {t.expiredTitle}</div>
                  <p className="text-xs m-0">{t.expiredSub}</p>
                </div>
              )}

              {expiresAt && remainingSeconds !== null && remainingSeconds > 0 && paymentStatus !== 'expired' && (
                <div className="bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E3A8A] p-4 rounded-xl mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">{t.payDeadline}</div>
                    <div className="text-xs text-[#475569] mt-0.5">
                      {t.deadlinePrefix} {formatLocalDeadline(expiresAt, lang)}
                    </div>
                  </div>
                  <div className="text-2xl font-extrabold font-mono tracking-wider text-[#0D47A1]">
                    {formatCountdown(remainingSeconds)}
                  </div>
                </div>
              )}

              {paymentStatus === 'pending' && (
                <div role="status" className="bg-[#FFF8E1] border border-[#FFE082] text-[#856404] p-4 rounded-xl mb-6 text-sm">
                  <div className="font-bold flex items-center gap-2 mb-1">
                    <span>⏳</span> {t.pendingTitle}
                  </div>
                  <p className="text-xs mb-3">{t.pendingSub}</p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handlePaymentDone(orderId)}
                      disabled={loading}
                      className="px-3 py-1.5 bg-[#856404] text-white text-xs font-bold rounded-lg hover:bg-[#6d5102] transition cursor-pointer"
                    >
                      {loading ? t.checking : t.checkNow}
                    </button>
                    <button
                      type="button"
                      onClick={handlePay}
                      className="px-3 py-1.5 bg-white border border-[#FFE082] text-[#856404] text-xs font-bold rounded-lg hover:bg-[#fff3cd] transition cursor-pointer"
                    >
                      {t.openPopup}
                    </button>
                  </div>
                </div>
              )}

              {/* Ringkasan Paket Terpilih */}
              <div className="mb-6">
                <label className="text-xs font-bold uppercase tracking-wider text-[#71717A] block mb-3">
                  {t.summaryLbl}
                </label>
                {pkgLoading || !selectedPkg ? (
                  <div className="h-32 bg-[#F3F6FA] rounded-2xl animate-pulse" />
                ) : (
                  <div className="bg-gradient-to-br from-[#F8FAFC] to-[#EFF6FF] border border-[#BFDBFE] rounded-2xl p-5 shadow-xs">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#DBEAFE]">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-extrabold text-lg text-[#1F2937]">{selectedPkg.name}</span>
                          <span className="bg-[#0D47A1] text-white text-[11px] font-bold px-2 py-0.5 rounded-full">
                            {t.yourChoice}
                          </span>
                        </div>
                        <p className="text-xs text-[#64748B]">{t.chosenAtReg}</p>
                      </div>
                      <div className="text-left sm:text-right">
                        <span className="text-xs text-[#64748B] block">{t.totalBill}</span>
                        <span className="text-2xl font-extrabold text-[#0D47A1] tracking-tight">
                          {formatPrice(selectedPkg.price)}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-4 text-xs">
                      <div className="bg-white/80 border border-[#E2E8F0] p-3 rounded-xl">
                        <span className="text-[#64748B] block mb-1">{t.userCap}</span>
                        <span className="font-bold text-[#1E293B] text-sm">{t.upToAccounts(selectedPkg.max_users)}</span>
                      </div>
                      <div className="bg-white/80 border border-[#E2E8F0] p-3 rounded-xl">
                        <span className="text-[#64748B] block mb-1">{t.activeDur}</span>
                        <span className="font-bold text-[#1E293B] text-sm">{t.days(selectedPkg.duration_days)}</span>
                      </div>
                      <div className="col-span-2 sm:col-span-1 bg-white/80 border border-[#E2E8F0] p-3 rounded-xl">
                        <span className="text-[#64748B] block mb-1">{t.billStatus}</span>
                        <span className="font-bold text-[#D97706] text-sm flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-[#F59E0B] animate-pulse" />
                          {t.awaitingPay}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-3">
                <button
                  type="button"
                  onClick={handlePay}
                  disabled={paying || loading || !selectedPkg}
                  className="w-full py-3.5 px-4 bg-[#0D47A1] hover:bg-[#0A3880] text-white font-extrabold text-base rounded-xl transition shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {paying ? (
                    <>
                      <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>{t.preparing}</span>
                    </>
                  ) : (
                    <span>{paymentStatus === 'expired' ? t.repayNow : t.payNow}</span>
                  )}
                </button>
              </div>

              <div className="mt-6 pt-4 border-t border-[#F1F5F9] flex items-center justify-center gap-2 text-xs text-[#94A3B8]">
                <span>🔒</span>
                <span>{t.secureFoot}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
