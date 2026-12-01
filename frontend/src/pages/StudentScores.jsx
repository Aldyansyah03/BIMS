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
    noScores: 'No exam or quiz history yet.', loading: 'Loading…',
    seeDetail: 'See detail', pending: 'Pending grading',
    score: 'Score', date: 'Date', exam: 'Exam / Quiz', subject: 'Subject',
    avg: 'Average score', total: 'Total graded', best: 'Best score',
  },
  id: {
    title: 'Nilai & Riwayat', subtitle: 'Riwayat pengerjaan ujian, quiz, dan hasil nilai kamu',
    noScores: 'Belum ada riwayat ujian atau quiz.', loading: 'Memuat…',
    seeDetail: 'Lihat detail', pending: 'Menunggu koreksi',
    score: 'Nilai', date: 'Tanggal', exam: 'Ujian / Quiz', subject: 'Mata pelajaran',
    avg: 'Rata-rata nilai', total: 'Sudah dinilai', best: 'Nilai terbaik',
  },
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

  const [scores, setScores]   = useState([])
  const [loading, setLoading] = useState(true)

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
  const gradedScores = scores.filter((r) => r.is_graded !== false && r.score != null)
  const avg  = gradedScores.length ? Math.round(gradedScores.reduce((s, r) => s + (r.score ?? 0), 0) / gradedScores.length) : null
  const best = gradedScores.length ? Math.round(Math.max(...gradedScores.map((r) => r.score ?? 0))) : null

  return (
    <StudentLayout lang={lang} setLang={setLang}>
      <div className="max-w-[1200px] mx-auto px-6 py-7 pb-16">

        {/* Header */}
        <div className="mb-6">
          <p className="text-[13px] text-[#9CA3AF] m-0 mb-0.5">{user?.tenant?.name ?? 'BIMS'}</p>
          <h1 className="m-0 text-[24px] font-extrabold text-[#111827]">{t.title}</h1>
          <p className="m-0 text-[14px] text-[#6B7280] mt-1">{t.subtitle}</p>
        </div>

        {/* Summary cards */}
        {!loading && gradedScores.length > 0 && (
          <div className="grid grid-cols-3 gap-4 mb-6">
            {[
              { label: t.total, value: gradedScores.length, mono: false },
              { label: t.avg,   value: avg ?? '—',          mono: true },
              { label: t.best,  value: best ?? '—',         mono: true },
            ].map(({ label, value, mono }) => (
              <div key={label} className="bg-white rounded-2xl border border-[#E5E7EB] px-5 py-4">
                <p className="m-0 text-[12px] text-[#9CA3AF] font-semibold uppercase tracking-wide">{label}</p>
                <p className={`m-0 mt-1 text-[32px] font-extrabold text-[#111827] ${mono ? 'font-mono' : ''}`}>{value}</p>
              </div>
            ))}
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
            <div className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-4 px-5 py-3 bg-[#F9FAFB] border-b border-[#F3F4F6]">
              <span className="text-[12px] font-semibold text-[#9CA3AF] uppercase tracking-wide">{t.exam}</span>
              <span className="text-[12px] font-semibold text-[#9CA3AF] uppercase tracking-wide w-28 text-right">{t.date}</span>
              <span className="text-[12px] font-semibold text-[#9CA3AF] uppercase tracking-wide w-16 text-right">{t.score}</span>
              <span className="w-24" />
            </div>

            {scores.map((r, idx) => {
              const isGraded = r.is_graded !== false && r.score != null
              const isQuiz = (r.exam_type ?? 'exam') === 'quiz'
              const sc = isGraded ? Math.round(r.score ?? 0) : null
              const { text: stc, bg: sbg } = isGraded ? scoreColor(sc) : { text: '#92400E', bg: '#FEF3C7' }
              return (
                <div key={r.id ?? r.result_id}>
                  {idx > 0 && <Divider />}
                  <div className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-4 px-5 py-4 hover:bg-[#F9FAFB] transition-colors">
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
