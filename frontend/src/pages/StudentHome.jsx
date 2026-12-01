import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import StudentLayout from '../components/layout/StudentLayout'
import { getStudentExams } from '../services/examService'
import { getMyClasses, getMyMaterials, getTodaySchedule, getMyScores } from '../services/studentService'
import { useAuth } from '../hooks/useAuth'
import { useLang } from '../hooks/useLang'

// ── i18n ──────────────────────────────────────────────────────────────────────
const TEXT = {
  en: {
    morning: 'Good morning', afternoon: 'Good afternoon', evening: 'Good evening',
    tagline: 'Keep up the great work today!',
    openNow: 'OPEN NOW', closes: 'Closes at', attempts: 'Attempts', startExam: 'Start exam',
    myClasses: 'My classes', materials: 'materials', viewAll: 'View all',
    myExams: 'My exams', newMat: 'New materials',
    today: "Today's schedule", scores: 'Recent scores',
    sOpen: 'Open', sSoon: 'Opens soon', sDone: 'Submitted', sClosed: 'Closed',
    ctaStart: 'Start', ctaRetake: 'Retake', ctaScore: 'See score',
    typeAll: 'All', typeExam: 'Exam', typeQuiz: 'Quiz',
    badgeExam: 'Exam', badgeQuiz: 'Quiz',
    attemptsLeft: 'attempts left', singleAttempt: '1 attempt max', practiceOnly: 'Practice',
    noClass: 'No classes yet.', noMat: 'No new materials.',
    noSchedule: 'No schedule today.', noScores: 'No scores yet.', noExam: 'No exams or quizzes yet.',
    loading: 'Loading…', min: 'min', questions: 'questions', cbt: 'CBT',
  },
  id: {
    morning: 'Selamat pagi', afternoon: 'Selamat siang', evening: 'Selamat malam',
    tagline: 'Semangat belajar hari ini!',
    openNow: 'DIBUKA', closes: 'Ditutup pukul', attempts: 'Percobaan', startExam: 'Mulai ujian',
    myClasses: 'Kelas saya', materials: 'materi', viewAll: 'Lihat semua',
    myExams: 'Ujian saya', newMat: 'Materi terbaru',
    today: 'Jadwal hari ini', scores: 'Nilai terbaru',
    sOpen: 'Dibuka', sSoon: 'Akan dibuka', sDone: 'Selesai', sClosed: 'Ditutup',
    ctaStart: 'Mulai', ctaRetake: 'Kerjakan lagi', ctaScore: 'Lihat nilai',
    typeAll: 'Semua', typeExam: 'Ujian', typeQuiz: 'Quiz',
    badgeExam: 'Ujian', badgeQuiz: 'Quiz',
    attemptsLeft: 'sisa percobaan', singleAttempt: 'Maks 1x percobaan', practiceOnly: 'Latihan',
    noClass: 'Belum ada kelas.', noMat: 'Belum ada materi terbaru.',
    noSchedule: 'Tidak ada jadwal hari ini.', noScores: 'Belum ada nilai.', noExam: 'Belum ada ujian atau quiz.',
    loading: 'Memuat…', min: 'menit', questions: 'soal', cbt: 'CBT',
  },
}

const CLASS_COLORS = [
  { bg: '#1565C0', light: '#E8F0FE' },
  { bg: '#E65100', light: '#FFF3E0' },
  { bg: '#1B5E20', light: '#E8F5E9' },
  { bg: '#4A148C', light: '#F3E5F5' },
  { bg: '#880E4F', light: '#FCE4EC' },
  { bg: '#006064', light: '#E0F7FA' },
]

const SUBJECT_ICONS = {
  math:    'M12 2a10 10 0 1 0 0 20A10 10 0 0 0 12 2z M8 12h8 M12 8v8',
  physics: 'M12 2L2 7l10 5 10-5-10-5z M2 17l10 5 10-5 M2 12l10 5 10-5',
  chem:    'M9 3h6l1 7H8z M8 10c0 6 8 10 4 10s4-4 4-10',
  default: 'M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z',
}

function getSubjectIcon(name = '') {
  const n = name.toLowerCase()
  if (n.includes('mat') || n.includes('math')) return SUBJECT_ICONS.math
  if (n.includes('fis') || n.includes('phys')) return SUBJECT_ICONS.physics
  if (n.includes('kim') || n.includes('chem')) return SUBJECT_ICONS.chem
  return SUBJECT_ICONS.default
}

const STATUS_CFG = {
  open:   { badge: 'bg-[#E8F5E9] text-[#1B5E20]', icon: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M12 6v6l4 2' },
  soon:   { badge: 'bg-[#F1F5F9] text-[#475569]', icon: 'M8 2v4 M16 2v4 M3 10h18 M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z' },
  done:   { badge: 'bg-[#FFF8E1] text-[#795548]', icon: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M8 12l3 3 5-6' },
  closed: { badge: 'bg-[#F1F5F9] text-[#64748B]', icon: 'M5 11h14v10H5z M8 11V7a4 4 0 0 1 8 0v4' },
}

function fmtTime(val) {
  if (!val) return '—'
  if (/^\d{2}:\d{2}/.test(val)) return val.slice(0, 5)
  try { return new Date(val).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) }
  catch { return val }
}

function fmtDate(iso, lang) {
  if (!iso) return ''
  try {
    return new Date(iso).toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-US', { day: 'numeric', month: 'short' })
  } catch { return iso }
}

function getGreeting(lang) {
  const h = new Date().getHours()
  const t = TEXT[lang]
  if (h < 12) return t.morning
  if (h < 18) return t.afternoon
  return t.evening
}

function Spinner() {
  return (
    <div className="flex items-center gap-2 py-5">
      <div className="w-4 h-4 border-2 border-[#1565C0] border-t-transparent rounded-full animate-spin flex-none" />
      <span className="text-sm text-[#9CA3AF]">Memuat…</span>
    </div>
  )
}

function Empty({ text }) {
  return <p className="py-4 text-sm text-[#9CA3AF] m-0">{text}</p>
}

function Divider() {
  return <div className="border-t border-[#F3F4F6]" />
}

function useFetch(fn) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    let alive = true
    fn()
      .then((res) => { if (alive) setData(res.data.data ?? res.data) })
      .catch(() => { if (alive) setData([]) })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return { data, loading }
}

// ═════════════════════════════════════════════════════════════════════════════
export default function StudentHome() {
  const { lang, setLang } = useLang()
  const t = TEXT[lang]
  const { user } = useAuth()
  const [examTypeFilter, setExamTypeFilter] = useState('all')

  const { data: examsRaw,     loading: examsLoading     } = useFetch(getStudentExams)
  const { data: classesRaw,   loading: classesLoading   } = useFetch(getMyClasses)
  const { data: materialsRaw, loading: matsLoading      } = useFetch(getMyMaterials)
  const { data: scheduleRaw,  loading: schedLoading     } = useFetch(getTodaySchedule)
  const { data: scoresRaw,    loading: scoresLoading    } = useFetch(getMyScores)

  const exams     = Array.isArray(examsRaw)     ? examsRaw     : []
  const classes   = Array.isArray(classesRaw)   ? classesRaw   : []
  const materials = Array.isArray(materialsRaw) ? materialsRaw : []
  const schedule  = Array.isArray(scheduleRaw)  ? scheduleRaw  : []
  const scores    = Array.isArray(scoresRaw)    ? scoresRaw    : []

  const openExam   = exams.find((e) => e.status === 'open')
  const bimbelName = user?.tenant?.name ?? 'BIMS'
  const className  = user?.class_name ?? ''

  return (
    <StudentLayout lang={lang} setLang={setLang}>
      <div className="max-w-[1200px] mx-auto px-6 py-7 pb-16">

        {/* ── Hero greeting card ── */}
        <div className="mb-6 rounded-2xl overflow-hidden relative bg-gradient-to-br from-[#1565C0] to-[#1E3A8A] shadow-[0_4px_24px_rgba(21,101,192,.18)]">
          {/* Dekorasi lingkaran background */}
          <div className="absolute -top-10 -right-10 w-52 h-52 rounded-full bg-white/5 pointer-events-none" />
          <div className="absolute bottom-0 right-16 w-32 h-32 rounded-full bg-white/5 pointer-events-none" />
          <div className="absolute top-6 right-32 w-16 h-16 rounded-full bg-white/5 pointer-events-none" />

          <div className="relative px-7 py-6 flex flex-wrap items-center justify-between gap-4">
            {/* Kiri: salam + nama */}
            <div className="flex flex-col gap-1">
              <span className="text-[13px] font-semibold text-[#93C5FD]">
                {bimbelName}{className ? ` · ${className}` : ''}
              </span>
              <h1 className="m-0 text-[26px] font-extrabold text-white tracking-tight leading-snug">
                {getGreeting(lang)}, {user?.name ?? (lang === 'id' ? 'Siswa' : 'Student')} 👋
              </h1>
              <p className="m-0 text-[13px] text-[#BFDBFE] mt-0.5">{t.tagline}</p>
            </div>

            {/* Kanan: jam & tanggal */}
            <div className="flex flex-col items-end gap-0.5 flex-none">
              <span className="font-mono text-[28px] font-bold text-white leading-none">
                {new Date().toLocaleTimeString(lang === 'id' ? 'id-ID' : 'en-US', { hour: '2-digit', minute: '2-digit' })}
              </span>
              <span className="text-[13px] text-[#93C5FD]">
                {new Date().toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-US', {
                  weekday: 'long', day: 'numeric', month: 'long',
                })}
              </span>
            </div>
          </div>
        </div>

        {/* ── Open exam banner ── */}
        {!examsLoading && openExam && (
          <div className="mb-6 bg-[#1565C0] rounded-2xl px-6 py-5 flex flex-wrap items-center gap-4 gap-x-8 shadow-[0_4px_20px_rgba(21,101,192,.20)]">
            <div className="flex-1 min-w-[200px] flex flex-col gap-1.5">
              <span className="self-start bg-[#F59E0B] text-[#78350F] text-[11px] font-extrabold tracking-widest uppercase px-2.5 py-1 rounded-md">
                {t.openNow}
              </span>
              <h2 className="m-0 text-white text-[20px] font-extrabold leading-snug">
                {openExam.title ?? openExam.name}
              </h2>
              <span className="text-[#93C5FD] text-[13px]">
                {[
                  openExam.total_questions != null && `${openExam.total_questions} ${t.questions}`,
                  openExam.duration_seconds != null && `${Math.round(openExam.duration_seconds / 60)} ${t.min}`,
                  openExam.tutor_name && `Tutor: ${openExam.tutor_name}`,
                ].filter(Boolean).join(' · ')}
              </span>
            </div>
            <div className="flex gap-6">
              {openExam.closes_at && (
                <div className="flex flex-col gap-0.5">
                  <span className="text-[#93C5FD] text-[11px] font-semibold uppercase tracking-wide">{t.closes}</span>
                  <span className="text-white font-mono text-[18px] font-bold">{fmtTime(openExam.closes_at)} WIB</span>
                </div>
              )}
              <div className="flex flex-col gap-0.5">
                <span className="text-[#93C5FD] text-[11px] font-semibold uppercase tracking-wide">{t.attempts}</span>
                <span className="text-white font-mono text-[18px] font-bold">
                  {openExam.attempts_used ?? 0} / {openExam.max_attempts ?? 1}
                </span>
              </div>
            </div>
            <Link
              to={`/student/exam?id=${openExam.id}`}
              className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-white text-[#1565C0] font-extrabold text-[13px] no-underline hover:bg-[#F0F7FF] transition-colors shadow-sm flex-none"
            >
              {t.startExam}
              <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M5 12h14 M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </Link>
          </div>
        )}

        {/* ── Main 2-column grid ── */}
        <div className="grid grid-cols-[1fr_320px] gap-5 items-start">

          {/* ══ LEFT ══ */}
          <div className="flex flex-col gap-5 min-w-0">

            {/* My Classes */}
            <section>
              <div className="flex items-center justify-between mb-3">
                <h2 className="m-0 text-[16px] font-extrabold text-[#111827]">{t.myClasses}</h2>
                <Link to="/student/classes" className="text-[13px] font-semibold text-[#1565C0] no-underline hover:underline">
                  {t.viewAll} →
                </Link>
              </div>
              {classesLoading ? (
                <Spinner />
              ) : classes.length === 0 ? (
                <Empty text={t.noClass} />
              ) : (
                <div className="grid grid-cols-[repeat(auto-fill,minmax(148px,1fr))] gap-3">
                  {classes.slice(0, 4).map((c, idx) => {
                    const { bg, light } = CLASS_COLORS[idx % CLASS_COLORS.length]
                    const name = c.name ?? c.subject ?? '—'
                    return (
                      <Link
                        key={c.id}
                        to="/student/classes"
                        className="bg-white rounded-2xl border border-[#E5E7EB] p-4 flex flex-col gap-2.5 no-underline text-inherit hover:shadow-md hover:border-[#C7D2FE] transition-all"
                      >
                        <span className="w-10 h-10 rounded-xl flex items-center justify-center flex-none" style={{ background: light }}>
                          <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true">
                            <path d={getSubjectIcon(name)} fill="none" stroke={bg} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </span>
                        <div>
                          <p className="m-0 font-extrabold text-[14px] text-[#111827] leading-snug">{name}</p>
                          <p className="m-0 text-[12px] text-[#6B7280] mt-0.5">
                            {c.tutor_name ? `Tutor: ${c.tutor_name}` : '—'}
                          </p>
                        </div>
                        <span className="text-[12px] font-bold" style={{ color: bg }}>
                          {c.material_count ?? 0} {t.materials}
                        </span>
                      </Link>
                    )
                  })}
                </div>
              )}
            </section>

            {/* My Exams */}
            <section className="bg-white rounded-2xl border border-[#E5E7EB] overflow-hidden">
              <div className="px-5 py-4 border-b border-[#F3F4F6] flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="m-0 text-[16px] font-extrabold text-[#111827]">{t.myExams}</h2>
                  <div className="inline-flex items-center gap-1 bg-[#F3F4F6] p-0.5 rounded-lg">
                    {[
                      ['all', t.typeAll],
                      ['exam', t.typeExam],
                      ['quiz', t.typeQuiz],
                    ].map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setExamTypeFilter(val)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-bold border-0 cursor-pointer transition-colors ${
                          examTypeFilter === val
                            ? 'bg-white text-[#1565C0] shadow-sm'
                            : 'bg-transparent text-[#6B7280] hover:text-[#111827]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <Link to="/student/exams" className="text-[13px] font-semibold text-[#1565C0] no-underline hover:underline">
                  {t.viewAll} →
                </Link>
              </div>
              {(() => {
                const filteredExams = exams.filter((e) => {
                  const type = (e.exam_type ?? 'exam').toLowerCase()
                  return examTypeFilter === 'all' ? true : type === examTypeFilter
                })
                if (examsLoading) return <div className="px-5"><Spinner /></div>
                if (filteredExams.length === 0) return <div className="px-5"><Empty text={t.noExam} /></div>
                return filteredExams.slice(0, 4).map((e, idx) => {
                  const status    = e.status ?? 'soon'
                  const cfg       = STATUS_CFG[status] ?? STATUS_CFG.soon
                  const name      = e.title ?? e.name ?? '—'
                  const isQuiz    = (e.exam_type ?? 'exam').toLowerCase() === 'quiz'
                  const maxAtt    = isQuiz ? Math.max(1, Number(e.max_attempts ?? 1)) : 1
                  const usedAtt   = Number(e.attempts_used ?? 0)
                  const remAtt    = Math.max(0, maxAtt - usedAtt)
                  const typeBadge = isQuiz ? t.badgeQuiz : t.badgeExam
                  const attemptInfo = isQuiz
                    ? `${remAtt}/${maxAtt} ${t.attemptsLeft}`
                    : t.singleAttempt
                  const metaParts = e.meta
                    ? [e.meta]
                    : [
                        e.subject,
                        e.opens_at && fmtDate(e.opens_at, lang),
                        e.duration_seconds && `${Math.round(e.duration_seconds / 60)} ${t.min}`,
                        attemptInfo,
                        isQuiz && e.count_toward_grade === false ? t.practiceOnly : null,
                      ].filter(Boolean)
                  const href =
                    status === 'open'  ? `/student/exam?id=${e.id}` :
                    status === 'done' && e.result_id ? `/student/result?id=${e.result_id}` : null
                  const ctaLabel =
                    status === 'open'
                      ? (isQuiz && usedAtt > 0 && e.attempt_status !== 'in_progress' ? t.ctaRetake : t.ctaStart)
                      : t.ctaScore
                  return (
                    <div key={e.id}>
                      {idx > 0 && <Divider />}
                      <div className="flex items-center gap-3 px-5 py-3.5">
                        <span className={`flex-none w-12 text-center font-mono text-[11px] font-bold py-1 rounded-md ${
                          isQuiz ? 'bg-[#CCFBF1] text-[#0F766E]' : 'bg-[#DBEAFE] text-[#1D4ED8]'
                        }`}>
                          {typeBadge}
                        </span>
                        <div className="flex-1 min-w-0">
                          <Link to={`/student/exam-detail?id=${e.id}`} className="font-bold text-[14px] text-[#111827] no-underline hover:text-[#1565C0] truncate block">
                            {name}
                          </Link>
                          {metaParts.length > 0 && (
                            <p className="m-0 text-[12px] text-[#9CA3AF] mt-0.5 truncate">{metaParts.join(' · ')}</p>
                          )}
                        </div>
                        <span className={`flex-none inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${cfg.badge}`}>
                          <svg width="11" height="11" viewBox="0 0 24 24" aria-hidden="true" className="flex-none">
                            <path d={cfg.icon} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                          {t[`s${status.charAt(0).toUpperCase()}${status.slice(1)}`] ?? status}
                        </span>
                        {href && (
                          <Link to={href} className="flex-none inline-flex items-center h-8 px-3 rounded-lg bg-[#1565C0] text-white no-underline font-bold text-[12px] hover:bg-[#1255A8] transition-colors">
                            {ctaLabel}
                          </Link>
                        )}
                      </div>
                    </div>
                  )
                })
              })()}
            </section>

            {/* New Materials */}
            <section className="bg-white rounded-2xl border border-[#E5E7EB] overflow-hidden">
              <div className="px-5 py-4 border-b border-[#F3F4F6] flex items-center justify-between">
                <h2 className="m-0 text-[16px] font-extrabold text-[#111827]">{t.newMat}</h2>
                <Link to="/student/classes" className="text-[13px] font-semibold text-[#1565C0] no-underline hover:underline">
                  {t.viewAll} →
                </Link>
              </div>
              {matsLoading ? (
                <div className="px-5"><Spinner /></div>
              ) : materials.length === 0 ? (
                <div className="px-5"><Empty text={t.noMat} /></div>
              ) : (
                materials.slice(0, 5).map((m, idx) => {
                  const kind    = (m.type ?? m.kind ?? '').toUpperCase()
                  const isPDF   = kind === 'PDF'
                  const isVideo = kind === 'VIDEO'
                  const label   = isPDF ? 'PDF' : isVideo ? 'Video' : kind || '—'
                  const href    = m.url ?? m.file_url ?? m.video_url ?? m.file_path ?? '#'
                  return (
                    <div key={m.id}>
                      {idx > 0 && <Divider />}
                      <a
                        href={href}
                        target={href !== '#' ? '_blank' : undefined}
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 px-5 py-3.5 no-underline text-[#1F2937] hover:bg-[#F9FAFB] transition-colors"
                      >
                        <span className={`flex-none w-11 text-center font-mono text-[11px] font-bold py-1 rounded-md ${
                          isPDF ? 'bg-[#FEE2E2] text-[#991B1B]' : isVideo ? 'bg-[#DBEAFE] text-[#1D4ED8]' : 'bg-[#F3F4F6] text-[#374151]'
                        }`}>{label}</span>
                        <div className="flex-1 min-w-0">
                          <p className="m-0 font-semibold text-[14px] text-[#111827] truncate">{m.title}</p>
                          <p className="m-0 text-[12px] text-[#9CA3AF] mt-0.5">
                            {[m.subject, m.created_at && fmtDate(m.created_at, lang)].filter(Boolean).join(' · ')}
                          </p>
                        </div>
                        <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" className="flex-none text-[#D1D5DB]">
                          <path d="M9 18l6-6-6-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </a>
                    </div>
                  )
                })
              )}
            </section>
          </div>

          {/* ══ RIGHT SIDEBAR ══ */}
          <div className="flex flex-col gap-5">

            {/* Today's Schedule */}
            <section className="bg-white rounded-2xl border border-[#E5E7EB] overflow-hidden">
              <div className="px-5 py-4 border-b border-[#F3F4F6]">
                <h2 className="m-0 text-[15px] font-extrabold text-[#111827]">{t.today}</h2>
              </div>
              <div className="px-5 py-1">
                {schedLoading ? (
                  <Spinner />
                ) : schedule.length === 0 ? (
                  <Empty text={t.noSchedule} />
                ) : (
                  schedule.map((s, idx) => {
                    const timeStr = s.start_time && s.end_time
                      ? `${fmtTime(s.start_time)}–${fmtTime(s.end_time)}`
                      : s.time ?? '—'
                    const isExam = s.type === 'exam'
                    return (
                      <div key={s.id ?? timeStr}>
                        {idx > 0 && <Divider />}
                        <div className="flex gap-3 py-3">
                          <span className="font-mono text-[12px] font-semibold text-[#1565C0] w-[86px] flex-none leading-tight pt-0.5">
                            {timeStr}
                          </span>
                          <div>
                            <p className="m-0 font-bold text-[14px] text-[#111827]">{s.subject ?? s.title ?? '—'}</p>
                            <p className="m-0 text-[12px] text-[#9CA3AF] mt-0.5">
                              {isExam ? t.cbt : s.tutor_name ? `Tutor: ${s.tutor_name}` : '—'}
                            </p>
                          </div>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </section>

            {/* Recent Scores */}
            <section className="bg-white rounded-2xl border border-[#E5E7EB] overflow-hidden">
              <div className="px-5 py-4 border-b border-[#F3F4F6] flex items-center justify-between">
                <h2 className="m-0 text-[15px] font-extrabold text-[#111827]">{t.scores}</h2>
                <Link to="/student/scores" className="text-[13px] font-semibold text-[#1565C0] no-underline hover:underline">
                  {t.viewAll} →
                </Link>
              </div>
              <div className="px-5 py-1">
                {scoresLoading ? (
                  <Spinner />
                ) : scores.length === 0 ? (
                  <Empty text={t.noScores} />
                ) : (
                  scores.map((r, idx) => (
                    <div key={r.id ?? r.result_id}>
                      {idx > 0 && <Divider />}
                      <Link
                        to={r.result_id ? `/student/result?id=${r.result_id}` : '#'}
                        className="flex items-center gap-3 py-3 no-underline text-[#1F2937] hover:opacity-75 transition-opacity"
                      >
                        <div className="flex-1 min-w-0">
                          <p className="m-0 font-semibold text-[13px] text-[#111827] truncate">
                            {r.exam_title ?? r.name ?? '—'}
                          </p>
                          <p className="m-0 text-[12px] text-[#9CA3AF] mt-0.5">
                            {r.submitted_at ? fmtDate(r.submitted_at, lang) : r.date ?? ''}
                          </p>
                        </div>
                        <span className="font-mono text-[22px] font-extrabold text-[#1565C0] flex-none">
                          {Math.round(r.score)}
                        </span>
                      </Link>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        </div>
      </div>
    </StudentLayout>
  )
}
