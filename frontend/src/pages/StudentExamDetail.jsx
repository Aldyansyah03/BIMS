import { useState, useEffect } from 'react'
import { Link, useSearchParams, useNavigate } from 'react-router-dom'
import StudentLayout from '../components/layout/StudentLayout'
import StartExamConfirmModal from '../components/StartExamConfirmModal'
import { getStudentExamDetail } from '../services/examService'
import { useLang } from '../hooks/useLang'

const TEXT = {
  en: {
    backToCourse: 'Back to classes',
    opened: 'Opened',
    closed: 'Closed',
    attemptsAllowed: 'Attempts allowed',
    timeLimit: 'Time limit',
    gradingMethod: 'Grading method',
    mins: 'mins',
    finalGrade: (type, grade) => `Your final grade for this ${type} is ${grade}/100.00.`,
    yourAttempts: 'Your attempts',
    attempt: 'Attempt',
    status: 'Status',
    started: 'Started',
    completed: 'Completed',
    duration: 'Duration',
    grade: 'Grade',
    review: 'Review',
    outOf: 'out of 100.00',
    startNow: 'Attempt now',
    reattempt: 'Re-attempt quiz',
    continueAttempt: 'Continue attempt',
    noMore: 'No more attempts are allowed.',
    notOpenYet: 'This activity is not open yet.',
    closedMsg: 'This activity is closed.',
    noAttemptsYet: 'You have not attempted this yet.',
    loading: 'Loading…',
    notFound: 'Exam or quiz not found.',
    week: (w) => `Week #${String(w).padStart(2, '0')}`,
    general: 'General',
    quiz: 'Quiz',
    exam: 'Exam',
    sCompleted: 'Finished',
    sInProgress: 'In progress',
    sTimedOut: 'Timed out',
    gm: {
      highest: 'Highest grade',
      average: 'Average grade',
      first: 'First attempt',
      last: 'Last attempt',
    },
  },
  id: {
    backToCourse: 'Kembali ke kelas',
    opened: 'Dibuka',
    closed: 'Ditutup',
    attemptsAllowed: 'Batas percobaan',
    timeLimit: 'Batas waktu',
    gradingMethod: 'Metode penilaian',
    mins: 'menit',
    finalGrade: (type, grade) => `Nilai akhir kamu untuk ${type} ini adalah ${grade}/100.00.`,
    yourAttempts: 'Riwayat percobaan kamu',
    attempt: 'Percobaan',
    status: 'Status',
    started: 'Mulai',
    completed: 'Selesai',
    duration: 'Durasi',
    grade: 'Nilai',
    review: 'Tinjau',
    outOf: 'dari 100.00',
    startNow: 'Mulai kerjakan',
    reattempt: 'Kerjakan ulang quiz',
    continueAttempt: 'Lanjutkan pengerjaan',
    noMore: 'Tidak ada percobaan tersisa.',
    notOpenYet: 'Aktivitas ini belum dibuka.',
    closedMsg: 'Aktivitas ini sudah ditutup.',
    noAttemptsYet: 'Kamu belum mengerjakan aktivitas ini.',
    loading: 'Memuat…',
    notFound: 'Ujian atau quiz tidak ditemukan.',
    week: (w) => `Minggu Ke-${String(w).padStart(2, '0')}`,
    general: 'Umum',
    quiz: 'Quiz',
    exam: 'Ujian',
    sCompleted: 'Selesai',
    sInProgress: 'Sedang berjalan',
    sTimedOut: 'Waktu habis',
    gm: {
      highest: 'Nilai tertinggi (Highest grade)',
      average: 'Rata-rata nilai (Average grade)',
      first: 'Percobaan pertama',
      last: 'Percobaan terakhir',
    },
  },
}

function fmtDateTime(iso, lang) {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleString(lang === 'id' ? 'id-ID' : 'en-US', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    })
  } catch { return iso }
}

function fmtDuration(sec, lang) {
  if (sec == null) return '—'
  const m = Math.floor(sec / 60)
  const s = sec % 60
  if (lang === 'id') return m > 0 ? `${m} mnt ${s} dtk` : `${s} dtk`
  return m > 0 ? `${m} mins ${s} secs` : `${s} secs`
}

export default function StudentExamDetail() {
  const [searchParams] = useSearchParams()
  const examId = searchParams.get('id')
  const { lang, setLang } = useLang()
  const navigate = useNavigate()
  const t = TEXT[lang]

  const [detail, setDetail]   = useState(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState('')

  useEffect(() => {
    if (!examId) {
      setError(t.notFound)
      setLoading(false)
      return
    }
    let alive = true
    setLoading(true)
    getStudentExamDetail(examId)
      .then((r) => { if (alive) setDetail(r.data.data ?? r.data) })
      .catch((err) => { if (alive) setError(err.response?.data?.message || t.notFound) })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [examId, t.notFound])

  const isQuiz = (detail?.exam_type ?? 'exam') === 'quiz'
  const typeLabel = isQuiz ? t.quiz : t.exam
  const attempts = Array.isArray(detail?.attempts) ? detail.attempts : []

  return (
    <StudentLayout lang={lang} setLang={setLang}>
      <div className="max-w-[980px] mx-auto px-4 sm:px-6 py-7 pb-16">
        {loading ? (
          <div className="flex items-center justify-center py-20 gap-3 text-[#6B7280]">
            <div className="w-6 h-6 border-2 border-[#1565C0] border-t-transparent rounded-full animate-spin" />
            <span className="text-sm font-semibold">{t.loading}</span>
          </div>
        ) : error || !detail ? (
          <div className="bg-white rounded-2xl border border-[#E5E7EB] p-10 text-center">
            <p className="text-[#4B5563] font-semibold mb-4">{error || t.notFound}</p>
            <Link to="/student/classes" className="inline-flex items-center h-10 px-5 rounded-xl bg-[#1565C0] text-white font-bold text-sm no-underline">
              {t.backToCourse}
            </Link>
          </div>
        ) : (
          <>
            {/* Breadcrumb */}
            <nav className="text-[12px] text-[#6B7280] mb-3 flex flex-wrap items-center gap-1.5">
              <Link
                to={detail.classroom_subject_id ? `/student/course?cs_id=${detail.classroom_subject_id}` : '/student/classes'}
                className="text-[#1565C0] font-semibold no-underline hover:underline"
              >
                {detail.subject || t.backToCourse}
              </Link>
              <span>/</span>
              <span>{detail.week_number ? t.week(detail.week_number) : t.general}</span>
              <span>/</span>
              <span className="text-[#111827] font-semibold">{detail.title}</span>
            </nav>

            {/* Title header */}
            <div className="flex flex-wrap items-center gap-3 mb-4">
              <span className={`font-mono text-[12px] font-bold px-2.5 py-1 rounded-md ${
                isQuiz ? 'bg-[#CCFBF1] text-[#0F766E]' : 'bg-[#DBEAFE] text-[#1D4ED8]'
              }`}>
                {typeLabel}
              </span>
              <h1 className="m-0 text-[24px] font-extrabold text-[#111827]">{detail.title}</h1>
            </div>

            {/* Main LMS Card */}
            <div className="bg-white rounded-2xl border border-[#E5E7EB] shadow-sm overflow-hidden">
              {/* Opened / Closed bar */}
              <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E5E7EB] flex flex-col gap-1 text-[13px] text-[#374151]">
                <div><strong className="text-[#111827]">{t.opened}:</strong> {fmtDateTime(detail.opens_at, lang)}</div>
                <div><strong className="text-[#111827]">{t.closed}:</strong> {fmtDateTime(detail.closes_at, lang)}</div>
              </div>

              <div className="p-6 flex flex-col gap-6">
                {/* Summary rules */}
                <div className="flex flex-col gap-1.5 text-[14px] text-[#374151]">
                  <div>{t.attemptsAllowed}: <strong className="text-[#111827]">{detail.max_attempts}</strong></div>
                  <div>{t.timeLimit}: <strong className="text-[#111827]">{detail.duration_minutes} {t.mins}</strong></div>
                  {isQuiz && (
                    <div>{t.gradingMethod}: <strong className="text-[#111827]">{t.gm[detail.grading_method] ?? detail.grading_method}</strong></div>
                  )}
                </div>

                {/* Final grade banner */}
                {detail.final_grade != null && (
                  <div className="px-4 py-3 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E3A8A] text-[17px] font-extrabold">
                    {t.finalGrade(typeLabel.toLowerCase(), Number(detail.final_grade).toFixed(2))}
                  </div>
                )}

                {/* Attempts list (LMS side-by-side cards) */}
                <div>
                  <h2 className="m-0 mb-3 text-[16px] font-extrabold text-[#111827]">{t.yourAttempts}</h2>
                  {attempts.length === 0 ? (
                    <p className="m-0 text-[14px] text-[#6B7280]">{t.noAttemptsYet}</p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {attempts.map((a) => {
                        const statusText =
                          a.status === 'completed' ? t.sCompleted :
                          a.status === 'in_progress' ? t.sInProgress : t.sTimedOut
                        return (
                          <div key={a.id} className="rounded-xl border border-[#E5E7EB] overflow-hidden bg-white">
                            <div className="px-4 py-2.5 bg-[#F9FAFB] border-b border-[#E5E7EB] font-extrabold text-[15px] text-[#111827]">
                              {t.attempt} {a.attempt_number}
                            </div>
                            <table className="w-full text-[13px] border-collapse">
                              <tbody>
                                <tr className="border-b border-[#F3F4F6]">
                                  <td className="px-4 py-2 text-[#6B7280] font-semibold w-28">{t.status}</td>
                                  <td className="px-4 py-2 text-[#111827]">{statusText}</td>
                                </tr>
                                <tr className="border-b border-[#F3F4F6]">
                                  <td className="px-4 py-2 text-[#6B7280] font-semibold">{t.started}</td>
                                  <td className="px-4 py-2 text-[#111827]">{fmtDateTime(a.started_at, lang)}</td>
                                </tr>
                                <tr className="border-b border-[#F3F4F6]">
                                  <td className="px-4 py-2 text-[#6B7280] font-semibold">{t.completed}</td>
                                  <td className="px-4 py-2 text-[#111827]">{fmtDateTime(a.finished_at, lang)}</td>
                                </tr>
                                <tr className="border-b border-[#F3F4F6]">
                                  <td className="px-4 py-2 text-[#6B7280] font-semibold">{t.duration}</td>
                                  <td className="px-4 py-2 text-[#111827]">{fmtDuration(a.duration_seconds, lang)}</td>
                                </tr>
                                <tr>
                                  <td className="px-4 py-2 text-[#6B7280] font-semibold">{t.grade}</td>
                                  <td className="px-4 py-2 font-bold text-[#111827]">
                                    {a.is_graded === false
                                      ? <span className="text-xs font-bold px-2 py-0.5 rounded bg-[#FEF3C7] text-[#92400E]">{lang === 'id' ? 'Menunggu koreksi tutor' : 'Pending grading'}</span>
                                      : a.grade != null ? `${Number(a.grade).toFixed(2)} ${t.outOf}` : '—'}
                                  </td>
                                </tr>
                              </tbody>
                            </table>
                            {a.result_id && (
                              <div className="px-4 py-2.5 bg-[#F9FAFB] border-t border-[#E5E7EB]">
                                <Link
                                  to={`/student/result?id=${a.result_id}`}
                                  className="text-[13px] font-bold text-[#1565C0] no-underline hover:underline"
                                >
                                  {t.review}
                                </Link>
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>

                {/* Action footer */}
                <div className="pt-2 border-t border-[#F3F4F6] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    {!detail.can_attempt && (
                      <p className="m-0 text-[13px] font-semibold text-[#6B7280]">
                        {detail.status === 'soon' ? t.notOpenYet :
                         detail.status === 'closed' ? t.closedMsg : t.noMore}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <Link
                      to={detail.classroom_subject_id ? `/student/course?cs_id=${detail.classroom_subject_id}` : '/student/exams'}
                      className="inline-flex items-center h-10 px-4 rounded-xl border border-[#D1D5DB] text-[#374151] font-bold text-sm no-underline hover:bg-[#F9FAFB]"
                    >
                      {detail.classroom_subject_id ? t.backToCourse : (lang === 'id' ? 'Daftar Ujian' : 'All Exams')}
                    </Link>
                    {detail.classroom_subject_id && (
                      <Link
                        to="/student/exams"
                        className="inline-flex items-center h-10 px-4 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] text-[#374151] font-semibold text-sm no-underline hover:bg-[#F3F4F6]"
                      >
                        {lang === 'id' ? 'Daftar Ujian' : 'All Exams'}
                      </Link>
                    )}
                    {detail.can_attempt && (
                      <button
                        type="button"
                        onClick={() => setConfirmOpen(true)}
                        className="inline-flex items-center h-10 px-5 rounded-xl bg-[#1565C0] text-white font-bold text-sm border-0 cursor-pointer hover:bg-[#1255A8] transition-colors"
                      >
                        {detail.in_progress
                          ? t.continueAttempt
                          : (detail.attempts_used > 0 ? t.reattempt : t.startNow)}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {confirmOpen && detail && (
        <StartExamConfirmModal
          exam={detail}
          lang={lang}
          onCancel={() => setConfirmOpen(false)}
          onConfirm={() => { setConfirmOpen(false); navigate(`/student/exam?id=${detail.id}`) }}
        />
      )}
    </StudentLayout>
  )
}
