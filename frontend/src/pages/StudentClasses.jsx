import { useState, useEffect } from 'react'
import StudentLayout from '../components/layout/StudentLayout'
import { getMyClasses, getMyMaterials } from '../services/studentService'
import { useAuth } from '../hooks/useAuth'
import { useLang } from '../hooks/useLang'

const TEXT = {
  en: {
    title: 'My Classes', subtitle: 'Your enrolled subjects and study materials',
    materials: 'materials', tutor: 'Tutor', subjects: 'subjects',
    noClass: 'You are not enrolled in any subjects yet.',
    matTitle: 'Study materials', noMat: 'No materials available yet.',
    allMat: 'All subjects', loading: 'Loading…',
    today: 'today', yesterday: 'yesterday',
  },
  id: {
    title: 'Kelas Saya', subtitle: 'Mata pelajaran dan materi belajar kamu',
    materials: 'materi', tutor: 'Tutor', subjects: 'mata pelajaran',
    noClass: 'Kamu belum terdaftar di mata pelajaran manapun.',
    matTitle: 'Materi belajar', noMat: 'Belum ada materi tersedia.',
    allMat: 'Semua mata pelajaran', loading: 'Memuat…',
    today: 'hari ini', yesterday: 'kemarin',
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
  const { data: matsRaw,    loading: matsLoading     } = useFetch(() => getMyMaterials(50))

  const classrooms = Array.isArray(classesRaw) ? classesRaw : []
  const materials  = Array.isArray(matsRaw)    ? matsRaw    : []

  // Track selected cs_id for material filter
  const [activeCsId, setActiveCsId] = useState(null)

  // Build flat list of all subjects with color index
  let colorIdx = 0
  const allSubjects = classrooms.flatMap(cls =>
    (cls.subjects ?? []).map(s => ({ ...s, classroom_name: cls.name, colorIdx: colorIdx++ }))
  )

  const filteredMats = activeCsId
    ? materials.filter(m => m.classroom_subject_id === activeCsId || m.subject === allSubjects.find(s => s.cs_id === activeCsId)?.subject_name)
    : materials

  return (
    <StudentLayout lang={lang} setLang={setLang}>
      <div className="max-w-[1200px] mx-auto px-6 py-7 pb-16">

        {/* Header */}
        <div className="mb-6">
          <p className="text-[13px] text-[#9CA3AF] m-0 mb-0.5">{user?.tenant?.name ?? 'BIMS'}</p>
          <h1 className="m-0 text-[24px] font-extrabold text-[#111827]">{t.title}</h1>
          <p className="m-0 text-[14px] text-[#6B7280] mt-1">{t.subtitle}</p>
        </div>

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

                <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-3">
                  {(cls.subjects ?? []).map((s, idx) => {
                    const { bg, light } = SUBJECT_COLORS[idx % SUBJECT_COLORS.length]
                    const isActive = activeCsId === s.cs_id
                    return (
                      <button
                        key={s.cs_id}
                        type="button"
                        onClick={() => setActiveCsId(isActive ? null : s.cs_id)}
                        className={`text-left bg-white rounded-2xl border p-4 flex flex-col gap-2.5 transition-all cursor-pointer ${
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
                        <div>
                          <p className="m-0 font-extrabold text-[14px] text-[#111827]">{s.subject_name}</p>
                          <p className="m-0 text-[12px] text-[#6B7280] mt-0.5">
                            {s.tutor_name ? `${t.tutor}: ${s.tutor_name}` : '—'}
                          </p>
                        </div>
                        <span className="text-[12px] font-bold" style={{ color: bg }}>
                          {s.material_count ?? 0} {t.materials}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
          </>
        )}

        {/* Materials section */}
        <section className="bg-white rounded-2xl border border-[#E5E7EB] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#F3F4F6] flex items-center justify-between">
            <div>
              <h2 className="m-0 text-[16px] font-extrabold text-[#111827]">{t.matTitle}</h2>
              {activeCsId && (
                <p className="m-0 text-[12px] text-[#9CA3AF] mt-0.5">
                  {allSubjects.find(s => s.cs_id === activeCsId)?.subject_name ?? ''}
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

          {matsLoading ? (
            <div className="px-5"><Spinner /></div>
          ) : filteredMats.length === 0 ? (
            <div className="px-5 py-6 text-center text-[14px] text-[#9CA3AF]">{t.noMat}</div>
          ) : (
            filteredMats.map((m, idx) => {
              const kind    = (m.type ?? m.kind ?? '').toUpperCase()
              const isPDF   = kind === 'PDF'
              const isVideo = kind === 'VIDEO'
              const label   = isPDF ? 'PDF' : isVideo ? 'Video' : kind || '—'
              const href    = m.url ?? m.file_url ?? m.video_url ?? m.file_path ?? '#'
              return (
                <div key={m.id}>
                  {idx > 0 && <Divider />}
                  <a href={href} target={href !== '#' ? '_blank' : undefined} rel="noopener noreferrer"
                    className="flex items-center gap-3 px-5 py-3.5 no-underline text-[#1F2937] hover:bg-[#F9FAFB] transition-colors">
                    <span className={`flex-none w-12 text-center font-mono text-[11px] font-bold py-1.5 rounded-md ${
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
    </StudentLayout>
  )
}
