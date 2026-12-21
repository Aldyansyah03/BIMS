import { useState, useEffect } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import StudentLayout from '../components/layout/StudentLayout'
import { getMyClasses, getMyMaterials } from '../services/studentService'
import { getStudentExams } from '../services/examService'
import { getLiveClasses, joinLiveClass } from '../services/liveClassService'
import { useLang } from '../hooks/useLang'
import { openProtectedMaterial } from '../utils/openMaterial'

const TEXT = {
  en: {
    backToClasses: 'My Classes',
    tutor: 'Tutor',
    courseIndex: 'Course Index',
    allWeeks: 'All weeks',
    weekLabel: (w) => `Week #${String(w).padStart(2, '0')}`,
    generalWeek: 'General Materials & Activities',
    empty: 'No materials, quizzes, or exams uploaded for this subject yet.',
    loading: 'Loading subject…',
    notFound: 'Subject not found.',
    badgeQuiz: 'Quiz',
    badgeExam: 'Exam',
    grade: 'Grade',
    attempts: 'attempts',
  },
  id: {
    backToClasses: 'Kelas Saya',
    tutor: 'Tutor',
    courseIndex: 'Daftar Minggu',
    allWeeks: 'Semua minggu',
    weekLabel: (w) => `Minggu Ke-${String(w).padStart(2, '0')}`,
    generalWeek: 'Materi & Aktivitas Umum',
    empty: 'Belum ada materi, quiz, atau ujian yang diunggah untuk mata pelajaran ini.',
    loading: 'Memuat mata pelajaran…',
    notFound: 'Mata pelajaran tidak ditemukan.',
    badgeQuiz: 'Quiz',
    badgeExam: 'Ujian',
    grade: 'Nilai',
    attempts: 'percobaan',
  },
}

function fmtDate(iso, lang) {
  if (!iso) return ''
  try {
    return new Date(iso).toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric' })
  } catch { return iso }
}

function Divider() { return <div className="border-t border-[#F3F4F6]" /> }

export default function StudentCourseDetail() {
  const [searchParams] = useSearchParams()
  const csId = Number(searchParams.get('cs_id') || 0)
  const { lang, setLang } = useLang()
  const t = TEXT[lang]

  const [classes, setClasses]     = useState([])
  const [materials, setMaterials] = useState([])
  const [exams, setExams]         = useState([])
  const [liveSessions, setLiveSessions] = useState([])
  const [loading, setLoading]     = useState(true)
  const [activeWeek, setActiveWeek] = useState(null)
  const [collapsed, setCollapsed]   = useState({})

  useEffect(() => {
    let alive = true
    setLoading(true)
    Promise.all([getMyClasses(), getMyMaterials(100), getStudentExams(), getLiveClasses().catch(() => ({ data: { sessions: [] } }))])
      .then(([cRes, mRes, eRes, lRes]) => {
        if (!alive) return
        setClasses(Array.isArray(cRes.data?.data ?? cRes.data) ? (cRes.data?.data ?? cRes.data) : [])
        setMaterials(Array.isArray(mRes.data?.data ?? mRes.data) ? (mRes.data?.data ?? mRes.data) : [])
        setExams(Array.isArray(eRes.data?.data ?? eRes.data) ? (eRes.data?.data ?? eRes.data) : [])
        setLiveSessions(Array.isArray(lRes.data?.sessions) ? lRes.data.sessions : [])
      })
      .catch(() => {})
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [csId])

  const allSubjects = classes.flatMap((cls) =>
    (cls.subjects ?? []).map((s) => ({
      ...s,
      classroom_id: cls.id,
      classroom_name: cls.name,
      academic_year: cls.academic_year,
    }))
  )
  const subject = allSubjects.find((s) => Number(s.cs_id) === csId) ?? null

  const subjectMaterials = subject
    ? materials.filter((m) =>
        Number(m.classroom_subject_id) === csId ||
        (!m.classroom_subject_id && Number(m.classroom_id) === Number(subject.classroom_id))
      )
    : []

  const subjectExams = subject
    ? exams.filter((e) =>
        Number(e.classroom_subject_id) === csId ||
        (!e.classroom_subject_id && Number(e.classroom_id) === Number(subject.classroom_id))
      )
    : []

  const subjectZooms = subject
    ? liveSessions.filter((z) =>
        Number(z.classroom_subject_id) === csId ||
        (!z.classroom_subject_id && Number(z.classroom_id) === Number(subject.classroom_id))
      )
    : []

  const weekMap = new Map()
  for (const m of subjectMaterials) {
    const wk = m.week_number ? Number(m.week_number) : 0
    if (!weekMap.has(wk)) weekMap.set(wk, { week: wk, materials: [], exams: [] })
    weekMap.get(wk).materials.push(m)
  }
  for (const e of subjectExams) {
    const wk = e.week_number ? Number(e.week_number) : 0
    if (!weekMap.has(wk)) weekMap.set(wk, { week: wk, materials: [], exams: [] })
    weekMap.get(wk).exams.push(e)
  }
  const weekSections = Array.from(weekMap.values()).sort((a, b) => {
    if (a.week === 0) return 1
    if (b.week === 0) return -1
    return a.week - b.week
  })

  const visibleWeeks = activeWeek === null
    ? weekSections
    : weekSections.filter((w) => w.week === activeWeek)

  const toggleWeek = (wk) => setCollapsed((p) => ({ ...p, [wk]: !p[wk] }))

  return (
    <StudentLayout lang={lang} setLang={setLang}>
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-7 pb-16">
        {loading ? (
          <div className="flex items-center justify-center py-20 gap-3 text-[#6B7280]">
            <div className="w-6 h-6 border-2 border-[#1565C0] border-t-transparent rounded-full animate-spin" />
            <span className="text-sm font-semibold">{t.loading}</span>
          </div>
        ) : !subject ? (
          <div className="bg-white rounded-2xl border border-[#E5E7EB] p-10 text-center">
            <p className="text-[#4B5563] font-semibold mb-4">{t.notFound}</p>
            <Link to="/student/classes" className="inline-flex items-center h-10 px-5 rounded-xl bg-[#1565C0] text-white font-bold text-sm no-underline">
              {t.backToClasses}
            </Link>
          </div>
        ) : (
          <>
            {/* Breadcrumb */}
            <nav className="text-[12px] text-[#6B7280] mb-3 flex flex-wrap items-center gap-1.5">
              <Link to="/student/classes" className="text-[#1565C0] font-semibold no-underline hover:underline">
                {t.backToClasses}
              </Link>
              <span>/</span>
              <span>{subject.classroom_name}</span>
              <span>/</span>
              <span className="text-[#111827] font-semibold">{subject.subject_name}</span>
            </nav>

            {/* Subject Header */}
            <div className="bg-gradient-to-br from-[#1565C0] to-[#1E3A8A] rounded-2xl p-6 text-white mb-6 shadow-[0_4px_20px_rgba(21,101,192,.18)] flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="text-[12px] font-semibold text-[#93C5FD]">
                  {subject.classroom_name}{subject.academic_year ? ` · ${subject.academic_year}` : ''}
                </span>
                <h1 className="m-0 mt-1 text-[26px] font-extrabold tracking-tight">{subject.subject_name}</h1>
                <p className="m-0 mt-1 text-[13px] text-[#DBEAFE]">
                  {t.tutor}: {subject.tutor_name || '—'} · {subjectMaterials.length} materi · {subjectExams.length} quiz/ujian
                </p>
              </div>
              <Link
                to="/student/live"
                className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-[13px] no-underline transition"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M15 10l4.553-2.276A1 1 0 0 1 21 8.618v6.764a1 1 0 0 1-1.447.894L15 14v-4z M3 6h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                {lang === 'id' ? 'Kelas Online (Zoom)' : 'Live Class (Zoom)'}
              </Link>
            </div>

            {/* Subject Zoom Sessions Banner */}
            {subjectZooms.length > 0 && (
              <div className="mb-6 bg-white rounded-2xl border border-[#E5E7EB] overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#F3F4F6] flex items-center justify-between gap-2">
                  <span className="font-extrabold text-[15px] text-[#111827]">
                    {lang === 'id' ? 'Kelas Online (Zoom) Mata Pelajaran Ini' : 'Zoom Sessions for This Subject'}
                  </span>
                  <Link to="/student/live" className="text-[12px] font-bold text-[#1565C0] no-underline hover:underline">
                    {lang === 'id' ? 'Lihat Detail →' : 'View Details →'}
                  </Link>
                </div>
                {subjectZooms.map((zs, idx) => {
                  const isScheduled = zs.phase === 'scheduled' || (zs.scheduled_at && new Date(zs.scheduled_at).getTime() > Date.now())
                  return (
                    <div key={zs.id} className={`px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 ${idx > 0 ? 'border-t border-[#F3F4F6]' : ''}`}>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 mb-0.5">
                          <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                            isScheduled ? 'bg-[#FEF3C7] text-[#92400E]' : 'bg-[#DCFCE7] text-[#15803D]'
                          }`}>
                            {isScheduled ? (lang === 'id' ? 'Terjadwal' : 'Scheduled') : 'LIVE'}
                          </span>
                          {zs.week_number && (
                            <span className="text-[11px] font-semibold text-[#6B7280]">{t.weekLabel(zs.week_number)}</span>
                          )}
                        </div>
                        <p className="m-0 font-bold text-[14px] text-[#111827] truncate">{zs.title}</p>
                        {zs.scheduled_at && (
                          <p className="m-0 text-[12px] text-[#6B7280]">
                            {lang === 'id' ? 'Jadwal' : 'Schedule'}: {new Date(zs.scheduled_at).toLocaleString(lang === 'id' ? 'id-ID' : 'en-US', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} WIB
                          </p>
                        )}
                      </div>
                      {isScheduled || !zs.zoom_link ? (
                        <span className="h-9 px-3.5 rounded-lg bg-[#F3F4F6] text-[#6B7280] font-bold text-[12px] inline-flex items-center">
                          {lang === 'id' ? 'Menunggu Jadwal' : 'Starts Soon'}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            joinLiveClass(zs.id).catch(() => {})
                            window.open(zs.zoom_link, '_blank', 'noopener,noreferrer')
                          }}
                          className="h-9 px-4 rounded-lg border-0 bg-[#1565C0] text-white font-bold text-[12px] cursor-pointer hover:bg-[#1255A8]"
                        >
                          {lang === 'id' ? 'Gabung Zoom' : 'Join Zoom'}
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            )}

            {/* 2-Column LMS Layout: Left Weekly Sidebar + Main Content */}
            <div className="grid grid-cols-1 lg:grid-cols-[270px_1fr] gap-5 items-start">
              {/* Left Sidebar: Weekly Course Index */}
              <aside className="bg-white rounded-2xl border border-[#E5E7EB] overflow-hidden lg:sticky lg:top-20">
                <div className="px-4 py-3.5 border-b border-[#F3F4F6] font-extrabold text-[14px] text-[#111827]">
                  {t.courseIndex}
                </div>
                <div className="p-2 flex flex-col gap-1">
                  <button
                    type="button"
                    onClick={() => setActiveWeek(null)}
                    className={`w-full text-left px-3 py-2 rounded-xl text-[13px] font-bold border-0 cursor-pointer transition ${
                      activeWeek === null ? 'bg-[#EEF4FF] text-[#1565C0]' : 'bg-transparent text-[#374151] hover:bg-[#F9FAFB]'
                    }`}
                  >
                    {t.allWeeks} ({weekSections.length})
                  </button>
                  {weekSections.map(({ week, materials: wMats, exams: wExams }) => {
                    const label = week === 0 ? t.generalWeek : t.weekLabel(week)
                    const active = activeWeek === week
                    return (
                      <button
                        key={week}
                        type="button"
                        onClick={() => setActiveWeek(week)}
                        className={`w-full text-left px-3 py-2 rounded-xl text-[13px] font-semibold border-0 cursor-pointer flex items-center justify-between transition ${
                          active ? 'bg-[#EEF4FF] text-[#1565C0] font-bold' : 'bg-transparent text-[#374151] hover:bg-[#F9FAFB]'
                        }`}
                      >
                        <span className="truncate">{label}</span>
                        <span className="text-[11px] font-mono text-[#9CA3AF] flex-none ml-2">
                          {wMats.length + wExams.length}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </aside>

              {/* Main Weekly Sections */}
              <div className="flex flex-col gap-4">
                {visibleWeeks.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-[#E5E7EB] p-10 text-center text-[14px] text-[#9CA3AF]">
                    {t.empty}
                  </div>
                ) : (
                  visibleWeeks.map(({ week, materials: wMats, exams: wExams }) => {
                    const isCollapsed = Boolean(collapsed[week])
                    const heading = week === 0 ? t.generalWeek : t.weekLabel(week)
                    return (
                      <section key={week} className="bg-white rounded-2xl border border-[#E5E7EB] overflow-hidden">
                        <button
                          type="button"
                          onClick={() => toggleWeek(week)}
                          className="w-full px-5 py-3.5 bg-[#FFF8F6] hover:bg-[#FEF2EE] border-0 border-b border-[#F3F4F6] flex items-center justify-between cursor-pointer text-left transition-colors"
                        >
                          <div className="flex items-center gap-2.5">
                            <span className="font-extrabold text-[15px] text-[#111827]">{heading}</span>
                            <span className="text-[11px] font-semibold text-[#6B7280] bg-white px-2 py-0.5 rounded-full border border-[#E5E7EB]">
                              {wMats.length + wExams.length}
                            </span>
                          </div>
                          <svg
                            width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"
                            className={`text-[#6B7280] transition-transform ${isCollapsed ? '' : 'rotate-180'}`}
                          >
                            <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </button>

                        {!isCollapsed && (
                          <div>
                            {wMats.map((m, idx) => {
                              const kind    = (m.type ?? m.kind ?? '').toUpperCase()
                              const isPDF   = kind === 'PDF'
                              const isVideo = kind === 'VIDEO'
                              const label   = isPDF ? 'PDF' : isVideo ? 'Video' : kind || '—'
                              return (
                                <div key={`m-${m.id}`}>
                                  {idx > 0 && <Divider />}
                                  <button
                                    type="button"
                                    onClick={() => openProtectedMaterial(m).catch(() => {})}
                                    className="w-full text-left flex items-center gap-3 px-5 py-3.5 bg-transparent border-0 cursor-pointer text-[#1F2937] hover:bg-[#F9FAFB] transition-colors"
                                  >
                                    <span className={`flex-none w-12 text-center font-mono text-[11px] font-bold py-1.5 rounded-md ${
                                      isPDF ? 'bg-[#FEE2E2] text-[#991B1B]' : isVideo ? 'bg-[#DBEAFE] text-[#1D4ED8]' : 'bg-[#F3F4F6] text-[#374151]'
                                    }`}>{label}</span>
                                    <div className="flex-1 min-w-0">
                                      <p className="m-0 font-semibold text-[14px] text-[#111827] truncate">{m.title}</p>
                                      {m.created_at && (
                                        <p className="m-0 text-[12px] text-[#9CA3AF] mt-0.5">{fmtDate(m.created_at, lang)}</p>
                                      )}
                                    </div>
                                    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" className="flex-none text-[#D1D5DB]">
                                      <path d="M9 18l6-6-6-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                    </svg>
                                  </button>
                                </div>
                              )
                            })}

                            {wExams.map((e, idx) => {
                              const isQuiz = (e.exam_type ?? 'exam').toLowerCase() === 'quiz'
                              const maxAtt = isQuiz ? Math.max(1, Number(e.max_attempts ?? 1)) : 1
                              const usedAtt = Number(e.attempts_used ?? 0)
                              return (
                                <div key={`e-${e.id}`}>
                                  {(wMats.length > 0 || idx > 0) && <Divider />}
                                  <Link
                                    to={`/student/exam-detail?id=${e.id}`}
                                    className="flex items-center gap-3 px-5 py-3.5 no-underline text-[#1F2937] hover:bg-[#F9FAFB] transition-colors"
                                  >
                                    <span className={`flex-none w-12 text-center font-mono text-[11px] font-bold py-1.5 rounded-md ${
                                      isQuiz ? 'bg-[#CCFBF1] text-[#0F766E]' : 'bg-[#DBEAFE] text-[#1D4ED8]'
                                    }`}>
                                      {isQuiz ? t.badgeQuiz : t.badgeExam}
                                    </span>
                                    <div className="flex-1 min-w-0">
                                      <p className="m-0 font-semibold text-[14px] text-[#111827] truncate">{e.title}</p>
                                      <p className="m-0 text-[12px] text-[#9CA3AF] mt-0.5">
                                        {[
                                          isQuiz ? `${usedAtt}/${maxAtt} ${t.attempts}` : '1x',
                                          e.final_grade != null ? `${t.grade}: ${Number(e.final_grade).toFixed(0)}` : null,
                                          e.closes_at && fmtDate(e.closes_at, lang),
                                        ].filter(Boolean).join(' · ')}
                                      </p>
                                    </div>
                                    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" className="flex-none text-[#D1D5DB]">
                                      <path d="M9 18l6-6-6-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                    </svg>
                                  </Link>
                                </div>
                              )
                            })}
                          </div>
                        )}
                      </section>
                    )
                  })
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </StudentLayout>
  )
}
