import { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'

const RANGE_OPTIONS = {
  id: [
    ['all', 'Semua waktu'],
    ['7', '7 hari ke depan'],
    ['30', '30 hari ke depan'],
    ['90', '3 bulan ke depan'],
  ],
  en: [
    ['all', 'All'],
    ['7', 'Next 7 days'],
    ['30', 'Next 30 days'],
    ['90', 'Next 3 months'],
  ],
}

const SORT_OPTIONS = {
  id: [
    ['dates', 'Urutkan tanggal'],
    ['courses', 'Urutkan mata pelajaran'],
  ],
  en: [
    ['dates', 'Sort by dates'],
    ['courses', 'Sort by courses'],
  ],
}

function fmtDateHeading(iso, lang) {
  if (!iso) return lang === 'id' ? 'Tanpa tanggal' : 'No date'
  try {
    return new Date(iso).toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-US', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
    })
  } catch {
    return iso
  }
}

function fmtTimeOnly(iso) {
  if (!iso) return '23:59'
  try {
    return new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
  } catch {
    return '23:59'
  }
}

export default function StudentTimeline({ exams = [], loading = false, lang = 'id', onStartExam }) {
  const [range, setRange] = useState('all')
  const [sortBy, setSortBy] = useState('dates')
  const [query, setQuery] = useState('')
  const isEn = lang === 'en'

  const filtered = useMemo(() => {
    const now = Date.now()
    const maxMs = range === 'all' ? null : now + Number(range) * 86400_000

    return exams
      .filter((e) => {
        const st = e.status ?? 'soon'
        if (st === 'closed' || st === 'done') return false
        const targetIso = e.closes_at || e.opens_at
        if (maxMs && targetIso) {
          const ts = new Date(targetIso).getTime()
          if (ts > maxMs || ts < now - 86400_000) return false
        }
        if (query.trim()) {
          const q = query.toLowerCase()
          const hay = `${e.title ?? ''} ${e.subject ?? ''} ${e.exam_type ?? ''}`.toLowerCase()
          if (!hay.includes(q)) return false
        }
        return true
      })
      .sort((a, b) => {
        if (sortBy === 'courses') {
          return String(a.subject ?? '').localeCompare(String(b.subject ?? ''))
        }
        const ta = new Date(a.closes_at || a.opens_at || 0).getTime()
        const tb = new Date(b.closes_at || b.opens_at || 0).getTime()
        return ta - tb
      })
  }, [exams, range, sortBy, query])

  // Group by date heading (or subject when sortBy === 'courses')
  const groups = useMemo(() => {
    const map = new Map()
    for (const e of filtered) {
      const targetIso = e.closes_at || e.opens_at
      const key = sortBy === 'courses'
        ? (e.subject || (isEn ? 'General' : 'Umum'))
        : (targetIso ? targetIso.slice(0, 10) : 'none')
      const label = sortBy === 'courses' ? key : fmtDateHeading(targetIso, lang)
      if (!map.has(key)) map.set(key, { key, label, items: [] })
      map.get(key).items.push(e)
    }
    return Array.from(map.values())
  }, [filtered, sortBy, lang, isEn])

  return (
    <section className="student-agenda flex flex-col gap-3">
      <h2 className="m-0 text-[18px] font-extrabold text-[#111827]">{isEn ? 'Timeline' : 'Agenda'}</h2>

      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="Timeline range"
          value={range}
          onChange={(e) => setRange(e.target.value)}
          className="h-9 px-3 rounded-lg border border-[#D1D5DB] bg-white text-xs font-semibold text-[#374151] cursor-pointer focus:outline-none focus:border-[#1565C0]"
        >
          {RANGE_OPTIONS[lang].map(([val, lbl]) => (
            <option key={val} value={val}>{lbl}</option>
          ))}
        </select>

        <select
          aria-label="Timeline sort"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="h-9 px-3 rounded-lg border border-[#D1D5DB] bg-white text-xs font-semibold text-[#374151] cursor-pointer focus:outline-none focus:border-[#1565C0]"
        >
          {SORT_OPTIONS[lang].map(([val, lbl]) => (
            <option key={val} value={val}>{lbl}</option>
          ))}
        </select>

        <div className="relative flex-1 min-w-[min(200px,100%)]">
          <svg
            width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF] pointer-events-none"
          >
            <circle cx="11" cy="11" r="8" fill="none" stroke="currentColor" strokeWidth="2" />
            <path d="m21 21-4.3-4.3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={isEn ? 'Search by activity type or name' : 'Cari jenis aktivitas atau nama'}
            className="w-full h-9 pl-8 pr-3 rounded-lg border border-[#D1D5DB] bg-white text-xs text-[#111827] focus:outline-none focus:border-[#1565C0]"
          />
        </div>
      </div>

      {/* Timeline card */}
      <div className="bg-white rounded-2xl border border-[#E5E7EB] p-5 shadow-sm">
        {loading ? (
          <div className="flex items-center gap-2 py-4 text-xs text-[#9CA3AF]">
            <div className="w-4 h-4 border-2 border-[#1565C0] border-t-transparent rounded-full animate-spin" />
            <span>{isEn ? 'Loading…' : 'Memuat…'}</span>
          </div>
        ) : groups.length === 0 ? (
          <p className="m-0 py-3 text-sm text-[#9CA3AF]">
            {isEn ? 'No upcoming activities in this timeframe.' : 'Tidak ada aktivitas pada periode ini.'}
          </p>
        ) : (
          <div className="flex flex-col gap-5">
            {groups.map((grp) => (
              <div key={grp.key} className="flex flex-col gap-2">
                <h3 className="m-0 text-[15px] font-extrabold text-[#111827] pb-1.5 border-b border-[#F3F4F6]">
                  {grp.label}
                </h3>
                <div className="flex flex-col divide-y divide-[#F3F4F6]">
                  {grp.items.map((e) => {
                    const isQuiz = (e.exam_type ?? 'exam').toLowerCase() === 'quiz'
                    const isOpen = e.status === 'open'
                    const targetIso = e.closes_at || e.opens_at
                    const subLabel = isQuiz
                      ? (isEn ? 'Quiz closes' : 'Quiz ditutup')
                      : (isEn ? 'Exam closes' : 'Ujian ditutup')

                    return (
                      <div key={e.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <span className={`w-9 h-9 rounded-lg flex items-center justify-center flex-none border ${
                            isQuiz
                              ? 'bg-[#FDF2F8] border-[#FBCFE8] text-[#DB2777]'
                              : 'bg-[#EEF4FF] border-[#BFDBFE] text-[#1565C0]'
                          }`}>
                            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <rect x="3" y="4" width="18" height="16" rx="2" />
                              <path d="M8 10h8 M8 14h5" />
                            </svg>
                          </span>
                          <div className="min-w-0 flex-1">
                            <Link
                              to={`/student/exam-detail?id=${e.id}`}
                              className="font-bold text-[14px] text-[#111827] no-underline hover:text-[#1565C0] block truncate"
                            >
                              {e.title}
                            </Link>
                            <p className="m-0 text-[12px] text-[#6B7280] mt-0.5 truncate">
                              {[e.subject, subLabel].filter(Boolean).join(' · ')}
                            </p>
                            <span className="text-[12px] font-mono text-[#6B7280] block mt-0.5">
                              {fmtTimeOnly(targetIso)}
                            </span>
                          </div>
                        </div>

                        {isOpen && onStartExam ? (
                          <button
                            type="button"
                            onClick={() => onStartExam(e)}
                            className="h-9 px-3.5 rounded-lg border border-[#B42318] bg-white text-[#B42318] font-bold text-xs cursor-pointer hover:bg-[#FEF2F2] transition flex-none"
                          >
                            {isQuiz
                              ? (isEn ? 'Attempt quiz now' : 'Kerjakan quiz sekarang')
                              : (isEn ? 'Attempt exam now' : 'Kerjakan ujian sekarang')}
                          </button>
                        ) : (
                          <Link
                            to={`/student/exam-detail?id=${e.id}`}
                            className="inline-flex items-center h-9 px-3.5 rounded-lg border border-[#D1D5DB] bg-white text-[#374151] font-bold text-xs no-underline hover:bg-[#F9FAFB] transition flex-none"
                          >
                            {isEn ? 'View details' : 'Lihat detail'}
                          </Link>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
