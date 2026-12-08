import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import StudentLayout from '../components/layout/StudentLayout'
import { getMyScores } from '../services/studentService'
import { getStudentExamHistory } from '../services/examService'
import { useLang } from '../hooks/useLang'
import { useAuth } from '../hooks/useAuth'

const TEXT = {
  en: {
    title: 'My Scores & History', subtitle: 'Your exam & quiz history and score results',
    noScores: 'No exam or quiz history yet.', noFiltered: 'No quiz or exam history matches this filter.', loading: 'Loading…',
    seeDetail: 'See detail', pending: 'Pending grading',
    score: 'Score', date: 'Date', exam: 'Exam / Quiz', subject: 'Subject',
    quizAvg: 'Quiz Average', examAvg: 'Exam Average', finalScore: 'Overall Final Score', gradedCount: 'Graded',
    filterAll: 'All', filterQuiz: 'Quiz', filterExam: 'Exam', allSubjects: 'All subjects',
    downloadPdf: 'Download Report Card (PDF)',
    gradedSub: (n) => `${n} graded`,
    totalSub: (n) => `of ${n} total`,
    popupBlocked: 'Please allow popups in your browser to print or save the PDF report card.',
  },
  id: {
    title: 'Nilai & Riwayat', subtitle: 'Riwayat pengerjaan ujian, quiz, dan hasil nilai kamu',
    noScores: 'Belum ada riwayat ujian atau quiz.', noFiltered: 'Belum ada riwayat nilai untuk filter ini.', loading: 'Memuat…',
    seeDetail: 'Lihat detail', pending: 'Menunggu koreksi',
    score: 'Nilai', date: 'Tanggal', exam: 'Ujian / Quiz', subject: 'Mata pelajaran',
    quizAvg: 'Rata-rata Quiz', examAvg: 'Rata-rata Ujian', finalScore: 'Nilai Akhir Keseluruhan', gradedCount: 'Sudah Dinilai',
    filterAll: 'Semua', filterQuiz: 'Quiz', filterExam: 'Ujian', allSubjects: 'Semua mata pelajaran',
    downloadPdf: 'Unduh Raport (PDF)',
    gradedSub: (n) => `${n} sudah dinilai`,
    totalSub: (n) => `dari ${n} riwayat`,
    popupBlocked: 'Izinkan popup di browser untuk mencetak atau menyimpan Raport PDF.',
  },
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function getPredicate(score, lang) {
  if (score == null) return '—'
  if (score >= 90) return lang === 'id' ? 'Sangat Baik (A)' : 'Excellent (A)'
  if (score >= 80) return lang === 'id' ? 'Baik (B)' : 'Good (B)'
  if (score >= 70) return lang === 'id' ? 'Cukup (C)' : 'Fair (C)'
  return lang === 'id' ? 'Perlu Bimbingan (D)' : 'Needs Improvement (D)'
}

function fmtDate(iso, lang) {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-US', {
      day: 'numeric', month: 'short', year: 'numeric',
    })
  } catch { return iso }
}

// Warna nilai: ≥80 hijau, ≥60 kuning, <60 merah
function scoreColor(s) {
  if (s >= 80) return { text: '#15803D', bg: '#DCFCE7' }
  if (s >= 60) return { text: '#92400E', bg: '#FEF3C7' }
  return { text: '#991B1B', bg: '#FEE2E2' }
}

function Spinner() {
  return (
    <div className="flex justify-center py-12">
      <div className="w-5 h-5 border-2 border-[#1565C0] border-t-transparent rounded-full animate-spin" />
    </div>
  )
}

function Divider() { return <div className="border-t border-[#F3F4F6]" /> }

export default function StudentScores() {
  const { lang, setLang } = useLang()
  const t = TEXT[lang]
  const { user } = useAuth()

  const [scores, setScores]               = useState([])
  const [loading, setLoading]             = useState(true)
  const [typeFilter, setTypeFilter]       = useState('all')
  const [subjectFilter, setSubjectFilter] = useState('all')

  useEffect(() => {
    let alive = true
    setLoading(true)
    getStudentExamHistory()
      .then((r) => {
        if (alive) {
          const d = r.data.data ?? r.data
          setScores(Array.isArray(d) ? d : [])
        }
      })
      .catch(() => getMyScores(50).then((r) => {
        if (alive) {
          const d = r.data.data ?? r.data
          setScores(Array.isArray(d) ? d : [])
        }
      }).catch(() => { if (alive) setScores([]) }))
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [])

  // Stats (hanya yang sudah dinilai / is_graded !== false)
  const isItemGraded = (r) => r.is_graded !== false && r.score != null
  const avgOf = (arr) => (arr.length ? Math.round(arr.reduce((s, r) => s + Number(r.score ?? 0), 0) / arr.length) : null)

  const quizScores   = scores.filter((r) => (r.exam_type ?? 'exam') === 'quiz')
  const examScores   = scores.filter((r) => (r.exam_type ?? 'exam') !== 'quiz')
  const gradedScores = scores.filter(isItemGraded)
  const quizGraded   = quizScores.filter(isItemGraded)
  const examGraded   = examScores.filter(isItemGraded)

  const quizAvg      = avgOf(quizGraded)
  const examAvg      = avgOf(examGraded)
  const overallFinal = avgOf(gradedScores)

  const subjects = Array.from(new Set(scores.map((r) => r.subject).filter(Boolean))).sort()

  const filteredScores = scores.filter((r) => {
    const itemType = (r.exam_type ?? 'exam') === 'quiz' ? 'quiz' : 'exam'
    if (typeFilter !== 'all' && itemType !== typeFilter) return false
    if (subjectFilter !== 'all' && r.subject !== subjectFilter) return false
    return true
  })

  function handleDownloadRaportPdf() {
    const win = window.open('', '_blank', 'width=920,height=1050')
    if (!win) {
      window.alert(t.popupBlocked)
      return
    }

    const bimbelName = escapeHtml(user?.tenant?.name ?? 'BIMS')
    const studentName = escapeHtml(user?.name ?? '-')
    const studentEmail = escapeHtml(user?.email ?? '-')
    const printedAt = new Date().toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-US', {
      day: 'numeric', month: 'long', year: 'numeric',
    })

    const renderRows = (items, emptyLabel) => {
      if (items.length === 0) {
        return `<tr><td colspan="6" style="text-align:center;color:#6B7280;padding:14px;">${escapeHtml(emptyLabel)}</td></tr>`
      }
      return items.map((r, i) => {
        const graded = isItemGraded(r)
        const sc = graded ? Math.round(Number(r.score ?? 0)) : null
        const ratio = (r.correct_answers != null && r.total_questions != null)
          ? `${r.correct_answers}/${r.total_questions}`
          : '—'
        const statusText = graded ? (lang === 'id' ? 'Sudah Dinilai' : 'Graded') : t.pending
        const scoreColorHex = !graded ? '#92400E' : sc >= 80 ? '#15803D' : sc >= 60 ? '#92400E' : '#991B1B'
        return `
          <tr>
            <td style="text-align:center;">${i + 1}</td>
            <td><strong>${escapeHtml(r.exam_title ?? r.name ?? '—')}</strong></td>
            <td>${escapeHtml(r.subject ?? '—')}</td>
            <td>${escapeHtml(r.submitted_at ? fmtDate(r.submitted_at, lang) : (r.date ?? '—'))}</td>
            <td style="text-align:center;">${escapeHtml(ratio)}</td>
            <td style="text-align:right;font-weight:700;color:${scoreColorHex};">${sc != null ? sc : escapeHtml(statusText)}</td>
          </tr>`
      }).join('')
    }

    const html = `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8" />
  <title>Raport - ${studentName}</title>
  <style>
    @page { size: A4 portrait; margin: 14mm; }
    * { box-sizing: border-box; }
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #111827; margin: 0; padding: 24px; background: #fff; font-size: 12px; }
    .toolbar { display: flex; justify-content: flex-end; gap: 8px; margin-bottom: 16px; }
    .btn-print { background: #1565C0; color: #fff; border: none; padding: 8px 16px; border-radius: 8px; font-weight: 600; cursor: pointer; font-size: 12px; }
    .header { border-bottom: 2px solid #1565C0; padding-bottom: 12px; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: flex-end; }
    .brand { font-size: 11px; font-weight: 700; color: #1565C0; text-transform: uppercase; letter-spacing: 0.08em; }
    .title { font-size: 20px; font-weight: 800; margin: 4px 0 0; }
    .meta { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 24px; background: #F9FAFB; border: 1px solid #E5E7EB; border-radius: 10px; padding: 12px 16px; margin-bottom: 16px; }
    .meta-row { display: flex; justify-content: space-between; gap: 8px; }
    .meta-label { color: #6B7280; }
    .meta-val { font-weight: 700; }
    .summary { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 18px; }
    .card { border: 1px solid #E5E7EB; border-radius: 10px; padding: 10px 12px; }
    .card.highlight { border-color: #93C5FD; background: #EFF6FF; }
    .card-label { font-size: 10px; font-weight: 700; text-transform: uppercase; color: #6B7280; }
    .card-val { font-size: 22px; font-weight: 800; margin-top: 4px; color: #111827; }
    .card.highlight .card-val { color: #1565C0; }
    .card-sub { font-size: 10px; color: #6B7280; margin-top: 2px; }
    h2 { font-size: 13px; font-weight: 800; margin: 16px 0 8px; color: #111827; text-transform: uppercase; letter-spacing: 0.04em; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
    th, td { border: 1px solid #E5E7EB; padding: 7px 10px; text-align: left; }
    th { background: #F3F4F6; font-size: 10px; font-weight: 700; text-transform: uppercase; color: #4B5563; }
    .sign-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-top: 28px; page-break-inside: avoid; }
    .sign-box { text-align: center; }
    .sign-space { height: 56px; }
    .sign-line { border-top: 1px solid #374151; width: 200px; margin: 0 auto 4px; }
    @media print {
      body { padding: 0; }
      .toolbar { display: none; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <button class="btn-print" onclick="window.print()">${lang === 'id' ? 'Cetak / Simpan PDF' : 'Print / Save PDF'}</button>
  </div>

  <div class="header">
    <div>
      <div class="brand">${bimbelName}</div>
      <h1 class="title">${lang === 'id' ? 'LAPORAN HASIL BELAJAR SISWA (RAPORT)' : 'STUDENT ACADEMIC REPORT CARD'}</h1>
    </div>
    <div style="text-align:right;color:#6B7280;">
      <div>${lang === 'id' ? 'Tanggal Cetak' : 'Printed'}: <strong>${escapeHtml(printedAt)}</strong></div>
    </div>
  </div>

  <div class="meta">
    <div class="meta-row"><span class="meta-label">${lang === 'id' ? 'Nama Siswa' : 'Student Name'}</span><span class="meta-val">${studentName}</span></div>
    <div class="meta-row"><span class="meta-label">Email</span><span class="meta-val">${studentEmail}</span></div>
    <div class="meta-row"><span class="meta-label">${lang === 'id' ? 'Lembaga' : 'Institution'}</span><span class="meta-val">${bimbelName}</span></div>
    <div class="meta-row"><span class="meta-label">${lang === 'id' ? 'Total Dinilai' : 'Total Graded'}</span><span class="meta-val">${gradedScores.length} / ${scores.length}</span></div>
  </div>

  <div class="summary">
    <div class="card">
      <div class="card-label">${escapeHtml(t.quizAvg)}</div>
      <div class="card-val">${quizAvg ?? '—'}</div>
      <div class="card-sub">${quizGraded.length} quiz</div>
    </div>
    <div class="card">
      <div class="card-label">${escapeHtml(t.examAvg)}</div>
      <div class="card-val">${examAvg ?? '—'}</div>
      <div class="card-sub">${examGraded.length} ${lang === 'id' ? 'ujian' : 'exam'}</div>
    </div>
    <div class="card highlight">
      <div class="card-label">${escapeHtml(t.finalScore)}</div>
      <div class="card-val">${overallFinal ?? '—'}</div>
      <div class="card-sub">${escapeHtml(getPredicate(overallFinal, lang))}</div>
    </div>
    <div class="card">
      <div class="card-label">${lang === 'id' ? 'Predikat' : 'Grade'}</div>
      <div class="card-val" style="font-size:15px;line-height:1.3;">${escapeHtml(getPredicate(overallFinal, lang))}</div>
      <div class="card-sub">${gradedScores.length} ${lang === 'id' ? 'aktivitas' : 'items'}</div>
    </div>
  </div>

  <h2>A. ${lang === 'id' ? 'Daftar Nilai Quiz' : 'Quiz Scores'}</h2>
  <table>
    <thead>
      <tr>
        <th style="width:36px;text-align:center;">No</th>
        <th>${lang === 'id' ? 'Judul Quiz' : 'Quiz Title'}</th>
        <th>${escapeHtml(t.subject)}</th>
        <th>${escapeHtml(t.date)}</th>
        <th style="text-align:center;">${lang === 'id' ? 'Benar' : 'Correct'}</th>
        <th style="text-align:right;">${escapeHtml(t.score)}</th>
      </tr>
    </thead>
    <tbody>
      ${renderRows(quizScores, lang === 'id' ? 'Belum ada riwayat quiz.' : 'No quiz history.')}
    </tbody>
  </table>

  <h2>B. ${lang === 'id' ? 'Daftar Nilai Ujian' : 'Exam Scores'}</h2>
  <table>
    <thead>
      <tr>
        <th style="width:36px;text-align:center;">No</th>
        <th>${lang === 'id' ? 'Judul Ujian' : 'Exam Title'}</th>
        <th>${escapeHtml(t.subject)}</th>
        <th>${escapeHtml(t.date)}</th>
        <th style="text-align:center;">${lang === 'id' ? 'Benar' : 'Correct'}</th>
        <th style="text-align:right;">${escapeHtml(t.score)}</th>
      </tr>
    </thead>
    <tbody>
      ${renderRows(examScores, lang === 'id' ? 'Belum ada riwayat ujian.' : 'No exam history.')}
    </tbody>
  </table>

  <div class="sign-grid">
    <div class="sign-box">
      <div>${lang === 'id' ? 'Mengetahui,' : 'Approved by,'}</div>
      <div>${lang === 'id' ? 'Pimpinan / Tutor' : 'Academic Coordinator'} ${bimbelName}</div>
      <div class="sign-space"></div>
      <div class="sign-line"></div>
      <div style="color:#6B7280;">(&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;)</div>
    </div>
    <div class="sign-box">
      <div>${escapeHtml(printedAt)}</div>
      <div>${lang === 'id' ? 'Siswa' : 'Student'}</div>
      <div class="sign-space"></div>
      <div class="sign-line"></div>
      <div><strong>${studentName}</strong></div>
    </div>
  </div>

  <script>
    window.addEventListener('load', function () {
      setTimeout(function () { window.print(); }, 250);
    });
  </script>
</body>
</html>`

    win.document.open()
    win.document.write(html)
    win.document.close()
  }

  return (
    <StudentLayout lang={lang} setLang={setLang}>
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 sm:py-7 pb-16">

        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
          <div>
            <p className="text-[13px] text-[#9CA3AF] m-0 mb-0.5">{user?.tenant?.name ?? 'BIMS'}</p>
            <h1 className="m-0 text-[24px] font-extrabold text-[#111827]">{t.title}</h1>
            <p className="m-0 text-[14px] text-[#6B7280] mt-1">{t.subtitle}</p>
          </div>
          {!loading && scores.length > 0 && (
            <button
              type="button"
              onClick={handleDownloadRaportPdf}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1565C0] text-white text-[13px] font-semibold border-0 cursor-pointer hover:bg-[#0D47A1] transition-colors shadow-sm"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {t.downloadPdf}
            </button>
          )}
        </div>

        {/* Summary cards */}
        {!loading && scores.length > 0 && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            {[
              { label: t.quizAvg,     value: quizAvg ?? '—',      sub: t.gradedSub(quizGraded.length), mono: true, highlight: false },
              { label: t.examAvg,     value: examAvg ?? '—',      sub: t.gradedSub(examGraded.length), mono: true, highlight: false },
              { label: t.finalScore,  value: overallFinal ?? '—', sub: overallFinal != null ? getPredicate(overallFinal, lang) : '—', mono: true, highlight: true },
              { label: t.gradedCount, value: gradedScores.length, sub: t.totalSub(scores.length), mono: false, highlight: false },
            ].map(({ label, value, sub, mono, highlight }) => (
              <div
                key={label}
                className={`rounded-2xl border px-5 py-4 ${
                  highlight ? 'bg-[#EFF6FF] border-[#BFDBFE]' : 'bg-white border-[#E5E7EB]'
                }`}
              >
                <p className={`m-0 text-[11px] font-semibold uppercase tracking-wide ${
                  highlight ? 'text-[#1D4ED8]' : 'text-[#9CA3AF]'
                }`}>
                  {label}
                </p>
                <p className={`m-0 mt-1 text-[30px] font-extrabold ${
                  highlight ? 'text-[#1565C0]' : 'text-[#111827]'
                } ${mono ? 'font-mono' : ''}`}>
                  {value}
                </p>
                <p className="m-0 mt-1 text-[12px] text-[#6B7280]">{sub}</p>
              </div>
            ))}
          </div>
        )}

        {/* Filter bar (Tutor-style) */}
        {!loading && scores.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="inline-flex items-center gap-1 bg-white border border-[#E5E7EB] rounded-xl p-1">
              {[
                { key: 'all',  label: `${t.filterAll} (${scores.length})` },
                { key: 'quiz', label: `${t.filterQuiz} (${quizScores.length})` },
                { key: 'exam', label: `${t.filterExam} (${examScores.length})` },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setTypeFilter(tab.key)}
                  className={`px-3.5 py-1.5 rounded-lg text-[13px] font-semibold border-0 cursor-pointer transition-colors ${
                    typeFilter === tab.key
                      ? 'bg-[#1565C0] text-white'
                      : 'bg-transparent text-[#6B7280] hover:text-[#111827]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {subjects.length > 0 && (
              <select
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                aria-label={t.subject}
                className="px-3.5 py-2 rounded-xl border border-[#E5E7EB] bg-white text-[13px] font-medium text-[#374151] outline-none focus:border-[#1565C0]"
              >
                <option value="all">{t.allSubjects}</option>
                {subjects.map((subj) => (
                  <option key={subj} value={subj}>{subj}</option>
                ))}
              </select>
            )}
          </div>
        )}

        {/* Scores list */}
        {loading ? (
          <Spinner />
        ) : scores.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#E5E7EB] p-12 text-center">
            <svg width="40" height="40" viewBox="0 0 24 24" className="mx-auto mb-3 text-[#D1D5DB]" aria-hidden="true">
              <path d="M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12z M8.5 13.9 7 22l5-3 5 3-1.5-8.1" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <p className="text-[14px] text-[#9CA3AF] m-0">{t.noScores}</p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-[#E5E7EB] overflow-hidden">
            {/* Table header */}
            <div className="hidden sm:grid grid-cols-[1fr_auto_auto_auto] items-center gap-4 px-5 py-3 bg-[#F9FAFB] border-b border-[#F3F4F6]">
              <span className="text-[12px] font-semibold text-[#9CA3AF] uppercase tracking-wide">{t.exam}</span>
              <span className="text-[12px] font-semibold text-[#9CA3AF] uppercase tracking-wide w-28 text-right">{t.date}</span>
              <span className="text-[12px] font-semibold text-[#9CA3AF] uppercase tracking-wide w-16 text-right">{t.score}</span>
              <span className="w-24" />
            </div>

            {filteredScores.length === 0 ? (
              <div className="px-5 py-10 text-center text-[14px] text-[#9CA3AF]">
                {t.noFiltered}
              </div>
            ) : filteredScores.map((r, idx) => {
              const isGraded = r.is_graded !== false && r.score != null
              const isQuiz = (r.exam_type ?? 'exam') === 'quiz'
              const sc = isGraded ? Math.round(r.score ?? 0) : null
              const { text: stc, bg: sbg } = isGraded ? scoreColor(sc) : { text: '#92400E', bg: '#FEF3C7' }
              return (
                <div key={r.id ?? r.result_id}>
                  {idx > 0 && <Divider />}
                  <div className="flex flex-col sm:grid sm:grid-cols-[1fr_auto_auto_auto] sm:items-center gap-2.5 sm:gap-4 px-4 sm:px-5 py-4 hover:bg-[#F9FAFB] transition-colors">
                    {/* Exam name + badge + subject */}
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className={`flex-none font-mono text-[10px] font-bold px-2 py-0.5 rounded ${
                          isQuiz ? 'bg-[#CCFBF1] text-[#0F766E]' : 'bg-[#DBEAFE] text-[#1D4ED8]'
                        }`}>
                          {isQuiz ? 'Quiz' : (lang === 'id' ? 'Ujian' : 'Exam')}
                        </span>
                        <p className="m-0 font-semibold text-[14px] text-[#111827] truncate">
                          {r.exam_title ?? r.name ?? '—'}
                        </p>
                      </div>
                      {r.subject && (
                        <p className="m-0 text-[12px] text-[#9CA3AF] mt-0.5">{r.subject}</p>
                      )}
                    </div>

                    {/* Date */}
                    <span className="text-[13px] text-[#6B7280] w-28 text-right">
                      {r.submitted_at ? fmtDate(r.submitted_at, lang) : r.date ?? '—'}
                    </span>

                    {/* Score / Pending */}
                    <span
                      className={`font-mono font-extrabold text-right px-2.5 py-1 rounded-lg ${
                        isGraded ? 'text-[15px] w-16' : 'text-[11px] whitespace-nowrap'
                      }`}
                      style={{ color: stc, background: sbg }}
                    >
                      {isGraded ? sc : t.pending}
                    </span>

                    {/* Action */}
                    <div className="w-24 flex justify-end">
                      {(r.result_id ?? r.id) ? (
                        <Link
                          to={`/student/result?id=${r.result_id ?? r.id}`}
                          className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#1565C0] no-underline hover:underline"
                        >
                          {t.seeDetail}
                          <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M9 18l6-6-6-6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </Link>
                      ) : <span />}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </StudentLayout>
  )
}
