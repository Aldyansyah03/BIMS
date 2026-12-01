import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import StudentLayout from '../components/layout/StudentLayout'
import { getMyClasses, getMyMaterials } from '../services/studentService'
import { getStudentExams } from '../services/examService'
import { useAuth } from '../hooks/useAuth'
import { useLang } from '../hooks/useLang'

const TEXT = {
  en: {
    title: 'My Classes', subtitle: 'Your enrolled subjects and study materials',
    materials: 'materials', tutor: 'Tutor', subjects: 'subjects',
    noClass: 'You are not enrolled in any subjects yet.',
    matTitle: 'Weekly Course Content', noMat: 'No materials or activities available yet.',
    allMat: 'All subjects', loading: 'Loading…',
    today: 'today', yesterday: 'yesterday',
    weekLabel: (w) => `Week #${String(w).padStart(2, '0')}`,
    generalWeek: 'General Materials & Activities',
    badgeQuiz: 'Quiz', badgeExam: 'Exam',
    viewCourse: 'View Course',
    myCourses: 'My courses',
    timeline: 'Timeline',
    noTimeline: 'No upcoming quizzes or exams.',
    searchPh: 'Search by activity name',
  },
  id: {
    title: 'Kelas Saya', subtitle: 'Mata pelajaran dan materi belajar kamu',
    materials: 'materi', tutor: 'Tutor', subjects: 'mata pelajaran',
    noClass: 'Kamu belum terdaftar di mata pelajaran manapun.',
    matTitle: 'Konten Pembelajaran Per Minggu', noMat: 'Belum ada materi atau aktivitas tersedia.',
    allMat: 'Semua mata pelajaran', loading: 'Memuat…',
    today: 'hari ini', yesterday: 'kemarin',
    weekLabel: (w) => `Minggu Ke-${String(w).padStart(2, '0')}`,
    generalWeek: 'Materi & Aktivitas Umum',
    badgeQuiz: 'Quiz', badgeExam: 'Ujian',
    viewCourse: 'Buka Mata Pelajaran',
    myCourses: 'Mata pelajaran saya',
    timeline: 'Timeline Aktivitas',
    noTimeline: 'Tidak ada jadwal quiz atau ujian terdekat.',
    searchPh: 'Cari aktivitas atau nama mata pelajaran',
  },
}

const SUBJECT_COLORS = [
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
  english: 'M4 7h16 M4 12h10 M4 17h13',
  bio:     'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
  history: 'M12 8v4l3 3 M3.05 11a9 9 0 1 0 .5-4.5',
  default: 'M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z',
}

function getSubjectIcon(name = '') {
  const n = name.toLowerCase()
  if (n.includes('mat') || n.includes('math')) return SUBJECT_ICONS.math
  if (n.includes('fis') || n.includes('phys')) return SUBJECT_ICONS.physics
  if (n.includes('kim') || n.includes('chem')) return SUBJECT_ICONS.chem
  if (n.includes('ing') || n.includes('eng'))  return SUBJECT_ICONS.english
  if (n.includes('bio'))                        return SUBJECT_ICONS.bio
  if (n.includes('sej') || n.includes('hist')) return SUBJECT_ICONS.history
  return SUBJECT_ICONS.default
}

function fmtDate(iso, lang) {
  if (!iso) return ''
  const d = new Date(iso)
  const now = new Date()
  const diffDays = Math.floor((now - d) / 86400000)
  if (diffDays === 0) return TEXT[lang].today
  if (diffDays === 1) return TEXT[lang].yesterday
  try { return d.toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-US', { day: 'numeric', month: 'short' }) }
  catch { return iso }
}

function useFetch(fn) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    let alive = true
    fn()
      .then(r => { if (alive) setData(r.data.data ?? r.data) })
      .catch(() => { if (alive) setData([]) })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return { data, loading }
}

function Spinner() {
  return (
    <div className="flex justify-center py-8">
      <div className="w-5 h-5 border-2 border-[#1565C0] border-t-transparent rounded-full animate-spin" />
    </div>
  )
}

function Divider() { return <div className="border-t border-[#F3F4F6]" /> }

export default function StudentClasses() {
  const { lang, setLang } = useLang()
  const t = TEXT[lang]
  const { user } = useAuth()

  // classesRaw: [{ id, name, academic_year, subjects: [{ cs_id, subject_name, tutor_name, material_count }] }]
  const { data: classesRaw, loading: classesLoading } = useFetch(getMyClasses)
  const { data: matsRaw,    loading: matsLoading     } = useFetch(() => getMyMaterials(100))
  const { data: examsRaw,   loading: examsLoading    } = useFetch(getStudentExams)

  const classrooms = Array.isArray(classesRaw) ? classesRaw : []
  const materials  = Array.isArray(matsRaw)    ? matsRaw    : []
  const exams      = Array.isArray(examsRaw)   ? examsRaw   : []

  // Track selected cs_id for material filter & collapsed weeks
  const [activeCsId, setActiveCsId] = useState(null)
  const [collapsedWeeks, setCollapsedWeeks] = useState({})
  const [searchQ, setSearchQ] = useState('')

  // Build flat list of all subjects with color index
  let colorIdx = 0
  const allSubjects = classrooms.flatMap(cls =>
    (cls.subjects ?? []).map(s => ({ ...s, classroom_id: cls.id, classroom_name: cls.name, colorIdx: colorIdx++ }))
  )

  const activeSubject = activeCsId ? allSubjects.find(s => s.cs_id === activeCsId) : null

  const filteredMats = activeSubject
    ? materials.filter(m =>
        Number(m.classroom_subject_id) === activeCsId ||
        (!m.classroom_subject_id && Number(m.classroom_id) === Number(activeSubject.classroom_id))
      )
    : materials

  const filteredExams = activeSubject
    ? exams.filter(e =>
        Number(e.classroom_subject_id) === activeCsId ||
        (!e.classroom_subject_id && Number(e.classroom_id) === Number(activeSubject.classroom_id))
      )
    : exams

  const timelineExams = filteredExams.filter((e) => {
    if (!searchQ.trim()) return true
    const q = searchQ.toLowerCase()
    return (e.title ?? '').toLowerCase().includes(q) || (e.subject ?? '').toLowerCase().includes(q)
  })

  // Group materials + exams/quizzes by week_number (LMS weekly structure)
  const weekMap = new Map()
  for (const m of filteredMats) {
    const wk = m.week_number ? Number(m.week_number) : 0
    if (!weekMap.has(wk)) weekMap.set(wk, { week: wk, materials: [], exams: [] })
    weekMap.get(wk).materials.push(m)
  }
  for (const e of filteredExams) {
    const wk = e.week_number ? Number(e.week_number) : 0
    if (!weekMap.has(wk)) weekMap.set(wk, { week: wk, materials: [], exams: [] })
    weekMap.get(wk).exams.push(e)
  }
  const weekSections = Array.from(weekMap.values()).sort((a, b) => {
    if (a.week === 0) return 1
    if (b.week === 0) return -1
    return a.week - b.week
  })
  const toggleWeek = (wk) => setCollapsedWeeks(prev => ({ ...prev, [wk]: !prev[wk] }))

  return (
    <StudentLayout lang={lang} setLang={setLang}>
      <div className="max-w-[1200px] mx-auto px-6 py-7 pb-16">

        {/* Header */}
        <div className="mb-6">
          <p className="text-[13px] text-[#9CA3AF] m-0 mb-0.5">{user?.tenant?.name ?? 'BIMS'}</p>
          <h1 className="m-0 text-[24px] font-extrabold text-[#111827]">{t.title}</h1>
          <p className="m-0 text-[14px] text-[#6B7280] mt-1">{t.subtitle}</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_290px] gap-6 items-start">
          <div>
            {/* Subject cards */}
            {classesLoading ? (
              <Spinner />
            ) : classrooms.length === 0 || allSubjects.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#E5E7EB] p-12 text-center mb-6">
                <svg width="40" height="40" viewBox="0 0 24 24" className="mx-auto mb-3 text-[#D1D5DB]" aria-hidden="true">
                  <path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <p className="text-[14px] text-[#9CA3AF] m-0">{t.noClass}</p>
              </div>
            ) : (
              <>
                {/* Group by classroom */}
                {classrooms.map(cls => (
                  <div key={cls.id} className="mb-6">
                    {/* Classroom heading */}
                    <div className="flex items-center gap-2 mb-3">
                      <h2 className="m-0 text-[15px] font-extrabold text-[#111827]">{cls.name}</h2>
                      <span className="text-[12px] text-[#9CA3AF]">· {cls.academic_year}</span>
                    </div>

                    <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3">
                      {(cls.subjects ?? []).map((s, idx) => {
                        const { bg, light } = SUBJECT_COLORS[idx % SUBJECT_COLORS.length]
                        const isActive = activeCsId === s.cs_id
                        return (
                          <div
                            key={s.cs_id}
                            onClick={() => setActiveCsId(isActive ? null : s.cs_id)}
                            className={`text-left bg-white rounded-2xl border p-4 flex flex-col gap-3 transition-all cursor-pointer ${
                              isActive
                                ? 'border-[#1565C0] shadow-[0_0_0_2px_#1565C020]'
                                : 'border-[#E5E7EB] hover:shadow-md hover:border-[#C7D2FE]'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="w-10 h-10 rounded-xl flex items-center justify-center flex-none" style={{ background: light }}>
                                <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true">
                                  <path d={getSubjectIcon(s.subject_name)} fill="none" stroke={bg} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                              </span>
                              {isActive && (
                                <span className="text-[10px] font-bold bg-[#EEF4FF] text-[#1565C0] px-1.5 py-0.5 rounded-full">Filter</span>
                              )}
                            </div>
                            <div className="flex-1">
                              <p className="m-0 font-extrabold text-[14px] text-[#111827]">{s.subject_name}</p>
                              <p className="m-0 text-[12px] text-[#6B7280] mt-0.5">
                                {s.tutor_name ? `${t.tutor}: ${s.tutor_name}` : '—'}
                              </p>
                            </div>
                            <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#F3F4F6]">
                              <span className="text-[12px] font-bold" style={{ color: bg }}>
                                {s.material_count ?? 0} {t.materials}
                              </span>
                              <Link
                                to={`/student/course?cs_id=${s.cs_id}`}
                                onClick={(ev) => ev.stopPropagation()}
                                className="inline-flex items-center h-8 px-3 rounded-lg border border-[#1565C0] text-[#1565C0] font-bold text-[12px] no-underline hover:bg-[#1565C0] hover:text-white transition-colors"
                              >
                                {t.viewCourse}
                              </Link>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </>
            )}

            {/* Timeline Card */}
            <section className="bg-white rounded-2xl border border-[#E5E7EB] p-5 mb-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <h2 className="m-0 text-[16px] font-extrabold text-[#111827]">{t.timeline}</h2>
                <input
                  type="search"
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  placeholder={t.searchPh}
                  className="h-9 px-3 rounded-xl border border-[#E5E7EB] text-[13px] text-[#111827] w-full sm:w-64 focus:outline-none focus:border-[#1565C0]"
                />
              </div>
              {examsLoading ? (
                <Spinner />
              ) : timelineExams.length === 0 ? (
                <p className="m-0 text-[13px] text-[#9CA3AF] py-3">{t.noTimeline}</p>
              ) : (
                <div className="flex flex-col divide-y divide-[#F3F4F6]">
                  {timelineExams.slice(0, 6).map((e) => {
                    const isQuiz = (e.exam_type ?? 'exam').toLowerCase() === 'quiz'
                    return (
                      <div key={e.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className={`flex-none w-12 text-center font-mono text-[11px] font-bold py-1 rounded-md ${
                            isQuiz ? 'bg-[#CCFBF1] text-[#0F766E]' : 'bg-[#DBEAFE] text-[#1D4ED8]'
                          }`}>
                            {isQuiz ? t.badgeQuiz : t.badgeExam}
                          </span>
                          <div className="min-w-0">
                            <Link to={`/student/exam-detail?id=${e.id}`} className="font-bold text-[14px] text-[#111827] no-underline hover:text-[#1565C0] block truncate">
                              {e.title}
                            </Link>
                            <p className="m-0 text-[12px] text-[#9CA3AF] truncate">
                              {[e.subject, e.closes_at && fmtDate(e.closes_at, lang)].filter(Boolean).join(' · ')}
                            </p>
                          </div>
                        </div>
                        <Link
                          to={`/student/exam-detail?id=${e.id}`}
                          className="flex-none inline-flex items-center h-8 px-3 rounded-lg border border-[#D1D5DB] text-[#374151] font-bold text-[12px] no-underline hover:border-[#1565C0] hover:text-[#1565C0]"
                        >
                          {isQuiz ? (lang === 'id' ? 'Buka Quiz' : 'Open Quiz') : (lang === 'id' ? 'Buka Ujian' : 'Open Exam')}
                        </Link>
                      </div>
                    )
                  })}
                </div>
              )}
            </section>

        {/* Weekly LMS Course Content */}
        <section className="flex flex-col gap-3">
          <div className="bg-white rounded-2xl border border-[#E5E7EB] px-5 py-4 flex items-center justify-between">
            <div>
              <h2 className="m-0 text-[16px] font-extrabold text-[#111827]">{t.matTitle}</h2>
              {activeCsId && (
                <p className="m-0 text-[12px] text-[#9CA3AF] mt-0.5">
                  {activeSubject?.subject_name ?? ''}
                </p>
              )}
            </div>
            {activeCsId && (
              <button type="button" onClick={() => setActiveCsId(null)}
                className="text-[12px] font-semibold text-[#9CA3AF] hover:text-[#1565C0] border-0 bg-transparent cursor-pointer">
                {t.allMat} ×
              </button>
            )}
          </div>

          {matsLoading || examsLoading ? (
            <div className="bg-white rounded-2xl border border-[#E5E7EB] px-5"><Spinner /></div>
          ) : weekSections.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#E5E7EB] px-5 py-8 text-center text-[14px] text-[#9CA3AF]">{t.noMat}</div>
          ) : (
            weekSections.map(({ week, materials: wMats, exams: wExams }) => {
              const isCollapsed = Boolean(collapsedWeeks[week])
              const heading = week === 0 ? t.generalWeek : t.weekLabel(week)
              return (
                <div key={week} className="bg-white rounded-2xl border border-[#E5E7EB] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggleWeek(week)}
                    className="w-full px-5 py-3.5 bg-[#FFF8F6] hover:bg-[#FEF2EE] border-0 border-b border-[#F3F4F6] flex items-center justify-between cursor-pointer text-left transition-colors"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="font-extrabold text-[14px] text-[#111827]">{heading}</span>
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
                        const href    = m.url ?? m.file_url ?? m.video_url ?? m.file_path ?? '#'
                        return (
                          <div key={`m-${m.id}`}>
                            {idx > 0 && <Divider />}
                            <a href={href} target={href !== '#' ? '_blank' : undefined} rel="noopener noreferrer"
                              className="flex items-center gap-3 px-5 py-3.5 no-underline text-[#1F2937] hover:bg-[#F9FAFB] transition-colors">
                              <span className={`flex-none w-12 text-center font-mono text-[11px] font-bold py-1.5 rounded-md ${
                                isPDF ? 'bg-[#FEE2E2] text-[#991B1B]' : isVideo ? 'bg-[#DBEAFE] text-[#1D4ED8]' : 'bg-[#F3F4F6] text-[#374151]'
                              }`}>{label}</span>
                              <div className="flex-1 min-w-0">
                                <p className="m-0 font-semibold text-[14px] text-[#111827] truncate">{m.title}</p>
                                <p className="m-0 text-[12px] text-[#9CA3AF] mt-0.5">
                                  {[m.classroom?.name, m.created_at && fmtDate(m.created_at, lang)].filter(Boolean).join(' · ')}
                                </p>
                              </div>
                              <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" className="flex-none text-[#D1D5DB]">
                                <path d="M9 18l6-6-6-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                              </svg>
                            </a>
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
                                    e.subject,
                                    isQuiz ? `${usedAtt}/${maxAtt}` : '1x',
                                    e.final_grade != null ? `${lang === 'id' ? 'Nilai' : 'Grade'}: ${Number(e.final_grade).toFixed(0)}` : null,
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
                </div>
              )
            })
          )}
        </section>
          </div>

          {/* Right Sidebar: My courses (LMS quick navigation) */}
          <aside className="bg-white rounded-2xl border border-[#E5E7EB] p-5 lg:sticky lg:top-20">
            <h2 className="m-0 mb-3 text-[15px] font-extrabold text-[#111827]">{t.myCourses}</h2>
            {classesLoading ? (
              <Spinner />
            ) : allSubjects.length === 0 ? (
              <p className="m-0 text-[13px] text-[#9CA3AF]">{t.noClass}</p>
            ) : (
              <div className="flex flex-col gap-2">
                {allSubjects.map((s) => (
                  <Link
                    key={s.cs_id}
                    to={`/student/course?cs_id=${s.cs_id}`}
                    className="flex items-start gap-2.5 p-2 rounded-xl no-underline text-[#1565C0] hover:bg-[#EEF4FF] transition-colors"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" className="flex-none mt-0.5">
                      <path d="M22 10v6M2 10l10-5 10 5-10 5z M6 12v5c3 3 9 3 12 0v-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <div className="min-w-0">
                      <p className="m-0 text-[13px] font-bold leading-snug">{s.subject_name}</p>
                      <p className="m-0 text-[11px] text-[#6B7280]">{s.classroom_name}</p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </aside>
        </div>
      </div>
    </StudentLayout>
  )
}
