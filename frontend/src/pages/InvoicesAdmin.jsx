import { useState, useEffect } from 'react'
import SuperAdminLayout from '../components/layout/SuperAdminLayout'
import { useLang } from '../hooks/useLang'
import { getAllInvoices } from '../services/invoiceService'
import InvoicePrintModal from '../components/InvoicePrintModal'

const formatDate = (dateStr, lang) => {
  if (!dateStr) return '—'
  return new Date(dateStr).toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-US', {
    day: 'numeric', month: 'short', year: 'numeric',
  })
}

const formatAmount = (amount) => {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(Number(amount))
}

const TEXT = {
  en: {
    title: 'All Invoices',
    subtitle: 'Revenue report across all bimbels',
    totalInv: 'Total Invoices',
    paid: 'Paid',
    unpaid: 'Unpaid',
    cancelled: 'Cancelled',
    totalRev: 'Total Revenue',
    listTitle: 'Invoice List',
    all: 'All',
    loading: 'Loading data...',
    empty: 'No invoices found.',
    colNo: 'Invoice No.',
    colBimbel: 'Bimbel',
    colPlan: 'Plan',
    colAmount: 'Amount',
    colDue: 'Due Date',
    colPaidAt: 'Paid On',
    colStatus: 'Status',
    colAction: 'Action',
    printBtn: 'Print',
  },
  id: {
    title: 'Semua Invoice',
    subtitle: 'Laporan pemasukan dari seluruh bimbel',
    totalInv: 'Total Invoice',
    paid: 'Lunas',
    unpaid: 'Belum Bayar',
    cancelled: 'Dibatalkan',
    totalRev: 'Total Pemasukan',
    listTitle: 'Daftar Invoice',
    all: 'Semua',
    loading: 'Memuat data...',
    empty: 'Tidak ada invoice.',
    colNo: 'No. Invoice',
    colBimbel: 'Bimbel',
    colPlan: 'Paket',
    colAmount: 'Nominal',
    colDue: 'Jatuh Tempo',
    colPaidAt: 'Dibayar',
    colStatus: 'Status',
    colAction: 'Aksi',
    printBtn: 'Cetak',
  },
}

export default function InvoicesAdmin() {
  const { lang, setLang } = useLang()
  const t = TEXT[lang]
  const [invoices, setInvoices] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')
  const [printingInv, setPrintingInv] = useState(null)

  useEffect(() => {
    getAllInvoices()
      .then((res) => {
        const data = res.data?.data ?? res.data ?? []
        setInvoices(Array.isArray(data) ? data : [])
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const filtered = filter === 'all'
    ? invoices
    : invoices.filter((i) => i.status === filter)

  const stats = {
    total: invoices.length,
    paid: invoices.filter((i) => i.status === 'paid').length,
    unpaid: invoices.filter((i) => i.status === 'unpaid').length,
    totalPaid: invoices
      .filter((i) => i.status === 'paid')
      .reduce((sum, i) => sum + Number(i.amount), 0),
  }

  return (
    <SuperAdminLayout lang={lang} setLang={setLang}>
      <div className="flex flex-col gap-6">

        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h1 className="m-0 text-[28px] font-extrabold tracking-[-0.02em]">
              {t.title}
            </h1>
            <span className="text-sm text-[#5F6368]">
              {t.subtitle}
            </span>
          </div>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-4">
          {[
            { label: t.totalInv, value: stats.total, color: 'text-[#1F2937]', bg: 'bg-white' },
            { label: t.paid, value: stats.paid, color: 'text-[#1E6B3A]', bg: 'bg-[#E6F4EA]' },
            { label: t.unpaid, value: stats.unpaid, color: 'text-[#8A1C12]', bg: 'bg-[#FDE7E5]' },
            { label: t.totalRev, value: formatAmount(stats.totalPaid), color: 'text-[#0D47A1]', bg: 'bg-[#EEF4FF]' },
          ].map((s) => (
            <div key={s.label} className={`${s.bg} border border-[#E6E6EA] rounded-2xl p-5 flex flex-col gap-1.5`}>
              <span className="text-[13px] font-semibold text-[#5F6368]">{s.label}</span>
              <span className={`font-mono text-[26px] font-semibold ${s.color}`}>{s.value}</span>
            </div>
          ))}
        </div>

        {/* Filter + Table */}
        <section aria-labelledby="inv-h" className="bg-white border border-[#E6E6EA] rounded-[18px] overflow-hidden">
          <div className="px-6 py-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#ECECF0]">
            <h2 id="inv-h" className="m-0 text-[19px] font-extrabold">{t.listTitle}</h2>
            <div className="flex gap-2">
              {[
                { key: 'all', label: t.all },
                { key: 'paid', label: t.paid },
                { key: 'unpaid', label: t.unpaid },
              ].map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setFilter(f.key)}
                  className={`h-9 px-4 rounded-full text-sm font-bold cursor-pointer border transition ${
                    filter === f.key
                      ? 'bg-[#0D47A1] text-white border-[#0D47A1]'
                      : 'bg-white text-[#1F2937] border-[#C7C7CF] hover:border-[#0D47A1]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="px-6 py-12 text-center text-[#5F6368]">{t.loading}</div>
          ) : filtered.length === 0 ? (
            <div className="px-6 py-12 text-center text-[#5F6368]">{t.empty}</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-sm">
                <thead>
                  <tr className="text-left text-[#5F6368] text-[12px] uppercase tracking-widest">
                    <th className="px-6 py-3 font-bold">{t.colNo}</th>
                    <th className="px-3 py-3 font-bold">{t.colBimbel}</th>
                    <th className="px-3 py-3 font-bold">{t.colPlan}</th>
                    <th className="px-3 py-3 font-bold">{t.colAmount}</th>
                    <th className="px-3 py-3 font-bold">{t.colDue}</th>
                    <th className="px-3 py-3 font-bold">{t.colPaidAt}</th>
                    <th className="px-3 py-3 font-bold">{t.colStatus}</th>
                    <th className="px-6 py-3 font-bold text-right">{t.colAction}</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((inv) => (
                    <tr key={inv.id} className="border-t border-[#F2F2F5]">
                      <td className="px-6 py-4 font-mono text-[13px] font-semibold text-[#0D47A1]">
                        {inv.invoice_number}
                      </td>
                      <td className="px-3 py-4 font-semibold">
                        {inv.tenant?.name || '—'}
                      </td>
                      <td className="px-3 py-4 text-[#5F6368]">
                        {inv.subscription?.package?.name || '—'}
                      </td>
                      <td className="px-3 py-4 font-mono font-semibold">
                        {formatAmount(inv.amount)}
                      </td>
                      <td className="px-3 py-4 text-[#5F6368]">
                        {formatDate(inv.due_date, lang)}
                      </td>
                      <td className="px-3 py-4 text-[#5F6368]">
                        {formatDate(inv.paid_at, lang)}
                      </td>
                      <td className="px-3 py-4">
                        <span className={`text-[12px] font-bold px-2.5 py-1.5 rounded-full ${
                          inv.status === 'paid'
                            ? 'bg-[#E6F4EA] text-[#1E6B3A]'
                            : inv.status === 'cancelled'
                              ? 'bg-[#F3F4F6] text-[#4B5563]'
                              : 'bg-[#FDE7E5] text-[#8A1C12]'
                        }`}>
                          {inv.status === 'paid'
                            ? t.paid
                            : inv.status === 'cancelled'
                              ? t.cancelled
                              : t.unpaid}
                        </span>
                      </td>
                      <td className="px-6 py-3 text-right">
                        {inv.status !== 'cancelled' ? (
                          <button
                            type="button"
                            onClick={() => setPrintingInv(inv)}
                            className="h-9 px-3.5 rounded-[10px] border border-[#C7C7CF] bg-white text-[#1F2937] font-bold text-[13px] cursor-pointer hover:border-[#0D47A1] hover:text-[#0D47A1] hover:bg-[#EEF4FF]/40 transition inline-flex items-center gap-1.5"
                          >
                            <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true" className="flex-none">
                              <path d="M6 9V2h12v7 M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2 M6 14h12v8H6z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                            {t.printBtn}
                          </button>
                        ) : (
                          <span className="text-xs text-[#9CA3AF]">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

      </div>

      <InvoicePrintModal
        invoice={printingInv}
        user={null}
        lang={lang}
        onClose={() => setPrintingInv(null)}
      />
    </SuperAdminLayout>
  )
}
