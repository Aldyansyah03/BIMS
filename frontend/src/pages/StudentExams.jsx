import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import StudentLayout from '../components/layout/StudentLayout'
import StartExamConfirmModal from '../components/StartExamConfirmModal'
import { getStudentExams } from '../services/examService'
import { useLang } from '../hooks/useLang'
import { useAuth } from '../hooks/useAuth'

const TEXT = {
  en: {
    title: 'My Exams & Quizzes',
    subtitle: 'All your CBT exams and quizzes in one place',
    all: 'All', open: 'Open', soon: 'Upcoming', done: 'Submitted', closed: 'Closed',
    typeAll: 'All', typeExam: 'Exam', typeQuiz: 'Quiz',
    badgeExam: 'Exam', badgeQuiz: 'Quiz',
    sOpen: 'Open', sSoon: 'Opens soon', sDone: 'Submitted', sClosed: 'Closed',
    ctaStart: 'Start', ctaRetake: 'Retake', ctaScore: 'See score', ctaDetail: 'Details',
    noExam: 'No exams or quizzes found.',
    loading: 'Loading…',
    min: 'min', questions: 'questions', attempt: 'Attempts',
    attemptsLeft: 'left', singleAttempt: '1x max', practiceOnly: 'Practice',
    opens: 'Opens', closes: 'Closes',
  },
  id: {
    title: 'Ujian & Quiz',
    subtitle: 'Semua ujian dan quiz kamu dalam satu tempat',
    all: 'Semua', open: 'Dibuka', soon: 'Akan datang', done: 'Selesai', closed: 'Ditutup',
    typeAll: 'Semua', typeExam: 'Ujian', typeQuiz: 'Quiz',
    badgeExam: 'Ujian', badgeQuiz: 'Quiz',
    sOpen: 'Dibuka', sSoon: 'Akan dibuka', sDone: 'Selesai', sClosed: 'Ditutup',
    ctaStart: 'Mulai', ctaRetake: 'Kerjakan lagi', ctaScore: 'Lihat nilai', ctaDetail: 'Detail',
    noExam: 'Belum ada ujian atau quiz.',
    loading: 'Memuat…',
    min: 'menit', questions: 'soal', attempt: 'Percobaan',
    attemptsLeft: 'sisa', singleAttempt: 'Maks 1x', practiceOnly: 'Latihan',
    opens: 'Dibuka', closes: 'Ditutup',
  },
}

const STATUS_CFG = {
  open:   { badge: 'bg-[#E8F5E9] text-[#1B5E20]', icon: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M12 6v6l4 2', bar: '#22C55E' },
  soon:   { badge: 'bg-[#F1F5F9] text-[#475569]', icon: 'M8 2v4 M16 2v4 M3 10h18 M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z', bar: '#94A3B8' },
  done:   { badge: 'bg-[#FFF8E1] text-[#795548]', icon: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M8 12l3 3 5-6', bar: '#F59E0B' },
  closed: { badge: 'bg-[#F1F5F9] text-[#64748B]', icon: 'M5 11h14v10H5z M8 11V7a4 4 0 0 1 8 0v4', bar: '#D1D5DB' },
}

const FILTERS = ['all', 'open', 'soon', 'done', 'closed']

function fmtDate(iso, lang) {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-US', {
      day: 'numeric', month: 'short', year: 'numeric',
    })
  } catch { return iso }
}

function fmtTime(val) {
  if (!val) return '—'
  if (/^\d{2}:\d{2}/.test(val)) return val.slice(0, 5)
  try { return new Date(val).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) }
  catch { return val }
}

function Spinner() {
  return (
    <div className="flex items-center gap-2 py-12 justify-center text-[#9CA3AF]">
      <div className="w-5 h-5 border-2 border-[#1565C0] border-t-transparent rounded-full animate-spin" />
    </div>
  )
}

export default function StudentExams() {
  const { lang, setLang } = useLang()
  const navigate = useNavigate()
  const t = TEXT[lang]
  const { user } = useAuth()

  const [exams, setExams]           = useState([])
  const [pendingStart, setPendingStart] = useState(null)
  const [loading, setLoading]       = useState(true)
  const [filter, setFilter]         = useState('all')
  const [typeFilter, setTypeFilter] = useState('all')

  useEffect(() => {
    let alive = true
    setLoading(true)
    getStudentExams()
      .then((r) => { if (alive) setExams(Array.isArray(r.data.data ?? r.data) ? (r.data.data ?? r.data) : []) })
      .catch(() => { if (alive) setExams([]) })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [])

  const typeFiltered = typeFilter === 'all'
    ? exams
    : exams.filter((e) => (e.exam_type ?? 'exam').toLowerCase() === typeFilter)

  const filtered = filter === 'all' ? typeFiltered : typeFiltered.filter((e) => e.status === filter)

  // Count per status for filter tabs
  const counts = FILTERS.reduce((acc, f) => {
    acc[f] = f === 'all' ? typeFiltered.length : typeFiltered.filter((e) => e.status === f).length
    return acc
  }, {})

  const filterLabels = { all: t.all, open: t.open, soon: t.soon, done: t.done, closed: t.closed }

  return (
    <StudentLayout lang={lang} setLang={setLang}>
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 sm:py-7 pb-16">

        {/* Header */}
        <div className="mb-6">
          <p className="text-[13px] text-[#9CA3AF] m-0 mb-0.5">{user?.tenant?.name ?? 'BIMS'}</p>
          <h1 className="m-0 text-[24px] font-extrabold text-[#111827]">{t.title}</h1>
          <p className="m-0 text-[14px] text-[#6B7280] mt-1">{t.subtitle}</p>
        </div>

        {/* Filter tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div className="flex gap-1.5 flex-wrap">
            {FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`h-9 px-4 rounded-xl text-[13px] font-semibold border transition-all cursor-pointer ${
                  filter === f
                    ? 'bg-[#1565C0] text-white border-[#1565C0]'
                    : 'bg-white text-[#6B7280] border-[#E5E7EB] hover:border-[#1565C0] hover:text-[#1565C0]'
                }`}
              >
                {filterLabels[f]}
                {counts[f] > 0 && (
                  <span className={`ml-1.5 text-[11px] font-bold px-1.5 py-0.5 rounded-full ${
                    filter === f ? 'bg-white/20 text-white' : 'bg-[#F3F4F6] text-[#6B7280]'
                  }`}>{counts[f]}</span>
                )}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1 bg-[#F3F4F6] p-1 rounded-xl">
            {[
              ['all', t.typeAll],
              ['exam', t.typeExam],
              ['quiz', t.typeQuiz],
            ].map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setTypeFilter(val)}
                className={`px-3 py-1.5 rounded-lg text-[12px] font-bold border-0 cursor-pointer transition-colors ${
                  typeFilter === val
                    ? 'bg-white text-[#1565C0] shadow-sm'
                    : 'bg-transparent text-[#6B7280] hover:text-[#111827]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Exam list */}
        {loading ? (
          <Spinner />
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#E5E7EB] p-12 text-center">
            <svg width="40" height="40" viewBox="0 0 24 24" className="mx-auto mb-3 text-[#D1D5DB]" aria-hidden="true">
              <path d="M12 20h9 M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <p className="text-[14px] text-[#9CA3AF] m-0">{t.noExam}</p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {filtered.map((e) => {
              const status    = e.status ?? 'soon'
              const cfg       = STATUS_CFG[status] ?? STATUS_CFG.soon
              const name      = e.title ?? e.name ?? '—'
              const isQuiz    = (e.exam_type ?? 'exam').toLowerCase() === 'quiz'
              const maxAtt    = isQuiz ? Math.max(1, Number(e.max_attempts ?? 1)) : 1
              const usedAtt   = Number(e.attempts_used ?? 0)
              const remAtt    = Math.max(0, maxAtt - usedAtt)
              const dur       = e.duration_seconds != null ? Math.round(e.duration_seconds / 60) : null
              const totalQ    = e.total_questions ?? null
              const href =
                status === 'open'  ? `/student/exam?id=${e.id}` :
                status === 'done' && e.result_id ? `/student/result?id=${e.result_id}` : `/student/exam-detail?id=${e.id}`
              const ctaLabel =
                status === 'open'
                  ? (isQuiz && usedAtt > 0 && e.attempt_status !== 'in_progress' ? t.ctaRetake : t.ctaStart)
                  : (status === 'done' && e.result_id ? t.ctaScore : t.ctaDetail)

              return (
                <div
                  key={e.id}
                  className={`bg-white rounded-2xl border p-5 flex flex-wrap items-center gap-3 gap-x-5 transition-shadow ${
                    status === 'open'
                      ? 'border-[#22C55E] shadow-[0_0_0_1px_#22C55E22,0_4px_12px_rgba(34,197,94,.08)]'
                      : 'border-[#E5E7EB] hover:shadow-md'
                  }`}
                >
                  {/* Left: status indicator + info */}
                  <div className="flex items-start gap-3 flex-1 min-w-[200px]">
                    {/* Color bar */}
                    <div className="w-1 self-stretch rounded-full flex-none mt-0.5" style={{ background: cfg.bar }} />

                    <div className="flex flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${cfg.badge}`}>
                          <svg width="11" height="11" viewBox="0 0 24 24" aria-hidden="true">
                            <path d={cfg.icon} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                          {t[`s${status.charAt(0).toUpperCase()}${status.slice(1)}`] ?? status}
                        </span>
                        {isQuiz && e.count_toward_grade === false && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#F3F4F6] text-[#6B7280]">
                            {t.practiceOnly}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className={`flex-none w-12 text-center font-mono text-[11px] font-bold py-0.5 rounded-md ${
                          isQuiz ? 'bg-[#CCFBF1] text-[#0F766E]' : 'bg-[#DBEAFE] text-[#1D4ED8]'
                        }`}>
                          {isQuiz ? t.badgeQuiz : t.badgeExam}
                        </span>
                        <Link to={`/student/exam-detail?id=${e.id}`} className="font-extrabold text-[16px] text-[#111827] no-underline hover:text-[#1565C0]">
                          {name}
                        </Link>
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-[12px] text-[#9CA3AF]">
                        {totalQ    != null && <span>{totalQ} {t.questions}</span>}
                        {dur       != null && <span>{dur} {t.min}</span>}
                        {e.subject && <span>{e.subject}</span>}
                        {e.tutor_name && <span>Tutor: {e.tutor_name}</span>}
                      </div>
                    </div>
                  </div>

                  {/* Middle: dates & attempts */}
                  <div className="flex gap-5 text-[12px] flex-none">
                    {e.opens_at && (
                      <div className="flex flex-col gap-0.5">
                        <span className="text-[#9CA3AF] font-semibold uppercase tracking-wide text-[10px]">{t.opens}</span>
                        <span className="font-semibold text-[#374151]">{fmtDate(e.opens_at, lang)}</span>
                        <span className="font-mono text-[#1565C0]">{fmtTime(e.opens_at)}</span>
                      </div>
                    )}
                    {e.closes_at && (
                      <div className="flex flex-col gap-0.5">
                        <span className="text-[#9CA3AF] font-semibold uppercase tracking-wide text-[10px]">{t.closes}</span>
                        <span className="font-semibold text-[#374151]">{fmtDate(e.closes_at, lang)}</span>
                        <span className="font-mono text-[#1565C0]">{fmtTime(e.closes_at)}</span>
                      </div>
                    )}
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[#9CA3AF] font-semibold uppercase tracking-wide text-[10px]">{t.attempt}</span>
                      <span className="font-mono font-bold text-[#374151]">
                        {isQuiz ? `${remAtt}/${maxAtt} ${t.attemptsLeft}` : `${usedAtt}/1 (${t.singleAttempt})`}
                      </span>
                    </div>
                  </div>

                  {/* CTA */}
                  {status === 'open' ? (
                    <button
                      type="button"
                      onClick={() => setPendingStart({ ...e, max_attempts: maxAtt, attempts_used: usedAtt, duration_minutes: dur ?? 0 })}
                      className="flex-none inline-flex items-center gap-2 h-10 px-5 rounded-xl font-bold text-[13px] border-0 cursor-pointer transition-colors bg-[#1565C0] text-white hover:bg-[#1255A8]"
                    >
                      {ctaLabel}
                      <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M5 12h14 M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </button>
                  ) : href ? (
                    <Link
                      to={href}
                      className={`flex-none inline-flex items-center gap-2 h-10 px-5 rounded-xl font-bold text-[13px] no-underline transition-colors ${
                        status === 'done' && e.result_id
                          ? 'bg-[#1565C0] text-white hover:bg-[#1255A8]'
                          : 'bg-[#F3F4F6] text-[#374151] hover:bg-[#E5E7EB]'
                      }`}
                    >
                      {ctaLabel}
                      <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M5 12h14 M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </Link>
                  ) : null}
                </div>
              )
            })}
          </div>
        )}
      </div>

      <StartExamConfirmModal
        exam={pendingStart}
        lang={lang}
        onCancel={() => setPendingStart(null)}
        onConfirm={() => {
          const targetId = pendingStart?.id
          setPendingStart(null)
          if (targetId) navigate(`/student/exam?id=${targetId}`)
        }}
      />
    </StudentLayout>
  )
}
