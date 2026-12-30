import { useRef } from 'react'
import bimsLogo from '../../public/bims.svg?raw'

const invoiceLogo = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(bimsLogo)

const formatDate = (dateStr, lang) => {
  if (!dateStr) return '—'
  try {
    return new Date(dateStr).toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-US', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })
  } catch {
    return String(dateStr).slice(0, 10)
  }
}

const formatAmount = (amount) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(Number(amount || 0))

const esc = (val) =>
  String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

function buildPrintHtml(data) {
  const isPaid = data.isPaid

  return `<!doctype html>
<html lang="${esc(data.lang)}">
<head>
  <meta charset="utf-8" />
  <title>Invoice ${esc(data.invoiceNumber)} - BIMS</title>
  <style>
    @page { size: A4; margin: 14mm 16mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body {
      margin: 0;
      font-family: 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif;
      color: #1F2937;
      background: #ffffff;
      font-size: 13px;
      line-height: 1.5;
    }
    .sheet { max-width: 780px; margin: 0 auto; }
    .kop {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 20px;
      padding-bottom: 14px;
      border-bottom: 3px solid #0D47A1;
      position: relative;
    }
    .kop::after {
      content: '';
      position: absolute;
      left: 0; right: 0; bottom: -6px;
      border-bottom: 1px solid #93C5FD;
    }
    .kop-left { display: flex; align-items: center; gap: 14px; }
    .kop-logo { height: 42px; width: auto; object-fit: contain; }
    .kop-org h1 { margin: 0; font-size: 18px; font-weight: 800; color: #0D47A1; letter-spacing: -0.02em; }
    .kop-org p { margin: 2px 0 0; font-size: 11.5px; color: #4B5563; }
    .kop-right { text-align: right; font-size: 11px; color: #4B5563; }
    .kop-right strong { display: block; color: #1F2937; font-size: 12px; }

    .title-bar {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-top: 26px;
      margin-bottom: 20px;
      gap: 16px;
    }
    .doc-title { margin: 0; font-size: 22px; font-weight: 800; letter-spacing: 0.04em; color: #111827; text-transform: uppercase; }
    .doc-no { margin: 4px 0 0; font-family: 'Consolas', 'Courier New', monospace; font-size: 13.5px; font-weight: 700; color: #0D47A1; }
    .stamp {
      display: inline-block;
      padding: 6px 16px;
      border-radius: 8px;
      font-size: 13px;
      font-weight: 800;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      border: 2px solid ${isPaid ? '#1E8E3E' : '#B42318'};
      color: ${isPaid ? '#1E6B3A' : '#8A1C12'};
      background: ${isPaid ? '#E6F4EA' : '#FDE7E5'};
    }

    .meta-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
      margin-bottom: 22px;
      background: #F8FAFC;
      border: 1px solid #E5E7EB;
      border-radius: 10px;
      padding: 14px 16px;
    }
    .meta-col h3 {
      margin: 0 0 6px;
      font-size: 10.5px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #6B7280;
    }
    .meta-col .name { font-size: 14px; font-weight: 800; color: #111827; margin-bottom: 2px; }
    .meta-row { font-size: 12px; color: #374151; margin: 2px 0; }
    .meta-row span { color: #6B7280; }

    table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
    thead th {
      background: #0D47A1;
      color: #ffffff;
      text-align: left;
      padding: 10px 12px;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
    }
    thead th:last-child, tbody td:last-child { text-align: right; }
    tbody td {
      padding: 12px;
      border-bottom: 1px solid #E5E7EB;
      vertical-align: top;
      font-size: 12.5px;
    }
    .item-title { font-weight: 700; color: #111827; }
    .item-sub { font-size: 11.5px; color: #6B7280; margin-top: 2px; }
    .mono { font-family: 'Consolas', 'Courier New', monospace; }

    .summary-wrap { display: flex; justify-content: flex-end; margin-bottom: 28px; }
    .summary-box { width: 290px; }
    .sum-row {
      display: flex;
      justify-content: space-between;
      padding: 6px 0;
      font-size: 12.5px;
      color: #4B5563;
      border-bottom: 1px solid #F3F4F6;
    }
    .sum-total {
      display: flex;
      justify-content: space-between;
      padding: 10px 12px;
      margin-top: 6px;
      border-radius: 8px;
      background: #EEF4FF;
      color: #0D47A1;
      font-size: 15px;
      font-weight: 800;
    }

    .footer-grid {
      display: grid;
      grid-template-columns: 1.4fr 1fr;
      gap: 24px;
      margin-top: 30px;
      padding-top: 18px;
      border-top: 1px dashed #D1D5DB;
      align-items: end;
    }
    .notes h4 { margin: 0 0 4px; font-size: 11.5px; font-weight: 800; text-transform: uppercase; color: #374151; }
    .notes p { margin: 0; font-size: 11.5px; color: #6B7280; }
    .sign { text-align: center; }
    .sign-label { font-size: 11.5px; color: #6B7280; margin-bottom: 10px; }
    .sign-seal {
      display: inline-block;
      padding: 6px 14px;
      border: 1.5px solid #0D47A1;
      border-radius: 6px;
      font-size: 10.5px;
      font-weight: 800;
      letter-spacing: 0.1em;
      color: #0D47A1;
      background: #EEF4FF;
      margin-bottom: 8px;
    }
    .sign-name { font-size: 12.5px; font-weight: 800; color: #111827; }
    .sign-role { font-size: 11px; color: #6B7280; }
  </style>
</head>
<body>
  <div class="sheet">
    <header class="kop">
      <div class="kop-left">
        <img src="${esc(invoiceLogo)}" alt="BIMS" class="kop-logo" />
        <div class="kop-org">
          <h1>BIMS — Bimbel Management System</h1>
          <p>${esc(data.t.orgTagline)}</p>
        </div>
      </div>
      <div class="kop-right">
        <strong>${esc(data.t.orgEntity)}</strong>
        <div>support@bims.id · https://bims.id</div>
        <div>${esc(data.t.orgSub)}</div>
      </div>
    </header>

    <section class="title-bar">
      <div>
        <h2 class="doc-title">${esc(data.t.docTitle)}</h2>
        <div class="doc-no">#${esc(data.invoiceNumber)}</div>
      </div>
      <div class="stamp">${esc(isPaid ? data.t.paidStamp : data.t.unpaidStamp)}</div>
    </section>

    <section class="meta-grid">
      <div class="meta-col">
        <h3>${esc(data.t.billTo)}</h3>
        <div class="name">${esc(data.bimbelName)}</div>
        ${data.adminName ? `<div class="meta-row"><span>${esc(data.t.picLabel)}:</span> ${esc(data.adminName)}</div>` : ''}
        ${data.adminEmail ? `<div class="meta-row"><span>Email:</span> ${esc(data.adminEmail)}</div>` : ''}
        ${data.bimbelLocation ? `<div class="meta-row"><span>${esc(data.t.locLabel)}:</span> ${esc(data.bimbelLocation)}</div>` : ''}
      </div>
      <div class="meta-col">
        <h3>${esc(data.t.invDetails)}</h3>
        <div class="meta-row"><span>${esc(data.t.issuedDate)}:</span> <strong>${esc(data.issuedAt)}</strong></div>
        <div class="meta-row"><span>${esc(data.t.dueDate)}:</span> <strong>${esc(data.dueAt)}</strong></div>
        ${isPaid ? `<div class="meta-row"><span>${esc(data.t.paidDate)}:</span> <strong>${esc(data.paidAt)}</strong></div>` : ''}
        <div class="meta-row"><span>${esc(data.t.payMethod)}:</span> Midtrans Payment Gateway</div>
      </div>
    </section>

    <table>
      <thead>
        <tr>
          <th style="width: 44px;">No.</th>
          <th>${esc(data.t.colDesc)}</th>
          <th>${esc(data.t.colPeriod)}</th>
          <th style="width: 60px; text-align: center;">Qty</th>
          <th style="width: 150px;">${esc(data.t.colSub)}</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>1</td>
          <td>
            <div class="item-title">${esc(data.packageName)}</div>
            <div class="item-sub">${esc(data.packageDesc)}</div>
          </td>
          <td>${esc(data.periodText)}</td>
          <td style="text-align: center;">1</td>
          <td class="mono" style="font-weight: 700;">${esc(data.amountText)}</td>
        </tr>
      </tbody>
    </table>

    <div class="summary-wrap">
      <div class="summary-box">
        <div class="sum-row"><span>Subtotal</span><span class="mono">${esc(data.amountText)}</span></div>
        <div class="sum-row"><span>${esc(data.t.adminFee)}</span><span class="mono">Rp 0</span></div>
        <div class="sum-total"><span>${esc(data.t.totalLabel)}</span><span class="mono">${esc(data.amountText)}</span></div>
      </div>
    </div>

    <footer class="footer-grid">
      <div class="notes">
        <h4>${esc(data.t.notesTitle)}</h4>
        <p>${esc(data.t.notesBody)}</p>
      </div>
      <div class="sign">
        <div class="sign-label">${esc(data.t.issuedBy)}, ${esc(data.issuedAt)}</div>
        <div class="sign-seal">BIMS VERIFIED DIGITAL INVOICE</div>
        <div class="sign-name">BIMS Finance & Operations</div>
        <div class="sign-role">Bimbel Management System</div>
      </div>
    </footer>
  </div>
</body>
</html>`
}

const MODAL_TEXT = {
  en: {
    previewTitle: 'Official Invoice Preview',
    printBtn: 'Print / Save PDF',
    closeBtn: 'Close',
    orgTagline: 'Integrated Tutoring Management & Learning Platform',
    orgEntity: 'BIMS Platform Digital',
    orgSub: 'Official Electronic Billing Document',
    docTitle: 'Official Invoice',
    paidStamp: 'PAID / SETTLED',
    unpaidStamp: 'UNPAID',
    billTo: 'Billed To',
    picLabel: 'Admin',
    locLabel: 'Address',
    invDetails: 'Invoice Details',
    issuedDate: 'Issued On',
    dueDate: 'Due Date',
    paidDate: 'Paid On',
    payMethod: 'Payment Channel',
    colDesc: 'Service Description',
    colPeriod: 'Validity / Quota',
    colSub: 'Amount',
    adminFee: 'Platform Service Fee',
    totalLabel: 'Total Amount',
    notesTitle: 'Official Notice',
    notesBody: 'This invoice is generated electronically by BIMS and is valid as official billing proof without a physical signature.',
    issuedBy: 'Issued in System',
    defaultDesc: 'BIMS SaaS subscription access including LMS, CBT exams, Zoom classroom links, and reporting.',
  },
  id: {
    previewTitle: 'Pratinjau Invoice Resmi',
    printBtn: 'Cetak / Simpan PDF',
    closeBtn: 'Tutup',
    orgTagline: 'Platform Manajemen & LMS Bimbingan Belajar Terpadu',
    orgEntity: 'BIMS Platform Digital',
    orgSub: 'Dokumen Tagihan Elektronik Resmi',
    docTitle: 'Invoice Resmi',
    paidStamp: 'LUNAS / PAID',
    unpaidStamp: 'BELUM DIBAYAR',
    billTo: 'Ditagihkan Kepada',
    picLabel: 'Penanggung Jawab',
    locLabel: 'Alamat',
    invDetails: 'Rincian Dokumen',
    issuedDate: 'Tanggal Terbit',
    dueDate: 'Jatuh Tempo',
    paidDate: 'Tanggal Bayar',
    payMethod: 'Metode Pembayaran',
    colDesc: 'Deskripsi Layanan',
    colPeriod: 'Masa Aktif / Kuota',
    colSub: 'Jumlah',
    adminFee: 'Biaya Administrasi Platform',
    totalLabel: 'Total Tagihan',
    notesTitle: 'Catatan Resmi',
    notesBody: 'Invoice ini diterbitkan secara elektronik oleh sistem BIMS dan berlaku sebagai bukti transaksi resmi yang sah tanpa tanda tangan basah.',
    issuedBy: 'Diterbitkan Resmi',
    defaultDesc: 'Layanan berlangganan platform BIMS (Manajemen Kelas, Ujian CBT, Kelas Online, dan Laporan Nilai).',
  },
}

export default function InvoicePrintModal({ invoice, user, lang = 'id', onClose }) {
  const iframeRef = useRef(null)
  if (!invoice) return null

  const t = MODAL_TEXT[lang] || MODAL_TEXT.id
  const pkg = invoice.subscription?.package
  const tenant = invoice.tenant || user?.tenant
  const invUser = invoice.user || user
  const isPaid = invoice.status === 'paid'

  const bimbelLocation = [tenant?.address, tenant?.city].filter(Boolean).join(', ')
  const startStr = invoice.subscription?.start_date ? formatDate(invoice.subscription.start_date, lang) : null
  const endStr = invoice.subscription?.end_date ? formatDate(invoice.subscription.end_date, lang) : null
  const durationText = pkg?.duration_days
    ? `${pkg.duration_days} ${lang === 'id' ? 'hari' : 'days'}`
    : null
  const maxUsersText = pkg?.max_users
    ? `${lang === 'id' ? 'Maks.' : 'Up to'} ${pkg.max_users} ${lang === 'id' ? 'pengguna' : 'users'}`
    : null
  const periodParts = [
    startStr && endStr ? `${startStr} – ${endStr}` : durationText,
    maxUsersText,
  ].filter(Boolean)

  const printData = {
    lang,
    t,
    isPaid,
    invoiceNumber: invoice.invoice_number || `INV-${invoice.id}`,
    bimbelName: tenant?.name || user?.tenant_name || 'Bimbel',
    adminName: invUser?.name || '',
    adminEmail: invUser?.email || '',
    bimbelLocation,
    issuedAt: formatDate(invoice.created_at || invoice.due_date, lang),
    dueAt: formatDate(invoice.due_date, lang),
    paidAt: formatDate(invoice.paid_at, lang),
    packageName: pkg?.name || (lang === 'id' ? 'Paket Langganan BIMS' : 'BIMS Subscription Plan'),
    packageDesc: pkg?.description || t.defaultDesc,
    periodText: periodParts.join(' · ') || '—',
    amountText: formatAmount(invoice.amount),
  }

  const handlePrint = () => {
    const iframe = iframeRef.current
    if (!iframe) return
    const doc = iframe.contentWindow?.document
    if (!doc) return

    doc.open()
    doc.write(buildPrintHtml(printData))
    doc.close()

    const win = iframe.contentWindow
    if (!win) return

    const trigger = () => {
      win.focus()
      win.print()
    }

    const img = doc.querySelector('img')
    if (img && !img.complete) {
      img.onload = trigger
      img.onerror = trigger
    } else {
      setTimeout(trigger, 120)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="inv-print-title"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl max-w-[820px] w-full max-h-[92vh] flex flex-col overflow-hidden border border-[#E6E6EA]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Top Action Bar */}
        <div className="px-4 sm:px-6 py-3.5 bg-[#F8FAFC] border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-3 flex-none">
          <h2 id="inv-print-title" className="m-0 text-base sm:text-[17px] font-extrabold text-[#111827]">
            {t.previewTitle}
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="h-9 sm:h-10 px-4 rounded-xl border-0 bg-[#0D47A1] text-white font-bold text-xs sm:text-sm cursor-pointer hover:bg-[#0a3880] transition inline-flex items-center gap-2"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" className="flex-none">
                <path d="M6 9V2h12v7 M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2 M6 14h12v8H6z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {t.printBtn}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="h-9 sm:h-10 px-3.5 rounded-xl border border-[#CBD5E1] bg-white text-[#374151] font-bold text-xs sm:text-sm cursor-pointer hover:bg-[#F3F4F6] transition"
            >
              {t.closeBtn}
            </button>
          </div>
        </div>

        {/* Printable Document Preview */}
        <div className="overflow-y-auto p-4 sm:p-7 bg-[#F1F5F9]">
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 sm:p-8 shadow-sm flex flex-col gap-5 text-[#1F2937]">
            {/* Kop Surat BIMS */}
            <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b-[3px] border-[#0D47A1]">
              <div className="flex items-center gap-3.5">
                <img src={invoiceLogo} alt="BIMS" className="h-8 sm:h-10 w-auto object-contain flex-none" />
                <div>
                  <div className="text-[16px] sm:text-[18px] font-extrabold text-[#0D47A1] leading-tight">
                    BIMS — Bimbel Management System
                  </div>
                  <div className="text-xs text-[#4B5563] mt-0.5">{t.orgTagline}</div>
                </div>
              </div>
              <div className="sm:text-right text-[11px] text-[#4B5563]">
                <div className="font-bold text-xs text-[#1F2937]">{t.orgEntity}</div>
                <div>support@bims.id · https://bims.id</div>
                <div>{t.orgSub}</div>
              </div>
            </header>

            {/* Title + Stamp */}
            <div className="flex flex-wrap items-start justify-between gap-3 pt-1">
              <div>
                <h3 className="m-0 text-lg sm:text-[22px] font-extrabold tracking-wide uppercase text-[#111827]">
                  {t.docTitle}
                </h3>
                <div className="font-mono text-sm font-bold text-[#0D47A1] mt-0.5">
                  #{printData.invoiceNumber}
                </div>
              </div>
              <span
                className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold tracking-widest uppercase border-2 ${
                  isPaid
                    ? 'border-[#1E8E3E] bg-[#E6F4EA] text-[#1E6B3A]'
                    : 'border-[#B42318] bg-[#FDE7E5] text-[#8A1C12]'
                }`}
              >
                {isPaid ? t.paidStamp : t.unpaidStamp}
              </span>
            </div>

            {/* Bill To & Invoice Metadata */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl p-4 text-xs">
              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#6B7280]">{t.billTo}</span>
                <span className="text-sm font-extrabold text-[#111827]">{printData.bimbelName}</span>
                {printData.adminName && (
                  <span className="text-[#374151]"><span className="text-[#6B7280]">{t.picLabel}:</span> {printData.adminName}</span>
                )}
                {printData.adminEmail && (
                  <span className="text-[#374151]"><span className="text-[#6B7280]">Email:</span> {printData.adminEmail}</span>
                )}
                {printData.bimbelLocation && (
                  <span className="text-[#374151]"><span className="text-[#6B7280]">{t.locLabel}:</span> {printData.bimbelLocation}</span>
                )}
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#6B7280]">{t.invDetails}</span>
                <span className="text-[#374151]">
                  <span className="text-[#6B7280]">{t.issuedDate}:</span> <strong>{printData.issuedAt}</strong>
                </span>
                <span className="text-[#374151]">
                  <span className="text-[#6B7280]">{t.dueDate}:</span> <strong>{printData.dueAt}</strong>
                </span>
                {isPaid && (
                  <span className="text-[#374151]">
                    <span className="text-[#6B7280]">{t.paidDate}:</span> <strong>{printData.paidAt}</strong>
                  </span>
                )}
                <span className="text-[#374151]">
                  <span className="text-[#6B7280]">{t.payMethod}:</span> Midtrans Payment Gateway
                </span>
              </div>
            </div>

            {/* Line Items */}
            <div className="overflow-x-auto border border-[#E5E7EB] rounded-xl overflow-hidden">
              <table className="w-full min-w-[520px] border-collapse text-xs">
                <thead>
                  <tr className="bg-[#0D47A1] text-white text-left uppercase tracking-wider text-[11px]">
                    <th className="px-3 py-2.5 w-10">No.</th>
                    <th className="px-3 py-2.5">{t.colDesc}</th>
                    <th className="px-3 py-2.5">{t.colPeriod}</th>
                    <th className="px-3 py-2.5 text-center w-14">Qty</th>
                    <th className="px-3 py-2.5 text-right w-32">{t.colSub}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-t border-[#E5E7EB]">
                    <td className="px-3 py-3 align-top">1</td>
                    <td className="px-3 py-3 align-top">
                      <div className="font-bold text-[#111827]">{printData.packageName}</div>
                      <div className="text-[11px] text-[#6B7280] mt-0.5">{printData.packageDesc}</div>
                    </td>
                    <td className="px-3 py-3 align-top text-[#374151]">{printData.periodText}</td>
                    <td className="px-3 py-3 align-top text-center">1</td>
                    <td className="px-3 py-3 align-top text-right font-mono font-bold text-[#111827]">
                      {printData.amountText}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Totals */}
            <div className="flex justify-end">
              <div className="w-full sm:w-[290px] flex flex-col gap-1.5 text-xs">
                <div className="flex justify-between py-1 border-b border-[#F3F4F6] text-[#4B5563]">
                  <span>Subtotal</span>
                  <span className="font-mono">{printData.amountText}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-[#F3F4F6] text-[#4B5563]">
                  <span>{t.adminFee}</span>
                  <span className="font-mono">Rp 0</span>
                </div>
                <div className="flex justify-between px-3 py-2.5 rounded-lg bg-[#EEF4FF] text-[#0D47A1] text-sm font-extrabold">
                  <span>{t.totalLabel}</span>
                  <span className="font-mono">{printData.amountText}</span>
                </div>
              </div>
            </div>

            {/* Official Electronic Verification Footer */}
            <div className="grid grid-cols-1 sm:grid-cols-[1.4fr_1fr] gap-5 pt-4 border-t border-dashed border-[#D1D5DB] items-end">
              <div>
                <div className="text-[11px] font-extrabold uppercase text-[#374151] mb-1">{t.notesTitle}</div>
                <p className="m-0 text-[11px] text-[#6B7280] leading-relaxed">{t.notesBody}</p>
              </div>
              <div className="sm:text-center">
                <div className="text-[11px] text-[#6B7280] mb-2">
                  {t.issuedBy}, {printData.issuedAt}
                </div>
                <span className="inline-block px-3 py-1 rounded border border-[#0D47A1] bg-[#EEF4FF] text-[#0D47A1] text-[10px] font-extrabold tracking-widest uppercase mb-1.5">
                  BIMS VERIFIED DIGITAL INVOICE
                </span>
                <div className="text-xs font-extrabold text-[#111827]">BIMS Finance & Operations</div>
                <div className="text-[11px] text-[#6B7280]">Bimbel Management System</div>
              </div>
            </div>
          </div>
        </div>

        <iframe ref={iframeRef} title="Print Invoice Frame" className="hidden" />
      </div>
    </div>
  )
}
