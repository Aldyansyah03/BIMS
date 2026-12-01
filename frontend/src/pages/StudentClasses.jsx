import { useState, useEffect } from 'react'
import StudentLayout from '../components/layout/StudentLayout'
import { getMyClasses, getMyMaterials } from '../services/studentService'
import { useAuth } from '../hooks/useAuth'
import { useLang } from '../hooks/useLang'

const TEXT = {
  en: {
    title: 'My Classes', subtitle: 'All your subjects and study materials',
    materials: 'materials', tutor: 'Tutor',
    noClass: 'You are not enrolled in any classes yet.',
    allMat: 'All materials',
    matTitle: 'Study materials',
    matSub: 'All materials from your classes',
    noMat: 'No materials available yet.',
    loading: 'Loading…',
    pdf: 'PDF', video: 'Video',
    today: 'today', yesterday: 'yesterday',
  },
  id: {
    title: 'Kelas Saya', subtitle: 'Semua mata pelajaran dan materi belajar kamu',
    materials: 'materi', tutor: 'Tutor',
    noClass: 'Kamu belum terdaftar di kelas manapun.',
    allMat: 'Semua materi',
    matTitle: 'Materi belajar',
    matSub: 'Semua materi dari kelas kamu',
    noMat: 'Belum ada materi tersedia.',
    loading: 'Memuat…',
    pdf: 'PDF', video: 'Video',
    today: 'hari ini', yesterday: 'kemarin',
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

function fmtDate(iso, lang) {
  if (!iso) return ''
  const d = new Date(iso)
  const now = new Date()
  const diffDays = Math.floor((now - d) / 86400000)
  if (diffDays === 0) return TEXT[lang].today
  if (diffDays === 1) return TEXT[lang].yesterday
  try {
    return d.toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-US', { day: 'numeric', month: 'short' })
  } catch { return iso }
}

function useFetch(fn) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    let alive = true
    fn()
      .then((r) => { if (alive) setData(r.data.data ?? r.data) })
      .catch(() => { if (alive) setData([]) })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return { data, loading }
}

function Spinner() {
  return (
    <div className="flex items-center gap-2 py-8 justify-center text-[#9CA3AF]">
      <div className="w-5 h-5 border-2 border-[#1565C0] border-t-transparent rounded-full animate-spin" />
    </div>
  )
}

function Divider() { return <div className="border-t border-[#F3F4F6]" /> }

export default function StudentClasses() {
  const { lang, setLang } = useLang()
  const t = TEXT[lang]
  const { user } = useAuth()

  const { data: classesRaw, loading: classesLoading } = useFetch(getMyClasses)
  const { data: matsRaw,    loading: matsLoading     } = useFetch(() => getMyMaterials(50))

  const classes   = Array.isArray(classesRaw) ? classesRaw : []
  const materials = Array.isArray(matsRaw)    ? matsRaw    : []

  // Filter state
  const [activeClass, setActiveClass] = useState(null) // null = semua
  const filteredMats = activeClass
    ? materials.filter((m) => m.class_id === activeClass || m.subject === activeClass)
    : materials

  return (
    <StudentLayout lang={lang} setLang={setLang}>
      <div className="max-w-[1200px] mx-auto px-6 py-7 pb-16">

        {/* Page header */}
        <div className="mb-6">
          <p className="text-[13px] text-[#9CA3AF] m-0 mb-0.5">
            {user?.tenant?.name ?? 'BIMS'}
          </p>
          <h1 className="m-0 text-[24px] font-extrabold text-[#111827]">{t.title}</h1>
          <p className="m-0 text-[14px] text-[#6B7280] mt-1">{t.subtitle}</p>
        </div>

        {/* Classes grid */}
        {classesLoading ? (
          <Spinner />
        ) : classes.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#E5E7EB] p-12 text-center">
            <svg width="40" height="40" viewBox="0 0 24 24" className="mx-auto mb-3 text-[#D1D5DB]" aria-hidden="true">
              <path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <p className="text-[14px] text-[#9CA3AF] m-0">{t.noClass}</p>
          </div>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-4 mb-8">
            {classes.map((c, idx) => {
              const { bg, light } = CLASS_COLORS[idx % CLASS_COLORS.length]
              const name = c.name ?? c.subject ?? '—'
              const isActive = activeClass === (c.id ?? c.subject)
              return (
                <button
                  key={c.id ?? idx}
                  type="button"
                  onClick={() => setActiveClass(isActive ? null : (c.id ?? c.subject))}
                  className={`text-left bg-white rounded-2xl border p-5 flex flex-col gap-3 transition-all cursor-pointer ${
                    isActive
                      ? 'border-[#1565C0] shadow-[0_0_0_2px_#1565C020,0_4px_16px_rgba(21,101,192,.12)]'
                      : 'border-[#E5E7EB] hover:shadow-md hover:border-[#C7D2FE]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="w-11 h-11 rounded-xl flex items-center justify-center flex-none" style={{ background: light }}>
                      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                        <path d={getSubjectIcon(name)} fill="none" stroke={bg} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </span>
                    {isActive && (
                      <span className="text-[11px] font-bold bg-[#EEF4FF] text-[#1565C0] px-2 py-0.5 rounded-full">
                        Filter
                      </span>
                    )}
                  </div>
                  <div>
                    <p className="m-0 font-extrabold text-[15px] text-[#111827]">{name}</p>
                    <p className="m-0 text-[12px] text-[#6B7280] mt-0.5">
                      {c.tutor_name ? `${t.tutor}: ${c.tutor_name}` : '—'}
                    </p>
                  </div>
                  <span className="text-[12px] font-bold" style={{ color: bg }}>
                    {c.material_count ?? 0} {t.materials}
                  </span>
                </button>
              )
            })}
          </div>
        )}

        {/* Materials section */}
        <section className="bg-white rounded-2xl border border-[#E5E7EB] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#F3F4F6] flex items-center justify-between">
            <div>
              <h2 className="m-0 text-[16px] font-extrabold text-[#111827]">{t.matTitle}</h2>
              {activeClass && (
                <p className="m-0 text-[12px] text-[#9CA3AF] mt-0.5">
                  {filteredMats.length} {t.materials}
                </p>
              )}
            </div>
            {activeClass && (
              <button
                type="button"
                onClick={() => setActiveClass(null)}
                className="text-[12px] font-semibold text-[#9CA3AF] hover:text-[#1565C0] border-0 bg-transparent cursor-pointer"
              >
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
                  <a
                    href={href}
                    target={href !== '#' ? '_blank' : undefined}
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 px-5 py-3.5 no-underline text-[#1F2937] hover:bg-[#F9FAFB] transition-colors"
                  >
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
