import { useState, useEffect, useCallback } from 'react'
import SuperAdminLayout from '../components/layout/SuperAdminLayout'
import { useLang } from '../hooks/useLang'
import api from '../services/api'

const TEXT = {
  en: {
    title: 'Service health',
    subtitle: 'Live platform health checks, refreshed every 60 seconds',
    allOk: 'All services running',
    partialIssue: 'Service disruption detected',
    checking: 'Checking services…',
    refresh: 'Check now',
    lastChecked: 'Last checked',
    responseMs: 'Latency',
    healthy: 'Operational',
    degraded: 'Degraded',
    down: 'Unavailable',
    servicesHeading: 'Platform endpoints',
    tenantsHeading: 'Bimbel workspace health',
    colBimbel: 'Bimbel',
    colUsers: 'Users / limit',
    colPlan: 'Plan',
    colEndDate: 'Valid until',
    colStatus: 'Workspace status',
    noTenants: 'No bimbels registered yet.',
    svcAuth: 'Authentication & API',
    svcAuthDesc: 'Session validation and core API gateway',
    svcTenant: 'Tenant & Subscription DB',
    svcTenantDesc: 'Workspace provisioning and quota tracking',
    svcBilling: 'Billing & Invoices',
    svcBillingDesc: 'Invoice ledger and payment status sync',
    svcPackages: 'Subscription Catalog',
    svcPackagesDesc: 'Public & admin subscription plan API',
  },
  id: {
    title: 'Kondisi layanan',
    subtitle: 'Pemeriksaan kesehatan platform secara langsung, diperbarui setiap 60 detik',
    allOk: 'Semua layanan berjalan',
    partialIssue: 'Terdeteksi gangguan layanan',
    checking: 'Memeriksa layanan…',
    refresh: 'Periksa sekarang',
    lastChecked: 'Terakhir diperiksa',
    responseMs: 'Latensi',
    healthy: 'Berjalan normal',
    degraded: 'Melambat',
    down: 'Bermasalah',
    servicesHeading: 'Status endpoint layanan',
    tenantsHeading: 'Kesehatan workspace bimbel',
    colBimbel: 'Bimbel',
    colUsers: 'Pengguna / batas',
    colPlan: 'Paket',
    colEndDate: 'Berlaku hingga',
    colStatus: 'Status workspace',
    noTenants: 'Belum ada bimbel terdaftar.',
    svcAuth: 'Autentikasi & API Inti',
    svcAuthDesc: 'Validasi sesi dan gateway API utama',
    svcTenant: 'Database Tenant & Langganan',
    svcTenantDesc: 'Status workspace aktif dan kuota pengguna',
    svcBilling: 'Tagihan & Pembayaran',
    svcBillingDesc: 'Sinkronisasi invoice dan status pembayaran',
    svcPackages: 'Katalog Paket',
    svcPackagesDesc: 'Layanan daftar paket langganan',
  },
}

const BADGE_CLASS = {
  healthy: 'bg-[#E6F4EA] text-[#1E6B3A]',
  degraded: 'bg-[#FCEFC9] text-[#6B4A00]',
  down: 'bg-[#FDE7E5] text-[#8A1C12]',
}

function fmtDate(iso, lang) {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-US', {
      day: 'numeric', month: 'short', year: 'numeric',
    })
  } catch {
    return iso
  }
}

async function probeEndpoint(path) {
  const start = performance.now()
  try {
    const res = await api.get(path)
    const ms = Math.round(performance.now() - start)
    return {
      ok: true,
      status: ms > 2500 ? 'degraded' : 'healthy',
      latencyMs: ms,
      payload: res.data?.data ?? res.data,
    }
  } catch {
    const ms = Math.round(performance.now() - start)
    return {
      ok: false,
      status: 'down',
      latencyMs: ms,
      payload: null,
    }
  }
}

export default function SuperAdminHealth() {
  const { lang, setLang } = useLang()
  const t = TEXT[lang] || TEXT.id

  const [checking, setChecking] = useState(true)
  const [lastCheckedAt, setLastCheckedAt] = useState(null)
  const [checks, setChecks] = useState([])
  const [tenants, setTenants] = useState([])

  const runHealthChecks = useCallback(async () => {
    setChecking(true)
    const [meRes, tenantsRes, invoicesRes, packagesRes] = await Promise.all([
      probeEndpoint('/me'),
      probeEndpoint('/admin/tenants'),
      probeEndpoint('/admin/invoices'),
      probeEndpoint('/packages'),
    ])

    const tenantList = Array.isArray(tenantsRes.payload) ? tenantsRes.payload : []
    const invoiceList = Array.isArray(invoicesRes.payload) ? invoicesRes.payload : []
    const pkgList = Array.isArray(packagesRes.payload) ? packagesRes.payload : []

    const activeCount = tenantList.filter((x) => (x.status || '').toLowerCase() === 'aktif').length
    const paidInv = invoiceList.filter((x) => (x.status || '').toLowerCase() === 'paid').length

    setTenants(tenantList)
    setChecks([
      {
        key: 'auth',
        name: t.svcAuth,
        desc: t.svcAuthDesc,
        endpoint: '/api/me',
        ...meRes,
        detail: meRes.ok ? 'HTTP 200 OK' : 'Connection error',
      },
      {
        key: 'tenants',
        name: t.svcTenant,
        desc: t.svcTenantDesc,
        endpoint: '/api/admin/tenants',
        ...tenantsRes,
        detail: tenantsRes.ok
          ? (lang === 'id' ? `${activeCount}/${tenantList.length} aktif` : `${activeCount}/${tenantList.length} active`)
          : 'Connection error',
      },
      {
        key: 'billing',
        name: t.svcBilling,
        desc: t.svcBillingDesc,
        endpoint: '/api/admin/invoices',
        ...invoicesRes,
        detail: invoicesRes.ok
          ? (lang === 'id' ? `${paidInv}/${invoiceList.length} lunas` : `${paidInv}/${invoiceList.length} paid`)
          : 'Connection error',
      },
      {
        key: 'packages',
        name: t.svcPackages,
        desc: t.svcPackagesDesc,
        endpoint: '/api/packages',
        ...packagesRes,
        detail: packagesRes.ok
          ? (lang === 'id' ? `${pkgList.length} paket tersedia` : `${pkgList.length} plans available`)
          : 'Connection error',
      },
    ])
    setLastCheckedAt(new Date())
    setChecking(false)
  }, [lang, t.svcAuth, t.svcAuthDesc, t.svcBilling, t.svcBillingDesc, t.svcPackages, t.svcPackagesDesc, t.svcTenant, t.svcTenantDesc])

  useEffect(() => {
    runHealthChecks()
    const timer = setInterval(runHealthChecks, 60_000)
    return () => clearInterval(timer)
  }, [runHealthChecks])

  const allOk = checks.length > 0 && checks.every((c) => c.ok)
  const anyDown = checks.some((c) => !c.ok)

  return (
    <SuperAdminLayout lang={lang} setLang={setLang}>
      <div className="flex flex-col gap-6">
        {/* Page Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h1 className="m-0 text-[28px] font-extrabold tracking-[-0.02em]">{t.title}</h1>
            <span className="text-sm text-[#5F6368]">{t.subtitle}</span>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <span className={`inline-flex items-center gap-2 text-sm font-bold px-3.5 py-2 rounded-full ${
              anyDown ? 'text-[#8A1C12] bg-[#FDE7E5]' : 'text-[#1E6B3A] bg-[#E6F4EA]'
            }`}>
              <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                <circle cx="5" cy="5" r="5" fill={anyDown ? '#B42318' : '#1E8E3E'} />
              </svg>
              {checking && checks.length === 0 ? t.checking : (allOk ? t.allOk : t.partialIssue)}
            </span>

            <button
              type="button"
              onClick={runHealthChecks}
              disabled={checking}
              className="h-10 px-4 rounded-xl border border-[#C7C7CF] bg-white text-[#1F2937] font-bold text-sm cursor-pointer hover:bg-[#F3F6FA] transition disabled:opacity-60 inline-flex items-center gap-2"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true" className={checking ? 'animate-spin' : ''}>
                <path d="M21 12a9 9 0 1 1-2.6-6.4L21 8 M21 3v5h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {t.refresh}
            </button>
          </div>
        </div>

        {/* Service Cards */}
        <section aria-labelledby="svc-health-h" className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 id="svc-health-h" className="m-0 text-[16px] font-extrabold text-[#1F2937]">{t.servicesHeading}</h2>
            {lastCheckedAt && (
              <span className="text-xs font-mono text-[#5F6368]">
                {t.lastChecked}: {lastCheckedAt.toLocaleTimeString(lang === 'id' ? 'id-ID' : 'en-US')}
              </span>
            )}
          </div>

          <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-4">
            {checks.map((c) => (
              <div key={c.key} className="bg-white border border-[#E6E6EA] rounded-2xl p-5 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-[15px] text-[#1F2937]">{c.name}</div>
                    <div className="text-xs text-[#5F6368] mt-0.5">{c.desc}</div>
                  </div>
                  <span className={`flex-none text-[11px] font-bold px-2.5 py-1 rounded-full ${BADGE_CLASS[c.status]}`}>
                    {t[c.status]}
                  </span>
                </div>

                <div className="pt-2.5 border-t border-[#F2F2F5] flex items-center justify-between text-xs">
                  <span className="font-mono text-[#5F6368]">{c.detail}</span>
                  <span className="font-mono font-bold text-[#1F2937]">
                    {t.responseMs}: {c.latencyMs} ms
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Tenant Workspace Health Table */}
        <section aria-labelledby="tenant-health-h" className="bg-white border border-[#E6E6EA] rounded-[18px] overflow-hidden">
          <h2 id="tenant-health-h" className="m-0 px-6 py-5 text-[18px] font-extrabold border-b border-[#ECECF0]">
            {t.tenantsHeading}
          </h2>
          {tenants.length === 0 ? (
            <p className="px-6 py-5 text-sm text-[#5F6368] m-0">
              {checking ? t.checking : t.noTenants}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-sm">
                <thead>
                  <tr className="text-left text-[#5F6368] text-[12px] uppercase tracking-widest">
                    <th className="px-6 py-3 font-bold">{t.colBimbel}</th>
                    <th className="px-3 py-3 font-bold">{t.colPlan}</th>
                    <th className="px-3 py-3 font-bold">{t.colUsers}</th>
                    <th className="px-3 py-3 font-bold">{t.colEndDate}</th>
                    <th className="px-6 py-3 font-bold text-right">{t.colStatus}</th>
                  </tr>
                </thead>
                <tbody>
                  {tenants.map((item) => {
                    const sub = item.latest_subscription
                    const pkg = sub?.package
                    const rawStatus = (item.status || '').toLowerCase()
                    const subStatus = (sub?.status || '').toLowerCase()
                    const isExpired =
                      rawStatus === 'nonaktif' ||
                      subStatus === 'kedaluwarsa' ||
                      subStatus === 'expired' ||
                      (sub?.end_date ? new Date(sub.end_date).setHours(23, 59, 59, 999) < Date.now() : false)
                    const isHealthy = rawStatus === 'aktif' && !isExpired
                    const used = item.users_count ?? item.users?.length ?? 0
                    const limit = pkg?.max_users ?? '∞'

                    return (
                      <tr key={item.id} className="border-t border-[#F2F2F5]">
                        <td className="px-6 py-3.5 font-bold">{item.name}</td>
                        <td className="px-3 py-3.5">{pkg?.name || '—'}</td>
                        <td className="px-3 py-3.5 font-mono">{used} / {limit}</td>
                        <td className="px-3 py-3.5 font-mono text-[13px]">{fmtDate(sub?.end_date, lang)}</td>
                        <td className="px-6 py-3.5 text-right">
                          <span className={`inline-flex items-center gap-1.5 text-[12px] font-bold px-2.5 py-1 rounded-full ${
                            isHealthy ? BADGE_CLASS.healthy : BADGE_CLASS.down
                          }`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${isHealthy ? 'bg-[#1E8E3E]' : 'bg-[#B42318]'}`} />
                            {isHealthy
                              ? (lang === 'id' ? 'Aktif & Normal' : 'Active & Healthy')
                              : (lang === 'id' ? (isExpired ? 'Kedaluwarsa / Terkunci' : item.status) : (isExpired ? 'Expired / Locked' : item.status))}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </SuperAdminLayout>
  )
}
