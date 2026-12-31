import { useState, useEffect, useCallback } from 'react'
import { Link, useParams } from 'react-router-dom'
import AdminLayout from '../components/layout/AdminLayout'
import { getDashboard } from '../services/adminService'
import { getPackages, checkout } from '../services/packageService'
import { getMyInvoices } from '../services/invoiceService'
import api from '../services/api'
import { useAuth } from '../hooks/useAuth'
import { useLang } from '../hooks/useLang'
import { translateNotif, extractApiError } from '../utils/i18n'
import { getAdminBasePath } from '../utils/tenant'

const formatPrice = (price) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(Number(price || 0))

const formatDate = (dateStr, lang) => {
  if (!dateStr) return '—'
  try {
    return new Date(dateStr).toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-US', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  } catch {
    return String(dateStr).slice(0, 10)
  }
}

const getDaysLeft = (dateStr) => {
  if (!dateStr) return null
  const end = new Date(dateStr)
  if (Number.isNaN(end.getTime())) return null
  end.setHours(23, 59, 59, 999)
  const diff = Math.ceil((end.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
  return Math.max(0, diff)
}

const TEXT = {
  en: {
    title: 'Subscription',
    subtitle: 'Manage your active plan, user quota, and subscription renewals',
    loading: 'Loading subscription details…',
    errorTitle: 'Failed to load subscription',
    retry: 'Try again',
    activeBadge: 'Active Plan',
    statusActive: 'Active',
    cycleLabel: 'Billing cycle',
    validUntil: 'Active until',
    daysLeft: (d) => `${d} days remaining`,
    quotaTitle: 'User Quota',
    quotaSub: (used, limit) => `${used} of ${limit} accounts used`,
    quotaLeft: (n) => `${n} slots remaining (tutors & students)`,
    quotaHint: 'Admin bimbel accounts are not counted toward your user quota.',
    unpaidAlert: (n) => `You have ${n} unpaid invoice(s). Finish payment from the Invoices page so you do not create duplicate bills.`,
    goInvoices: 'Open Invoices',
    plansTitle: 'Renew, Upgrade, or Downgrade Plan',
    plansSub: 'Choose a package below to renew your active period or switch your user capacity.',
    currentTag: 'Current Plan',
    days: (n) => `${n} days`,
    maxUsers: (n) => `Up to ${n} users`,
    renewBtn: 'Renew Plan',
    upgradeBtn: 'Upgrade Plan',
    downgradeBtn: 'Downgrade Plan',
    selectBtn: 'Select & Pay Plan',
    quotaExceededBtn: 'User Quota Exceeded',
    quotaExceededNote: (used, limit) => `Current users (${used}) exceed this plan's limit (${limit}). Deactivate excess users first to downgrade.`,
    downgradeNote: 'New plan period starts immediately upon payment.',
    downgradeDaysLimitNote: (d) => `Downgrade is only available within 7 days of expiry / H-7 (${d} days left).`,
    renewDaysLimitNote: (d) => `Renewal is only available when ≤ 25 days remain (${d} days left). Only upgrades are allowed right now.`,
    confirmRenewTitle: 'Confirm Plan Renewal',
    confirmUpgradeTitle: 'Confirm Plan Upgrade',
    confirmDowngradeTitle: 'Confirm Plan Downgrade',
    confirmCurrentLbl: 'Current plan',
    confirmTargetLbl: 'Selected plan',
    confirmCurrentTimeLbl: 'Current active period',
    confirmNewTimeLbl: 'New active period',
    confirmTimeValue: (daysLeft, until) => `${daysLeft} day(s) remaining (until ${until})`,
    confirmNewTimeValue: (days, estEnd) => `${days} days from payment confirmation (est. until ${estEnd})`,
    confirmRenewTimeValue: (days, estEnd) => `+${days} days after current expiry (est. until ${estEnd})`,
    confirmRenewBody: (next, price, days, curUntil, estEnd) =>
      `Renewing ${next} (${price}) adds ${days} days from your current expiry (${curUntil}), extending active period until est. ${estEnd}. Proceed to Midtrans?`,
    confirmDowngradeBody: (cur, next, limit, daysLeft, until) =>
      `You are switching from ${cur} to ${next} (up to ${limit} users).${daysLeft > 0 ? ` Your remaining ${daysLeft} day(s) (until ${until}) from the previous plan will be replaced once payment succeeds.` : ''}`,
    confirmDefaultBody: (next, price, days, estEnd) =>
      `Proceed to Midtrans checkout for ${next} (${price} / ${days} days, active until est. ${estEnd} from payment confirmation)?`,
    confirmCancel: 'Cancel',
    confirmProceed: 'Yes, Continue to Payment',
    processing: 'Processing…',
    emptyPlans: 'No subscription packages are currently available.',
    paySuccess: 'Subscription renewed successfully! Your active period has been updated.',
    payPending: 'Payment is being processed. Check your invoice status in Invoices if needed.',
    payError: 'Payment failed or could not be completed.',
    snapMissing: 'Midtrans Snap is not loaded yet. Please refresh and check your connection.',
  },
  id: {
    title: 'Langganan',
    subtitle: 'Kelola paket aktif, kuota pengguna, dan perpanjangan langganan bimbel Anda',
    loading: 'Memuat informasi langganan…',
    errorTitle: 'Gagal memuat data langganan',
    retry: 'Coba lagi',
    activeBadge: 'Paket Aktif',
    statusActive: 'Aktif',
    cycleLabel: 'Siklus tagihan',
    validUntil: 'Aktif sampai',
    daysLeft: (d) => `Sisa ${d} hari`,
    quotaTitle: 'Kuota Pengguna',
    quotaSub: (used, limit) => `${used} dari ${limit} pengguna terpakai`,
    quotaLeft: (n) => `Tersisa ${n} slot akun (tutor & siswa)`,
    quotaHint: 'Akun admin bimbel tidak memotong kuota pengguna paket.',
    unpaidAlert: (n) => `Anda memiliki ${n} tagihan yang belum dibayar. Selesaikan pembayaran di menu Tagihan agar tidak membuat invoice ganda.`,
    goInvoices: 'Buka Tagihan',
    plansTitle: 'Perpanjang, Upgrade, atau Downgrade Paket',
    plansSub: 'Pilih paket di bawah ini untuk memperpanjang masa aktif atau menyesuaikan kapasitas pengguna.',
    currentTag: 'Paket Saat Ini',
    days: (n) => `${n} hari`,
    maxUsers: (n) => `Maks. ${n} pengguna`,
    renewBtn: 'Perpanjang Paket',
    upgradeBtn: 'Upgrade Paket',
    downgradeBtn: 'Downgrade Paket',
    selectBtn: 'Pilih & Bayar Paket',
    quotaExceededBtn: 'Kuota Melebihi Batas',
    quotaExceededNote: (used, limit) => `Jumlah tutor & siswa saat ini (${used}) melebihi batas paket ini (${limit}). Kurangi pengguna terlebih dahulu untuk downgrade.`,
    downgradeNote: 'Masa aktif paket baru berlaku sejak pembayaran dikonfirmasi.',
    downgradeDaysLimitNote: (d) => `Downgrade paket hanya tersedia saat H-7 / sisa masa aktif ≤ 7 hari (sisa saat ini: ${d} hari).`,
    renewDaysLimitNote: (d) => `Perpanjangan paket hanya tersedia jika sisa masa aktif ≤ 25 hari (sisa saat ini: ${d} hari). Saat ini hanya upgrade yang diperbolehkan.`,
    confirmRenewTitle: 'Konfirmasi Perpanjangan Paket',
    confirmUpgradeTitle: 'Konfirmasi Upgrade Paket',
    confirmDowngradeTitle: 'Konfirmasi Downgrade Paket',
    confirmCurrentLbl: 'Paket saat ini',
    confirmTargetLbl: 'Paket dipilih',
    confirmCurrentTimeLbl: 'Masa aktif saat ini',
    confirmNewTimeLbl: 'Masa aktif baru',
    confirmTimeValue: (daysLeft, until) => `Sisa ${daysLeft} hari (berakhir ${until})`,
    confirmNewTimeValue: (days, estEnd) => `${days} hari sejak pembayaran dikonfirmasi (perkiraan s.d. ${estEnd})`,
    confirmRenewTimeValue: (days, estEnd) => `+${days} hari setelah jatuh tempo lama (perkiraan s.d. ${estEnd})`,
    confirmRenewBody: (next, price, days, curUntil, estEnd) =>
      `Perpanjangan ${next} (${price}) akan menambah ${days} hari dari jatuh tempo saat ini (${curUntil}), sehingga aktif hingga perkiraan ${estEnd}. Lanjutkan ke Midtrans?`,
    confirmDowngradeBody: (cur, next, limit, daysLeft, until) =>
      `Anda akan beralih dari ${cur} ke ${next} (maks. ${limit} pengguna).${daysLeft > 0 ? ` Sisa ${daysLeft} hari (berakhir ${until}) dari paket sebelumnya akan tergantikan setelah pembayaran berhasil.` : ''}`,
    confirmDefaultBody: (next, price, days, estEnd) =>
      `Lanjutkan ke pembayaran Midtrans untuk ${next} (${price} / ${days} hari, aktif hingga perkiraan ${estEnd} sejak pembayaran dikonfirmasi)?`,
    confirmCancel: 'Batal',
    confirmProceed: 'Ya, Lanjutkan Pembayaran',
    processing: 'Memproses…',
    emptyPlans: 'Belum ada paket langganan yang tersedia saat ini.',
    paySuccess: 'Pembayaran berhasil! Masa aktif langganan Anda sudah diperbarui.',
    payPending: 'Pembayaran sedang diproses. Anda dapat memantau statusnya di menu Tagihan.',
    payError: 'Pembayaran gagal atau dibatalkan.',
    snapMissing: 'Midtrans Snap belum siap. Pastikan koneksi internet aktif lalu muat ulang halaman.',
  },
}

export default function AdminSubscription() {
  const { lang, setLang } = useLang()
  const t = TEXT[lang]
  const { user, refreshUser } = useAuth()
  const { slug: routeSlug } = useParams()
  const baseAdmin = getAdminBasePath(user, routeSlug)

  const [plan, setPlan] = useState(null)
  const [packages, setPackages] = useState([])
  const [unpaidCount, setUnpaidCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [payingPkgId, setPayingPkgId] = useState(null)
  const [confirmPkg, setConfirmPkg] = useState(null)
  const [notice, setNotice] = useState('')
  const [payError, setPayError] = useState('')

  const fetchSnapshot = useCallback(async () => {
    const [dashRes, pkgRes, invRes] = await Promise.all([
      getDashboard(),
      getPackages(),
      getMyInvoices().catch(() => ({ data: [] })),
    ])
    const nextPlan = dashRes.data?.data?.plan ?? dashRes.data?.plan ?? {}
    const pkgData = pkgRes.data?.data ?? pkgRes.data ?? []
    const invData = invRes.data?.data ?? invRes.data ?? []
    const unpaid = Array.isArray(invData) ? invData.filter((i) => i.status === 'unpaid').length : 0
    return {
      plan: nextPlan,
      packages: Array.isArray(pkgData) ? pkgData : [],
      unpaid,
    }
  }, [])

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const snap = await fetchSnapshot()
      setPlan(snap.plan)
      setPackages(snap.packages)
      setUnpaidCount(snap.unpaid)
    } catch (err) {
      setError(extractApiError(err, 'Gagal memuat data langganan.'))
    } finally {
      setLoading(false)
    }
  }, [fetchSnapshot])

  useEffect(() => {
    let alive = true
    fetchSnapshot()
      .then((snap) => {
        if (!alive) return
        setPlan(snap.plan)
        setPackages(snap.packages)
        setUnpaidCount(snap.unpaid)
      })
      .catch((err) => {
        if (alive) setError(extractApiError(err, 'Gagal memuat data langganan.'))
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => { alive = false }
  }, [fetchSnapshot])

  const handleCheckout = async (pkg) => {
    setPayingPkgId(pkg.id)
    setPayError('')
    setNotice('')
    try {
      const res = await checkout(pkg.id)
      const data = res.data?.data ?? res.data ?? {}
      const token = data.snap_token
      const orderId = data.order_id || data.invoice_number

      if (!token) {
        setPayError(t.payError)
        return
      }

      // Mock fallback untuk environment dev tanpa credential Midtrans aktif
      if (String(token).startsWith('mock_snap_')) {
        await api.post('/checkout/check', { order_id: orderId, mock_confirm: true })
        if (refreshUser) await refreshUser()
        setNotice(t.paySuccess)
        loadData()
        return
      }

      if (!window.snap) {
        setPayError(t.snapMissing)
        return
      }

      window.snap.pay(token, {
        onSuccess: async () => {
          try {
            if (orderId) await api.post('/checkout/check', { order_id: orderId })
            if (refreshUser) await refreshUser()
          } catch { /* ignore */ }
          setNotice(t.paySuccess)
          loadData()
        },
        onPending: () => {
          setNotice(t.payPending)
          loadData()
        },
        onError: () => {
          setPayError(t.payError)
        },
        onClose: () => {},
      })
    } catch (err) {
      setPayError(extractApiError(err, 'Gagal memproses langganan.'))
    } finally {
      setPayingPkgId(null)
    }
  }

  const usersUsed = plan?.users_used ?? 0
  const usersLimit = Math.max(1, plan?.users_limit ?? 1)
  const usersPercent = Math.min(100, Math.round((usersUsed / usersLimit) * 100))
  const usersLeft = Math.max(0, usersLimit - usersUsed)
  const daysLeft = getDaysLeft(plan?.active_until)

  const latestSub = user?.tenant?.latest_subscription || user?.subscriptions?.[0]
  const currentPkgId = latestSub?.package_id || latestSub?.package?.id
  const currentPkg = packages.find((p) => (currentPkgId ? Number(p.id) === Number(currentPkgId) : p.name === plan?.name))
  const currentPrice = currentPkg ? Number(currentPkg.price) : null

  return (
    <AdminLayout lang={lang} setLang={setLang}>
      <div data-menu="subscription" className="p-1 sm:p-3 xl:p-5 flex flex-col gap-6">
        {/* Header */}
        <div className="admin-banner flex flex-col gap-1">
          <h1 className="m-0 text-[24px] sm:text-[28px] font-extrabold tracking-[-0.02em]">{t.title}</h1>
          <p className="m-0 text-sm text-[#5F6368]">{t.subtitle}</p>
        </div>

        {payError && (
          <div role="alert" className="px-4 py-3 rounded-xl bg-[#FDE7E5] border border-[#FECACA] text-[#8A1C12] text-sm font-semibold flex items-center justify-between gap-3">
            <span>{translateNotif(payError, lang)}</span>
            <button type="button" onClick={() => setPayError('')} className="bg-transparent border-0 text-[#8A1C12] font-bold cursor-pointer">✕</button>
          </div>
        )}

        {notice && (
          <div role="status" className="px-4 py-3 rounded-xl bg-[#E6F4EA] border border-[#CEEAD6] text-[#1E6B3A] text-sm font-bold flex items-center justify-between gap-3">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice('')} className="bg-transparent border-0 text-[#1E6B3A] font-bold cursor-pointer">✕</button>
          </div>
        )}

        {loading ? (
          <div className="flex items-center gap-3 py-12 text-[#5F6368]">
            <div className="w-5 h-5 border-2 border-[#0D47A1] border-t-transparent rounded-full animate-spin flex-none" />
            <span className="text-sm">{t.loading}</span>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center gap-4 py-14 text-center bg-white border border-[#E6E6EA] rounded-[18px] p-6">
            <p className="m-0 font-bold text-[18px]">{t.errorTitle}</p>
            <p className="m-0 text-sm text-[#5F6368]">{translateNotif(error, lang)}</p>
            <button
              type="button"
              onClick={loadData}
              className="h-10 px-5 rounded-xl bg-[#0D47A1] text-white font-bold text-sm border-0 cursor-pointer hover:bg-[#0a3880] transition"
            >
              {t.retry}
            </button>
          </div>
        ) : (
          <>
            {/* Unpaid invoice reminder */}
            {unpaidCount > 0 && (
              <div className="bg-[#FEF3C7] border border-[#FDE68A] rounded-[16px] p-4 flex flex-wrap items-center justify-between gap-3">
                <p className="m-0 text-sm font-semibold text-[#92400E]">{t.unpaidAlert(unpaidCount)}</p>
                <Link
                  to={`${baseAdmin}/invoices`}
                  className="inline-flex items-center h-9 px-4 rounded-xl bg-[#92400E] text-white no-underline text-xs font-bold hover:bg-[#78350F] transition flex-none"
                >
                  {t.goInvoices} →
                </Link>
              </div>
            )}

            {/* Current plan & user quota */}
            <section className="admin-plans grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-5">
              <div className="bg-white border border-[#E6E6EA] rounded-[18px] p-5 sm:p-6 flex flex-col gap-4 justify-between">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex flex-col gap-1.5">
                    <span className="inline-flex items-center gap-1.5 self-start text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#E6F4EA] text-[#1E6B3A]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#1E8E3E]" />
                      {t.statusActive}
                    </span>
                    <h2 className="m-0 text-[22px] sm:text-[24px] font-extrabold text-[#1F2937]">
                      {plan?.name ?? '—'}
                    </h2>
                  </div>

                  {daysLeft !== null && (
                    <span className="text-xs font-bold px-3 py-1.5 rounded-full bg-[#EEF4FF] text-[#0D47A1]">
                      {t.daysLeft(daysLeft)}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-[#ECECF0]">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs font-semibold text-[#5F6368]">{t.cycleLabel}</span>
                    <span className="text-sm font-bold text-[#1F2937]">{plan?.billing_cycle ?? 'Bulanan'}</span>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs font-semibold text-[#5F6368]">{t.validUntil}</span>
                    <span className="font-mono text-sm font-bold text-[#1F2937]">{formatDate(plan?.active_until, lang)}</span>
                  </div>
                </div>
              </div>

              <div className="bg-white border border-[#E6E6EA] rounded-[18px] p-5 sm:p-6 flex flex-col gap-3 justify-between">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-extrabold text-[#1F2937]">{t.quotaTitle}</span>
                  <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-full bg-[#EEF4FF] text-[#0D47A1]">
                    {usersPercent}%
                  </span>
                </div>

                <div className="flex flex-col gap-2">
                  <div className="font-mono text-[26px] font-bold leading-none text-[#1F2937]">
                    {usersUsed} <span className="text-base font-semibold text-[#5F6368]">/ {usersLimit}</span>
                  </div>
                  <div className="h-2.5 bg-[#E6EEF9] rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${usersPercent >= 90 ? 'bg-[#B42318]' : 'bg-[#0D47A1]'}`}
                      style={{ width: `${usersPercent}%` }}
                    />
                  </div>
                  <span className="text-xs font-semibold text-[#4A4A55]">{t.quotaLeft(usersLeft)}</span>
                </div>

                <p className="m-0 text-[11px] text-[#5F6368] pt-2 border-t border-[#ECECF0]">
                  {t.quotaHint}
                </p>
              </div>
            </section>

            {/* Available packages */}
            <section className="flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <h2 className="m-0 text-[19px] font-extrabold text-[#1F2937]">{t.plansTitle}</h2>
                <p className="m-0 text-sm text-[#5F6368]">{t.plansSub}</p>
              </div>

              {packages.length === 0 ? (
                <div className="bg-white border border-[#E6E6EA] rounded-[18px] p-8 text-center text-sm text-[#5F6368]">
                  {t.emptyPlans}
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
                  {packages.map((pkg) => {
                    const isCurrent = currentPkgId
                      ? Number(pkg.id) === Number(currentPkgId)
                      : pkg.name === plan?.name
                    const exceedsQuota = !isCurrent && usersUsed > Number(pkg.max_users || 0)
                    const isDowngrade = !isCurrent && (
                      Number(pkg.max_users) < Number(usersLimit) ||
                      (currentPrice !== null && Number(pkg.price) < currentPrice)
                    )
                    const lockedByDowngradeDays = isDowngrade && daysLeft !== null && daysLeft > 7 && Boolean(currentPkg)
                    const lockedByRenewDays = isCurrent && daysLeft !== null && daysLeft > 25 && Boolean(currentPkg)
                    const lockedByDaysLimit = lockedByDowngradeDays || lockedByRenewDays
                    const isBusy = payingPkgId === pkg.id

                    let btnLabel = t.selectBtn
                    if (isBusy) btnLabel = t.processing
                    else if (isCurrent) btnLabel = t.renewBtn
                    else if (exceedsQuota) btnLabel = t.quotaExceededBtn
                    else if (isDowngrade) btnLabel = t.downgradeBtn
                    else if (currentPkg) btnLabel = t.upgradeBtn

                    return (
                      <div
                        key={pkg.id}
                        className={`admin-plan bg-white rounded-[18px] p-5 sm:p-6 flex flex-col gap-4 border transition-all ${
                          isCurrent
                            ? 'border-[#0D47A1] ring-2 ring-[#0D47A1]/10'
                            : 'border-[#E6E6EA] hover:border-[#BFDBFE]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="m-0 text-[17px] font-extrabold text-[#1F2937]">{pkg.name}</h3>
                          {isCurrent && (
                            <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#EEF4FF] text-[#0D47A1] flex-none">
                              {t.currentTag}
                            </span>
                          )}
                        </div>

                        <div className="flex items-baseline gap-1.5">
                          <span className="font-mono text-[24px] font-extrabold text-[#0D47A1]">
                            {formatPrice(pkg.price)}
                          </span>
                          <span className="text-xs font-semibold text-[#5F6368]">/ {t.days(pkg.duration_days)}</span>
                        </div>

                        <div className="flex flex-wrap gap-2 text-xs font-semibold text-[#1F2937]">
                          <span className="px-2.5 py-1 rounded-lg bg-[#F3F6FA]">
                            {t.maxUsers(pkg.max_users)}
                          </span>
                        </div>

                        {pkg.description && (
                          <p className="m-0 text-xs leading-relaxed text-[#5F6368] flex-1">
                            {pkg.description}
                          </p>
                        )}

                        {exceedsQuota ? (
                          <p className="m-0 text-[11px] leading-snug font-semibold text-[#B42318] bg-[#FDE7E5] rounded-lg px-3 py-2">
                            {t.quotaExceededNote(usersUsed, pkg.max_users)}
                          </p>
                        ) : lockedByDowngradeDays ? (
                          <p className="m-0 text-[11px] leading-snug font-semibold text-[#92400E] bg-[#FEF3C7] rounded-lg px-3 py-2">
                            {t.downgradeDaysLimitNote(daysLeft)}
                          </p>
                        ) : lockedByRenewDays ? (
                          <p className="m-0 text-[11px] leading-snug font-semibold text-[#92400E] bg-[#FEF3C7] rounded-lg px-3 py-2">
                            {t.renewDaysLimitNote(daysLeft)}
                          </p>
                        ) : isDowngrade && daysLeft > 0 ? (
                          <p className="m-0 text-[11px] leading-snug text-[#5F6368]">
                            {t.downgradeNote}
                          </p>
                        ) : null}

                        <button
                          type="button"
                          disabled={Boolean(payingPkgId) || exceedsQuota || lockedByDaysLimit}
                          onClick={() => setConfirmPkg({ pkg, isCurrent, isDowngrade })}
                          className={`mt-auto h-11 rounded-xl font-bold text-sm cursor-pointer transition border-0 disabled:opacity-60 disabled:cursor-not-allowed ${
                            isCurrent
                              ? 'bg-[#EEF4FF] text-[#0D47A1] hover:bg-[#DBEAFE]'
                              : exceedsQuota || lockedByDaysLimit
                                ? 'bg-[#E5E7EB] text-[#6B7280]'
                                : isDowngrade
                                  ? 'bg-[#D97706] text-white hover:bg-[#B45309]'
                                  : 'bg-[#0D47A1] text-white hover:bg-[#0a3880]'
                          }`}
                        >
                          {btnLabel}
                        </button>
                      </div>
                    )
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </div>

      {confirmPkg && (() => {
        const renewFromOldEnd = confirmPkg.isCurrent && daysLeft > 0 && plan?.active_until
        const baseMs = renewFromOldEnd ? new Date(plan.active_until).getTime() : Date.now()
        const estEndFormatted = formatDate(
          new Date(baseMs + Number(confirmPkg.pkg.duration_days || 30) * 86400000).toISOString(),
          lang,
        )
        const curUntilFormatted = formatDate(plan?.active_until, lang)

        return (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pkg-confirm-title"
          onClick={() => setConfirmPkg(null)}
        >
          <div
            className="bg-white border border-[#E6E6EA] rounded-2xl shadow-2xl max-w-md w-full p-5 sm:p-6 flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="pkg-confirm-title" className="m-0 text-lg font-extrabold text-[#1F2937]">
              {confirmPkg.isCurrent
                ? t.confirmRenewTitle
                : confirmPkg.isDowngrade
                  ? t.confirmDowngradeTitle
                  : t.confirmUpgradeTitle}
            </h3>

            <div className="bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl p-3.5 flex flex-col gap-2 text-xs">
              <div className="flex justify-between gap-3">
                <span className="text-[#6B7280] font-semibold">{t.confirmCurrentLbl}</span>
                <span className="font-bold text-[#1F2937] text-right">{plan?.name ?? '—'}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-[#6B7280] font-semibold">{t.confirmCurrentTimeLbl}</span>
                <span className="font-semibold text-[#374151] text-right">
                  {daysLeft !== null
                    ? t.confirmTimeValue(daysLeft, curUntilFormatted)
                    : curUntilFormatted}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-[#6B7280] font-semibold">{t.confirmTargetLbl}</span>
                <span className="font-extrabold text-[#0D47A1] text-right">
                  {confirmPkg.pkg.name} · {formatPrice(confirmPkg.pkg.price)}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-[#6B7280] font-semibold">{t.confirmNewTimeLbl}</span>
                <span className="font-semibold text-[#1E6B3A] text-right">
                  {renewFromOldEnd
                    ? t.confirmRenewTimeValue(confirmPkg.pkg.duration_days, estEndFormatted)
                    : t.confirmNewTimeValue(confirmPkg.pkg.duration_days, estEndFormatted)}
                </span>
              </div>
            </div>

            <p
              className={`m-0 text-xs leading-relaxed rounded-xl p-3 font-medium ${
                confirmPkg.isDowngrade
                  ? 'bg-[#FEF3C7] border border-[#FDE68A] text-[#92400E]'
                  : 'bg-[#EEF4FF] border border-[#DBEAFE] text-[#1E3A8A]'
              }`}
            >
              {confirmPkg.isDowngrade
                ? t.confirmDowngradeBody(
                    plan?.name ?? '—',
                    confirmPkg.pkg.name,
                    confirmPkg.pkg.max_users,
                    daysLeft ?? 0,
                    curUntilFormatted,
                  )
                : renewFromOldEnd
                  ? t.confirmRenewBody(
                      confirmPkg.pkg.name,
                      formatPrice(confirmPkg.pkg.price),
                      confirmPkg.pkg.duration_days,
                      curUntilFormatted,
                      estEndFormatted,
                    )
                  : t.confirmDefaultBody(
                      confirmPkg.pkg.name,
                      formatPrice(confirmPkg.pkg.price),
                      confirmPkg.pkg.duration_days,
                      estEndFormatted,
                    )}
            </p>

            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmPkg(null)}
                className="h-10 px-4 rounded-xl border border-[#CBD5E1] bg-white text-[#374151] text-xs sm:text-sm font-bold cursor-pointer hover:bg-[#F3F4F6] transition"
              >
                {t.confirmCancel}
              </button>
              <button
                type="button"
                onClick={() => {
                  const chosen = confirmPkg.pkg
                  setConfirmPkg(null)
                  handleCheckout(chosen)
                }}
                className="h-10 px-4 rounded-xl border-0 bg-[#0D47A1] text-white text-xs sm:text-sm font-bold cursor-pointer hover:bg-[#0a3880] transition"
              >
                {t.confirmProceed}
              </button>
            </div>
          </div>
        </div>
        )
      })()}
    </AdminLayout>
  )
}
