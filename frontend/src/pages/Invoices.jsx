import { useState, useEffect } from 'react'
import AdminLayout from '../components/layout/AdminLayout'
import { useAuth } from '../hooks/useAuth'
import { useLang } from '../hooks/useLang'
import { translateNotif, extractApiError } from '../utils/i18n'
import { getMyInvoices, cancelInvoice } from '../services/invoiceService'
import api from '../services/api'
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
    title: 'Billing History',
    subtitle: 'Subscription invoice history for your bimbel',
    totalInv: 'Total Invoices',
    paid: 'Paid',
    unpaid: 'Unpaid',
    cancelled: 'Cancelled',
    totalAmt: 'Total Amount',
    listTitle: 'Invoice List',
    unpaidBadge: 'unpaid',
    loading: 'Loading data...',
    retry: 'Try again',
    empty: 'No invoices yet.',
    colNo: 'Invoice No.',
    colPlan: 'Plan',
    colAmount: 'Amount',
    colDue: 'Due Date',
    colPaidAt: 'Paid On',
    colStatus: 'Status',
    colAction: 'Action',
    processing: 'Processing...',
    payBtn: 'Pay',
    cancelBtn: 'Cancel',
    cancelling: 'Cancelling...',
    cancelConfirmTitle: 'Cancel Invoice?',
    cancelConfirmBody: (invNo, pkg) => `Are you sure you want to cancel invoice ${invNo} (${pkg})? Cancelled invoices cannot be paid.`,
    cancelConfirmNo: 'Keep Invoice',
    cancelConfirmYes: 'Yes, Cancel Invoice',
    cancelSuccess: 'Invoice has been cancelled.',
    printBtn: 'Print',
  },
  id: {
    title: 'Riwayat Tagihan',
    subtitle: 'Riwayat invoice langganan bimbel Anda',
    totalInv: 'Total Invoice',
    paid: 'Lunas',
    unpaid: 'Belum Bayar',
    cancelled: 'Dibatalkan',
    totalAmt: 'Total Tagihan',
    listTitle: 'Daftar Invoice',
    unpaidBadge: 'belum dibayar',
    loading: 'Memuat data...',
    retry: 'Coba lagi',
    empty: 'Belum ada invoice.',
    colNo: 'No. Invoice',
    colPlan: 'Paket',
    colAmount: 'Nominal',
    colDue: 'Jatuh Tempo',
    colPaidAt: 'Dibayar',
    colStatus: 'Status',
    colAction: 'Aksi',
    processing: 'Memproses...',
    payBtn: 'Bayar',
    cancelBtn: 'Batalkan',
    cancelling: 'Membatalkan...',
    cancelConfirmTitle: 'Batalkan Invoice?',
    cancelConfirmBody: (invNo, pkg) => `Yakin ingin membatalkan invoice ${invNo} (${pkg})? Invoice yang sudah dibatalkan tidak dapat dibayar lagi.`,
    cancelConfirmNo: 'Kembali',
    cancelConfirmYes: 'Ya, Batalkan',
    cancelSuccess: 'Invoice berhasil dibatalkan.',
    printBtn: 'Cetak',
  },
}

const getSnapToken = (invoiceId) => api.post(`/invoices/${invoiceId}/pay`)

export default function Invoices() {
  const { lang, setLang } = useLang()
  const { user, refreshUser } = useAuth()
  const t = TEXT[lang]
  const [invoices, setInvoices] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [payNotice, setPayNotice] = useState('')
  const [payError, setPayError] = useState('')
  const [payingId, setPayingId] = useState(null)
  const [cancellingId, setCancellingId] = useState(null)
  const [confirmCancelInv, setConfirmCancelInv] = useState(null)
  const [printingInv, setPrintingInv] = useState(null)

  const loadInvoices = () => {
    setLoading(true)
    setError('')
    getMyInvoices()
      .then((res) => {
        const data = res.data?.data ?? res.data ?? []
        setInvoices(Array.isArray(data) ? data : [])
      })
      .catch((err) => setError(extractApiError(err, 'Gagal memuat invoice.')))
      .finally(() => setLoading(false))
  }

  useEffect(() => { loadInvoices() }, [])

  const handlePay = async (inv) => {
    setPayingId(inv.id)
    setPayError('')
    setPayNotice('')
    try {
      let token = inv.snap_token
      let orderId = inv.invoice_number
      if (!token) {
        const payRes = await getSnapToken(inv.id)
        token = payRes.data?.data?.snap_token ?? payRes.data?.snap_token
        orderId = payRes.data?.data?.order_id ?? orderId
      }

      if (!token) {
        setPayError('Gagal mendapatkan token pembayaran. Hubungi admin.')
        return
      }

      if (!window.snap) {
        setPayError('Midtrans Snap belum dimuat. Pastikan koneksi internet aktif.')
        return
      }

      window.snap.pay(token, {
        onSuccess: async () => {
          try {
            if (orderId) {
              await api.post('/checkout/check', { order_id: orderId })
            }
            if (refreshUser) await refreshUser()
          } catch { /* ignore */ }
          setPayNotice('Pembayaran berhasil diproses!')
          loadInvoices()
        },
        onPending: () => {
          loadInvoices()
        },
        onError: () => {
          setPayError('Pembayaran gagal. Silakan coba lagi.')
        },
        onClose: () => {},
      })
    } catch (err) {
      setPayError(extractApiError(err, 'Gagal memproses pembayaran.'))
    } finally {
      setPayingId(null)
    }
  }

  const handleCancelInvoice = async (inv) => {
    setCancellingId(inv.id)
    setPayError('')
    setPayNotice('')
    try {
      await cancelInvoice(inv.id)
      setConfirmCancelInv(null)
      setPayNotice(t.cancelSuccess)
      loadInvoices()
    } catch (err) {
      setPayError(extractApiError(err, 'Gagal membatalkan invoice.'))
      setConfirmCancelInv(null)
    } finally {
      setCancellingId(null)
    }
  }

  const stats = {
    total: invoices.length,
    paid: invoices.filter((i) => i.status === 'paid').length,
    unpaid: invoices.filter((i) => i.status === 'unpaid').length,
    totalAmount: invoices
      .filter((i) => i.status !== 'cancelled')
      .reduce((sum, i) => sum + Number(i.amount), 0),
  }

  return (
    <AdminLayout lang={lang} setLang={setLang}>
      <div data-menu="invoices" className="p-1 sm:p-3 xl:p-5 flex flex-col gap-6">

        {/* Header */}
        <div className="admin-banner flex flex-col gap-1">
          <h1 className="m-0 text-[24px] sm:text-[28px] font-extrabold tracking-[-0.02em]">
            {t.title}
          </h1>
          <span className="text-sm text-[#5F6368]">
            {t.subtitle}
          </span>
        </div>

        {payError && (
          <div role="alert" className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-semibold flex items-center justify-between gap-2">
            <span>{translateNotif(payError, lang)}</span>
            <button type="button" onClick={() => setPayError('')} className="bg-transparent border-0 text-red-700 font-bold cursor-pointer">✕</button>
          </div>
        )}

        {payNotice && (
          <div role="status" className="px-4 py-3 rounded-xl bg-[#E6F4EA] border border-[#CEEAD6] text-[#1E6B3A] text-sm font-bold flex items-center justify-between gap-2">
            <span>{translateNotif(payNotice, lang)}</span>
            <button type="button" onClick={() => setPayNotice('')} className="bg-transparent border-0 text-[#1E6B3A] font-bold cursor-pointer">✕</button>
          </div>
        )}

        {/* Summary cards */}
        <div className="admin-bills grid grid-cols-2 xl:grid-cols-4 gap-3">
          {[
            { label: t.totalInv, value: stats.total, bg: 'bg-white',
              icon: 'M5 22V2l3 2 4-2 4 2 3-2v20l-3-2-4 2-4-2z M9 9h6 M9 14h4' },
            { label: t.paid, value: stats.paid, bg: 'bg-[#E6F4EA]',
              icon: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M7.5 12l3 3 6-6' },
            { label: t.unpaid, value: stats.unpaid, bg: 'bg-[#FDE7E5]',
              icon: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 6v6l4 2' },
            { label: t.totalAmt, value: formatAmount(stats.totalAmount), bg: 'bg-[#EEF4FF]',
              icon: 'M20 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0 0 4h15a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5 M22 11h-5a3 3 0 0 0 0 6h5 M17 14h.1' },
          ].map((s) => (
            <div key={s.label} className={`${s.bg} border border-[#E6E6EA] rounded-[18px] p-5 flex flex-col gap-2 hover:shadow-[0_8px_24px_rgba(13,71,161,0.08)] hover:border-[#BFDBFE] transition-all`}>
              <span className="bill-icon" aria-hidden="true">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <path d={s.icon} />
                </svg>
              </span>
              <div className="min-w-0 flex flex-col gap-1">
                <span className="bill-value tabular-nums text-[28px] leading-none font-bold text-[#1F2937]">{s.value}</span>
                <span className="text-[13px] font-medium text-[#5F6368]">{s.label}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Invoice table */}
        <section aria-labelledby="inv-h" className="bg-white border border-[#E6E6EA] rounded-[18px] overflow-hidden">
          <div className="px-4 sm:px-6 py-4 sm:py-5 border-b border-[#ECECF0] flex flex-wrap items-center justify-between gap-3">
            <h2 id="inv-h" className="m-0 text-[19px] font-extrabold">{t.listTitle}</h2>
            {stats.unpaid > 0 && (
              <span className="text-[13px] font-semibold text-[#8A1C12] bg-[#FDE7E5] px-3 py-1.5 rounded-full">
                {stats.unpaid} {t.unpaidBadge}
              </span>
            )}
          </div>

          {loading ? (
            <div className="px-6 py-12 flex items-center justify-center gap-3 text-[#5F6368]">
              <div className="w-5 h-5 border-2 border-[#0D47A1] border-t-transparent rounded-full animate-spin" />
              <span className="text-sm">{t.loading}</span>
            </div>
          ) : error ? (
            <div className="px-6 py-8 text-center">
              <p className="text-[#8A1C12] text-sm font-semibold mb-3">{translateNotif(error, lang)}</p>
              <button
                type="button"
                onClick={loadInvoices}
                className="h-10 px-4 rounded-[10px] border-0 bg-[#0D47A1] text-white font-bold text-sm cursor-pointer hover:bg-[#0a3880] transition"
              >
                {t.retry}
              </button>
            </div>
          ) : invoices.length === 0 ? (
            <div className="px-6 py-12 text-center text-[#5F6368]">{t.empty}</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] border-collapse text-sm">
                <thead>
                  <tr className="text-left text-[#5F6368] text-[12px] uppercase tracking-widest">
                    <th className="px-6 py-3 font-bold">{t.colNo}</th>
                    <th className="px-3 py-3 font-bold">{t.colPlan}</th>
                    <th className="px-3 py-3 font-bold">{t.colAmount}</th>
                    <th className="px-3 py-3 font-bold">{t.colDue}</th>
                    <th className="px-3 py-3 font-bold">{t.colPaidAt}</th>
                    <th className="px-3 py-3 font-bold">{t.colStatus}</th>
                    <th className="px-6 py-3 font-bold text-right">{t.colAction}</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((inv) => {
                    const isUnpaid = inv.status === 'unpaid' || inv.status === 'pending'
                    const isPaying = payingId === inv.id
                    return (
                      <tr key={inv.id} className="border-t border-[#F2F2F5] hover:bg-[#FAFAFB] transition">
                        <td className="px-6 py-4 font-mono text-[13px] font-semibold text-[#0D47A1]">
                          {inv.invoice_number}
                        </td>
                        <td className="px-3 py-4 text-[#1F2937]">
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
                          <div className="inline-flex items-center justify-end gap-2">
                            {isUnpaid && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handlePay(inv)}
                                  disabled={isPaying || cancellingId === inv.id}
                                  className="h-9 px-3.5 rounded-[10px] border-0 bg-[#0D47A1] text-white font-bold text-[13px] cursor-pointer hover:bg-[#0a3880] transition disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center gap-1.5"
                                >
                                  {isPaying ? (
                                    <>
                                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin flex-none" />
                                      {t.processing}
                                    </>
                                  ) : (
                                    <>
                                      <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true" className="flex-none">
                                        <path d="M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z M2 10h20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                      </svg>
                                      {t.payBtn}
                                    </>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmCancelInv(inv)}
                                  disabled={isPaying || cancellingId === inv.id}
                                  className="h-9 px-3.5 rounded-[10px] border border-[#FECACA] bg-[#FEF2F2] text-[#B42318] font-bold text-[13px] cursor-pointer hover:bg-[#FEE2E2] transition disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center gap-1.5"
                                >
                                  {cancellingId === inv.id ? t.cancelling : t.cancelBtn}
                                </button>
                              </>
                            )}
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
                          </div>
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

      {confirmCancelInv && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-inv-title"
          onClick={() => !cancellingId && setConfirmCancelInv(null)}
        >
          <div
            className="bg-white border border-[#E6E6EA] rounded-2xl shadow-2xl max-w-md w-full p-5 sm:p-6 flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="cancel-inv-title" className="m-0 text-lg font-extrabold text-[#1F2937]">
              {t.cancelConfirmTitle}
            </h3>
            <p className="m-0 text-sm leading-relaxed text-[#4B5563]">
              {t.cancelConfirmBody(
                confirmCancelInv.invoice_number,
                confirmCancelInv.subscription?.package?.name || '—',
              )}
            </p>
            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={Boolean(cancellingId)}
                onClick={() => setConfirmCancelInv(null)}
                className="h-10 px-4 rounded-xl border border-[#CBD5E1] bg-white text-[#374151] text-xs sm:text-sm font-bold cursor-pointer hover:bg-[#F3F4F6] transition"
              >
                {t.cancelConfirmNo}
              </button>
              <button
                type="button"
                disabled={Boolean(cancellingId)}
                onClick={() => handleCancelInvoice(confirmCancelInv)}
                className="h-10 px-4 rounded-xl border-0 bg-[#B42318] text-white text-xs sm:text-sm font-bold cursor-pointer hover:bg-[#912018] transition disabled:opacity-60"
              >
                {cancellingId ? t.cancelling : t.cancelConfirmYes}
              </button>
            </div>
          </div>
        </div>
      )}

      <InvoicePrintModal
        invoice={printingInv}
        user={user}
        lang={lang}
        onClose={() => setPrintingInv(null)}
      />
    </AdminLayout>
  )
}
