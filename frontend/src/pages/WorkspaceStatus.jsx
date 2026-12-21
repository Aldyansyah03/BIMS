import { useState, useEffect, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { useLang } from '../hooks/useLang'
import { getAdminBasePath } from '../utils/tenant'
import { usePackages } from '../hooks/usePackages'
import { extractApiError } from '../utils/i18n'
import { setStoredUser } from '../utils/authStorage'
import api from '../services/api'

const formatPrice = (price) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(price)

const TEXT = {
  en: {
    logout: 'Log out',
    statesAria: 'Workspace states',
    prototype: 'Prototype state',
    contact: 'Contact BIMS support',
    renewTitle: 'Renewal information',
    plan: 'Plan', perMonth: '/ month', ended: 'Ended on', billing: 'Billing', unpaid: 'Due',
    renewHow: 'Select a subscription package below and pay via Midtrans. Your workspace and all existing data reactivate automatically once payment succeeds.',
    choosePkg: 'Choose renewal package',
    renewBtn: 'Renew via Midtrans',
    renewing: 'Opening Midtrans…',
    tutorExpiredNote: 'Please contact your Bimbel Admin to renew the subscription.',
    tabs: {
      pending: 'Pending',
      expired: 'Expired',
      rejected: 'Rejected',
      denied: 'Access denied',
    },
    states: {
      pending: {
        status: 'Pending',
        title: 'Your registration is being reviewed',
        body: 'Bimbel Pelita Nusantara was registered on 12 Oct 2026. The workspace switches on once the BIMS Super Admin approves it, and we will email you.',
        cta: 'Back to home', href: '/',
        foot: 'No classes, materials or users can be created yet.',
      },
      expired: {
        status: 'Subscription ended',
        title: 'Learning features are paused',
        body: "Your bimbel's subscription has ended. All your data is kept safe. Admin Bimbel can still open the profile and renewal information.",
        cta: 'Open subscription', href: '#',
        foot: 'Everything returns exactly as it was after renewal.',
      },
      rejected: {
        status: 'Rejected',
        title: 'Registration was not approved',
        body: 'Reason from the Super Admin: the workspace address and the bimbel name did not match the supporting details. You can register again with corrected details.',
        cta: 'Register again', href: '/register',
        foot: 'No data was created for this registration.',
      },
      denied: {
        status: '403',
        title: "You don't have access to this page",
        body: "This page belongs to another bimbel or to a role you don't have. Nothing was shown or changed.",
        cta: 'Back to my home', href: '/student',
        foot: 'This attempt is recorded in the access log.',
      },
    },
  },
  id: {
    logout: 'Keluar',
    statesAria: 'Status ruang kerja',
    prototype: 'Status prototipe',
    contact: 'Hubungi tim BIMS',
    renewTitle: 'Informasi perpanjangan',
    plan: 'Paket', perMonth: '/ bulan', ended: 'Berakhir pada', billing: 'Tagihan', unpaid: 'Jatuh tempo',
    renewHow: 'Pilih paket langganan di bawah dan bayar melalui Midtrans. Ruang kerja serta seluruh data lama otomatis aktif kembali setelah pembayaran berhasil.',
    choosePkg: 'Pilih paket perpanjangan',
    renewBtn: 'Perpanjang via Midtrans',
    renewing: 'Membuka Midtrans…',
    tutorExpiredNote: 'Silakan hubungi Admin Bimbel Anda untuk memperpanjang langganan.',
    tabs: {
      pending: 'Menunggu',
      expired: 'Kedaluwarsa',
      rejected: 'Ditolak',
      denied: 'Akses ditolak',
    },
    states: {
      pending: {
        status: 'Menunggu',
        title: 'Pendaftaran sedang ditinjau',
        body: 'Bimbel Pelita Nusantara terdaftar pada 12 Okt 2026. Ruang kerja aktif setelah Super Admin BIMS menyetujuinya, dan kami akan mengirim email.',
        cta: 'Kembali ke beranda', href: '/',
        foot: 'Belum bisa membuat kelas, materi, atau pengguna.',
      },
      expired: {
        status: 'Langganan berakhir',
        title: 'Fitur belajar sedang dijeda',
        body: 'Langganan bimbel Anda sudah berakhir. Semua data tetap tersimpan aman. Admin Bimbel masih bisa membuka profil dan informasi perpanjangan.',
        cta: 'Buka langganan', href: '#',
        foot: 'Semua kembali seperti semula setelah diperpanjang.',
      },
      rejected: {
        status: 'Ditolak',
        title: 'Pendaftaran tidak disetujui',
        body: 'Alasan dari Super Admin: alamat ruang kerja dan nama bimbel tidak sesuai dengan data pendukung. Anda dapat mendaftar ulang dengan data yang diperbaiki.',
        cta: 'Daftar ulang', href: '/register',
        foot: 'Tidak ada data yang dibuat dari pendaftaran ini.',
      },
      denied: {
        status: '403',
        title: 'Anda tidak memiliki akses ke halaman ini',
        body: 'Halaman ini milik bimbel lain atau peran yang bukan milik Anda. Tidak ada data yang ditampilkan atau diubah.',
        cta: 'Kembali ke beranda saya', href: '/student',
        foot: 'Percobaan ini tercatat di log akses.',
      },
    },
  },
}

const STATE_CONFIG = {
  pending: {
    badge: 'bg-[#FCEFC9] text-[#6B4A00]',
    iconWrap: 'bg-[#FCEFC9] text-[#6B4A00]',
    icon: 'M6 2h12 M6 22h12 M7 2v4a5 5 0 0 0 10 0V2 M7 22v-4a5 5 0 0 1 10 0v4',
  },
  expired: {
    badge: 'bg-[#FDE7E5] text-[#8A1C12]',
    iconWrap: 'bg-[#FDE7E5] text-[#8A1C12]',
    icon: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M10 9v6 M14 9v6',
  },
  rejected: {
    badge: 'bg-[#FDE7E5] text-[#8A1C12]',
    iconWrap: 'bg-[#FDE7E5] text-[#8A1C12]',
    icon: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M15 9l-6 6 M9 9l6 6',
  },
  denied: {
    badge: 'bg-[#F1F1F4] text-[#1F2937]',
    iconWrap: 'bg-[#F1F1F4] text-[#1F2937]',
    icon: 'M5 11h14v10H5z M8 11V7a4 4 0 0 1 8 0v4',
  },
}

export default function WorkspaceStatus() {
  const { lang, setLang } = useLang()
  const { user, setUser, refreshUser, logout } = useAuth()
  const navigate = useNavigate()
  const { packages } = usePackages()

  // Fetch workspace status dari BE berdasarkan tenant user yang login.
  const [wsStatus, setWsStatus]           = useState(null)
  const [statusLoading, setStatusLoading] = useState(true)
  const [selectedPkgId, setSelectedPkgId] = useState('')
  const [renewing, setRenewing]           = useState(false)
  const [renewError, setRenewError]       = useState('')
  const [renewSuccess, setRenewSuccess]   = useState('')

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
    if (packages.length > 0 && !selectedPkgId) {
      const lastPkgId = wsStatus?.package_id || user?.tenant?.latest_subscription?.package_id
      const match = lastPkgId ? packages.find((p) => String(p.id) === String(lastPkgId)) : null
      const chosen = match || packages.find((p) => p.is_featured) || packages[0]
      if (chosen) setSelectedPkgId(String(chosen.id))
    }
  }, [packages, selectedPkgId, wsStatus?.package_id, user?.tenant?.latest_subscription?.package_id])

  const redirectToHome = (userData) => {
    const role = userData?.role
    const tenant = userData?.tenant
    if (role === 'admin_bimbel') {
      const slug = tenant?.slug || (tenant?.name ? tenant.name.toLowerCase().replace(/\s+/g, '-') : '')
      navigate(slug ? `/${slug}/admin/dashboard` : '/admin/dashboard', { replace: true })
    } else if (role === 'tutor') {
      navigate('/tutor', { replace: true })
    } else if (role === 'siswa' || role === 'student') {
      navigate('/student', { replace: true })
    } else {
      navigate('/', { replace: true })
    }
  }

  const mapTenantState = (tenant) => {
    const raw = (tenant?.status || '').toLowerCase()
    const subStatus = (tenant?.latest_subscription?.status || '').toLowerCase()
    const endDate = tenant?.latest_subscription?.end_date
    const isEndDatePast = endDate ? new Date(endDate).setHours(23, 59, 59, 999) < Date.now() : false

    if (raw === 'ditolak' || raw === 'rejected') return 'rejected'
    if (
      raw === 'nonaktif' ||
      raw === 'expired' ||
      raw === 'kedaluwarsa' ||
      subStatus === 'kedaluwarsa' ||
      subStatus === 'expired' ||
      isEndDatePast
    ) {
      return 'expired'
    }
    if (raw === 'menunggu' || raw === 'pending') return 'pending'
    if (raw === 'aktif' || raw === 'active') return 'active'
    return 'pending'
  }

  const checkStatus = useCallback(() => {
    setStatusLoading(true)
    api.get('/me')
      .then((r) => {
        const userData = r.data.data ?? r.data
        const tenant = userData?.tenant
        if (tenant?.status) {
          const mapped = mapTenantState(tenant)

          if (mapped === 'active') {
            if (setUser) setUser(userData)
            setStoredUser(userData)
            redirectToHome(userData)
            return
          }

          const latestSub = tenant.latest_subscription
          setWsStatus({
            status: mapped,
            tenant_name: tenant.name,
            package_id: latestSub?.package_id,
            plan_name: latestSub?.package?.name,
            plan_price: latestSub?.package?.price ? formatPrice(latestSub.package.price) : null,
            expired_at: latestSub?.end_date ? String(latestSub.end_date).slice(0, 10) : null,
          })
          setS(mapped)
        }
      })
      .catch(() => {})
      .finally(() => setStatusLoading(false))
  }, [navigate])

  useEffect(() => {
    checkStatus()

    // Polling berkala jika statusnya masih pending / expired
    const interval = setInterval(() => {
      api.get('/me')
        .then((r) => {
          const userData = r.data.data ?? r.data
          const tenant = userData?.tenant
          if (tenant && mapTenantState(tenant) === 'active') {
            if (setUser) setUser(userData)
            setStoredUser(userData)
            redirectToHome(userData)
          }
        })
        .catch(() => {})
    }, 5000)

    return () => clearInterval(interval)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleRenew = async () => {
    if (!selectedPkgId) return
    setRenewing(true)
    setRenewError('')
    setRenewSuccess('')
    try {
      const res = await api.post('/checkout', { package_id: Number(selectedPkgId) })
      const token = res.data?.data?.snap_token
      const orderId = res.data?.data?.order_id || res.data?.data?.invoice_number

      if (!window.snap || !token) {
        setRenewError('Midtrans Snap belum siap. Muat ulang halaman dan coba lagi.')
        return
      }

      window.snap.pay(token, {
        onSuccess: async () => {
          try {
            const checkRes = await api.post('/checkout/check', { order_id: orderId })
            if (checkRes.data?.paid) {
              const updatedUser = checkRes.data?.data?.user || (refreshUser ? await refreshUser() : null)
              if (updatedUser) {
                setStoredUser(updatedUser)
                if (setUser) setUser(updatedUser)
              }
              setRenewSuccess(checkRes.data?.message || 'Perpanjangan berhasil!')
              redirectToHome(updatedUser || user)
            }
          } catch (e) {
            setRenewError(extractApiError(e, 'Gagal memverifikasi pembayaran perpanjangan.'))
          }
        },
        onPending: () => {},
        onError: () => {
          setRenewError('Pembayaran perpanjangan gagal atau dibatalkan.')
        },
        onClose: () => {
          setRenewing(false)
        },
      })
    } catch (err) {
      setRenewError(extractApiError(err, 'Gagal memulai transaksi perpanjangan.'))
    } finally {
      setRenewing(false)
    }
  }

  // Untuk prototype: bisa switch manual, tapi status real dari BE diutamakan
  const realStatus = wsStatus?.status  // 'pending' | 'expired' | 'rejected' | 'denied' | null
  const [s, setS] = useState('pending') // prototype switcher
  const activeState = realStatus ?? s   // real status diutamakan kalau ada

  const t = TEXT[lang]
  const cur = t.states[activeState] ?? t.states.pending
  const cfg = STATE_CONFIG[activeState] ?? STATE_CONFIG.pending

  const btnOn = 'h-8 min-w-[40px] px-3 rounded-full bg-[#0D47A1] text-white text-sm font-bold border-0 cursor-pointer'
  const btnOff = 'h-8 min-w-[40px] px-3 rounded-full bg-transparent text-[#1F2937] text-sm font-bold border-0 cursor-pointer'

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  return (
    <div className="min-h-screen bg-[#F3F6FA] font-['Plus_Jakarta_Sans',system-ui,sans-serif] text-[#1F2937]">
      {/* Header */}
      <header className="bg-white border-b border-[#E6E6EA] sticky top-0 z-40">
        <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center gap-3 gap-x-5">
          <Link to="/" className="flex items-center no-underline flex-none">
            <img src="/logo.png" alt="BIMS" className="h-8 sm:h-10 w-auto object-contain" />
          </Link>
          <div className="flex-1" />
          <div className="flex gap-0.5 p-[3px] border border-[#E6E6EA] rounded-full items-center bg-[#F3F6FA]">
            <button type="button" onClick={() => setLang('en')} aria-pressed={lang === 'en'} className={lang === 'en' ? btnOn : btnOff}>EN</button>
            <button type="button" onClick={() => setLang('id')} aria-pressed={lang === 'id'} className={lang === 'id' ? btnOn : btnOff}>ID</button>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center h-10 px-4 text-[#1F2937] font-semibold text-sm gap-2 rounded-xl hover:bg-[#F3F6FA] transition cursor-pointer border-0 bg-transparent"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="flex-none">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4 M16 17l5-5-5-5 M21 12H9" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {t.logout}
          </button>
        </div>
      </header>

      <main className="max-w-[1100px] mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-14 flex flex-col gap-7">
        {/* Tab switcher — hanya untuk prototype / development */}
        {!realStatus && (
          <div role="tablist" aria-label={t.statesAria} className="flex flex-wrap gap-2 items-center">
            <span className="font-mono text-[12px] tracking-widest uppercase text-[#5F6368] mr-2">{t.prototype}</span>
            {Object.keys(t.tabs).map((key) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={s === key}
                onClick={() => setS(key)}
                className={`h-11 px-4 rounded-full font-bold text-sm cursor-pointer transition ${
                  s === key
                    ? 'bg-[#0D47A1] text-white border-[1.5px] border-[#0D47A1]'
                    : 'bg-white text-[#1F2937] border-[1.5px] border-[#C7C7CF] hover:border-[#0D47A1]'
                }`}
              >
                {t.tabs[key]}
              </button>
            ))}
          </div>
        )}

        {/* Status card */}
        <section className="max-w-[680px] mx-auto w-full bg-white border border-[#E6E6EA] rounded-[22px] p-5 sm:p-10 flex flex-col gap-5 items-start">
          {/* Icon */}
          <span className={`w-16 h-16 rounded-[18px] flex items-center justify-center ${cfg.iconWrap}`}>
            <svg width="32" height="32" viewBox="0 0 24 24" aria-hidden="true">
              <path d={cfg.icon} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>

          {/* Badge */}
          <span className={`text-[13px] font-bold px-3 py-1.5 rounded-full ${cfg.badge}`}>
            {cur.status}
          </span>

          <h1 className="m-0 text-[30px] font-extrabold tracking-[-0.02em] leading-snug">{cur.title}</h1>
          <p className="m-0 text-base leading-relaxed text-[#4A4A55]">
            {activeState === 'pending' && wsStatus?.tenant_name
              ? (lang === 'id'
                  ? `${wsStatus.tenant_name} terdaftar pada sistem BIMS. Ruang kerja Anda saat ini dalam status terkunci dan akan aktif setelah disetujui Super Admin.`
                  : `${wsStatus.tenant_name} is registered on BIMS. Your workspace is currently locked and will switch on once approved by the Super Admin.`)
              : cur.body}
          </p>

          {/* Renewal info — hanya untuk expired */}
          {activeState === 'expired' && (
            <div className="w-full flex flex-col gap-3 p-5 rounded-[14px] bg-[#F3F6FA]">
              <span className="font-extrabold text-[15px]">{t.renewTitle}</span>
              <dl className="m-0 grid grid-cols-1 sm:grid-cols-[max-content_1fr] gap-x-5 gap-y-1.5 text-sm">
                <dt className="text-[#5F6368]">{t.plan}</dt>
                <dd className="m-0 font-bold">
                  {wsStatus?.plan_name ?? '—'}{wsStatus?.plan_price ? ` · ${wsStatus.plan_price}` : ''}
                </dd>
                <dt className="text-[#5F6368]">{t.ended}</dt>
                <dd className="m-0 font-mono">{wsStatus?.expired_at ?? '—'}</dd>
                <dt className="text-[#5F6368]">{t.billing}</dt>
                <dd className="m-0 font-bold text-[#8A1C12]">{t.unpaid}</dd>
              </dl>
              <span className="text-[13px] leading-relaxed text-[#4A4A55]">
                {user?.role === 'admin_bimbel' ? t.renewHow : t.tutorExpiredNote}
              </span>

              {user?.role === 'admin_bimbel' && packages.length > 0 && (
                <div className="flex flex-col gap-2 pt-2 border-t border-[#E2E8F0]">
                  <label htmlFor="renew-pkg" className="text-xs font-bold uppercase tracking-wider text-[#475569]">
                    {t.choosePkg}
                  </label>
                  <select
                    id="renew-pkg"
                    value={selectedPkgId}
                    onChange={(e) => setSelectedPkgId(e.target.value)}
                    className="h-11 rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-semibold text-[#1F2937] focus:outline-none focus:border-[#0D47A1]"
                  >
                    {packages.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} — {formatPrice(p.price)} ({p.duration_days} {lang === 'id' ? 'hari' : 'days'})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {renewError && (
                <div role="alert" className="p-3 rounded-xl bg-[#FEE2E2] text-[#B91C1C] text-xs font-semibold">
                  {renewError}
                </div>
              )}
              {renewSuccess && (
                <div role="status" className="p-3 rounded-xl bg-[#DCFCE7] text-[#166534] text-xs font-semibold">
                  {renewSuccess}
                </div>
              )}
            </div>
          )}

          {/* CTA buttons */}
          <div className="flex flex-wrap gap-2.5">
            {activeState === 'pending' ? (
              <button
                type="button"
                onClick={checkStatus}
                disabled={statusLoading}
                className="inline-flex items-center h-12 px-5 rounded-xl bg-[#0D47A1] text-white font-bold hover:bg-[#0a3880] transition cursor-pointer border-0 disabled:opacity-50"
              >
                {statusLoading
                  ? (lang === 'id' ? 'Memeriksa...' : 'Checking...')
                  : (lang === 'id' ? '🔄 Cek Status Persetujuan' : '🔄 Check Approval Status')}
              </button>
            ) : activeState === 'expired' && user?.role === 'admin_bimbel' ? (
              <button
                type="button"
                onClick={handleRenew}
                disabled={renewing || !selectedPkgId}
                className="inline-flex items-center h-12 px-5 rounded-xl bg-[#0D47A1] text-white font-bold hover:bg-[#0a3880] transition cursor-pointer border-0 disabled:opacity-50"
              >
                {renewing ? t.renewing : t.renewBtn}
              </button>
            ) : activeState === 'expired' ? (
              <button
                type="button"
                onClick={checkStatus}
                disabled={statusLoading}
                className="inline-flex items-center h-12 px-5 rounded-xl bg-[#0D47A1] text-white font-bold hover:bg-[#0a3880] transition cursor-pointer border-0 disabled:opacity-50"
              >
                {statusLoading
                  ? (lang === 'id' ? 'Memeriksa...' : 'Checking...')
                  : (lang === 'id' ? '🔄 Cek Status Langganan' : '🔄 Check Subscription Status')}
              </button>
            ) : (
              <Link
                to={cur.href}
                className="inline-flex items-center h-12 px-5 rounded-xl bg-[#0D47A1] text-white no-underline font-bold hover:bg-[#0a3880] transition"
              >
                {cur.cta}
              </Link>
            )}
            <a
              href={`mailto:support@bims.id?subject=${encodeURIComponent(
                `[BIMS Support] ${wsStatus?.tenant_name || user?.tenant?.name || 'Workspace'} (${activeState})`
              )}`}
              className="inline-flex items-center h-12 px-[18px] rounded-xl border border-[#1F2937] bg-white text-[#1F2937] font-bold text-[15px] no-underline hover:bg-[#F3F6FA] transition"
            >
              {t.contact}
            </a>
          </div>

          <span className="text-[13px] text-[#5F6368]">{cur.foot}</span>
        </section>
      </main>
    </div>
  )
}
