import './student.css'
import { useState, useRef, useEffect } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import { getImageUrl } from '../../services/api'

const NAV_ITEMS = {
  en: [
    { label: 'Home',       href: '/student',         matchExact: true,  icon: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z' },
    { label: 'Classes',    href: '/student/classes', matchExact: false, icon: 'M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z' },
    { label: 'Live Class', href: '/student/live',    matchExact: false, icon: 'M15 10l4.553-2.276A1 1 0 0 1 21 8.618v6.764a1 1 0 0 1-1.447.894L15 14v-4z M3 6h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z' },
    { label: 'Exams',      href: '/student/exams',   matchExact: false, icon: 'M12 20h9 M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z' },
    { label: 'Scores',     href: '/student/scores',  matchExact: false, icon: 'M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12z M8.5 13.9 7 22l5-3 5 3-1.5-8.1' },
  ],
  id: [
    { label: 'Beranda',      href: '/student',         matchExact: true,  icon: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z' },
    { label: 'Kelas',        href: '/student/classes', matchExact: false, icon: 'M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z' },
    { label: 'Kelas Online', href: '/student/live',    matchExact: false, icon: 'M15 10l4.553-2.276A1 1 0 0 1 21 8.618v6.764a1 1 0 0 1-1.447.894L15 14v-4z M3 6h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z' },
    { label: 'Ujian',        href: '/student/exams',   matchExact: false, icon: 'M12 20h9 M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z' },
    { label: 'Nilai',        href: '/student/scores',  matchExact: false, icon: 'M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12z M8.5 13.9 7 22l5-3 5 3-1.5-8.1' },
  ],
}

const DROP_MENU = {
  en: [
    { label: 'My profile', href: '/student/profile', icon: 'M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2 M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z' },
  ],
  id: [
    { label: 'Profil saya', href: '/student/profile', icon: 'M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2 M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z' },
  ],
}

export default function StudentLayout({ children, lang, setLang }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [dropOpen, setDropOpen] = useState(false)
  const dropRef = useRef(null)

  // Tutup dropdown saat klik luar
  useEffect(() => {
    function onClickOutside(e) {
      if (dropRef.current && !dropRef.current.contains(e.target)) setDropOpen(false)
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [])

  // Tutup saat navigasi
  useEffect(() => { setDropOpen(false) }, [location.pathname])

  const handleLogout = async () => {
    setDropOpen(false)
    await logout()
    navigate('/login')
  }

  const initials  = user?.name ? user.name.split(' ').slice(0, 2).map((w) => w[0].toUpperCase()).join('') : '?'
  const tenantLogo = getImageUrl(user?.tenant?.logo ?? user?.tenant?.logo_url)
  const tenantName = user?.tenant?.name ?? 'BIMS'
  const navItems   = NAV_ITEMS[lang]
  const menuItems  = DROP_MENU[lang]

  return (
    <div className="student-space min-h-dvh bg-[#F3F6FA] font-['Plus_Jakarta_Sans',system-ui,sans-serif] text-[#1F2937] flex flex-col">

      {/* ── Navbar ── */}
      <header className="sticky top-0 z-40 bg-white border-b border-[#E5E7EB]">
        <div className="student-width h-[64px] flex items-center gap-3">

          {/* Logo bimbel */}
          <Link to="/student" className="flex items-center gap-2.5 no-underline flex-none mr-1 sm:mr-3">
            {tenantLogo ? (
              <img src={tenantLogo} alt={tenantName}
                className="h-9 w-auto max-w-[110px] sm:max-w-[130px] object-contain rounded-lg"
                onError={(e) => { if (e.currentTarget.getAttribute('src') !== '/favicon.svg') e.currentTarget.src = '/favicon.svg' }} />
            ) : (
              <img src="/favicon.svg" alt="BIMS" className="size-9" />
            )}
            <span className="font-extrabold text-[15px] text-[#111827] hidden sm:block truncate max-w-[120px]">
              {tenantName}
            </span>
          </Link>

          {/* Desktop Nav links */}
          <nav aria-label="Student" className="hidden lg:flex items-center gap-0.5 flex-1">
            {navItems.map((item) => {
              const active = item.matchExact
                ? location.pathname === item.href
                : location.pathname.startsWith(item.href)
              return (
                <Link key={item.label} to={item.href} aria-current={active ? 'page' : undefined}
                  className={`flex items-center gap-1.5 h-9 px-3 rounded-lg no-underline text-[14px] font-semibold transition-colors ${
                    active ? 'bg-[#EEF4FF] text-[#1565C0]' : 'text-[#6B7280] hover:text-[#1F2937] hover:bg-[#F3F6FA]'
                  }`}
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true" className="flex-none">
                    <path d={item.icon} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  {item.label}
                </Link>
              )
            })}
          </nav>

          <div className="flex-1 lg:hidden" />

          {/* Right: lang toggle + avatar dropdown */}
          <div className="flex items-center gap-2 flex-none">

            {/* Language toggle */}
            <div className="flex gap-0.5 p-[3px] rounded-full bg-[#F3F6FA] border border-[#E5E7EB]">
              {['en', 'id'].map((l) => (
                <button key={l} type="button" onClick={() => setLang(l)} aria-pressed={lang === l}
                  className={`h-7 px-3 rounded-full text-[13px] font-bold border-0 cursor-pointer transition-all ${
                    lang === l ? 'bg-[#1565C0] text-white' : 'bg-transparent text-[#6B7280]'
                  }`}
                >{l.toUpperCase()}</button>
              ))}
            </div>

            {/* Avatar + dropdown */}
            <div className="relative" ref={dropRef}>
              <button
                type="button"
                onClick={() => setDropOpen((v) => !v)}
                aria-haspopup="true"
                aria-expanded={dropOpen}
                className={`flex items-center gap-1 h-9 pl-0.5 pr-2 rounded-full border transition-all cursor-pointer ${
                  dropOpen ? 'bg-[#EEF4FF] border-[#1565C0]' : 'bg-[#F3F6FA] border-[#E5E7EB] hover:border-[#1565C0]'
                }`}
              >
                <span className="w-8 h-8 rounded-full bg-[#1565C0] text-white font-extrabold text-[13px] flex items-center justify-center flex-none">
                  {initials}
                </span>
                <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"
                  className={`text-[#6B7280] transition-transform duration-200 ${dropOpen ? 'rotate-180' : ''}`}>
                  <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>

              {/* Dropdown */}
              {dropOpen && (
                <div className="absolute right-0 top-[calc(100%+6px)] w-[220px] bg-white rounded-2xl border border-[#E5E7EB] shadow-[0_8px_32px_rgba(0,0,0,0.11)] overflow-hidden z-50">

                  {/* User header */}
                  <div className="px-4 py-3.5 border-b border-[#F3F4F6]">
                    <p className="m-0 font-extrabold text-[14px] text-[#111827] truncate">{user?.name ?? '—'}</p>
                    <p className="m-0 text-[12px] text-[#9CA3AF] truncate mt-0.5">{user?.email ?? '—'}</p>
                    <p className="m-0 text-[11px] font-bold text-[#1565C0] mt-1 truncate">{tenantName}</p>
                  </div>

                  {/* Menu items */}
                  <div className="py-1">
                    {menuItems.map((item) => {
                      const active = location.pathname === item.href
                      return (
                        <Link key={item.href} to={item.href} aria-current={active ? 'page' : undefined}
                          className={`flex items-center gap-3 px-4 py-2.5 no-underline text-[13.5px] font-medium transition-colors ${
                            active ? 'bg-[#EEF4FF] text-[#1565C0]' : 'text-[#374151] hover:bg-[#F9FAFB]'
                          }`}
                        >
                          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"
                            className={`flex-none ${active ? 'text-[#1565C0]' : 'text-[#9CA3AF]'}`}>
                            <path d={item.icon} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                          {item.label}
                        </Link>
                      )
                    })}
                  </div>

                  {/* Divider + Logout */}
                  <div className="border-t border-[#F3F4F6] py-1">
                    <button type="button" onClick={handleLogout}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-[13.5px] font-medium text-[#DC2626] hover:bg-red-50 transition-colors bg-transparent border-0 cursor-pointer text-left"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" className="flex-none">
                        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4 M16 17l5-5-5-5 M21 12H9"
                          fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      {lang === 'id' ? 'Keluar' : 'Log out'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Mobile Nav strip */}
        <nav aria-label="Student Mobile" className="lg:hidden border-t border-[#F3F4F6] px-3 py-1.5 flex items-center gap-1 overflow-x-auto bg-white">
          {navItems.map((item) => {
            const active = item.matchExact
              ? location.pathname === item.href
              : location.pathname.startsWith(item.href)
            return (
              <Link key={item.label} to={item.href} aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-1.5 h-8 px-3 rounded-lg no-underline text-[13px] font-semibold whitespace-nowrap transition-colors ${
                  active ? 'bg-[#EEF4FF] text-[#1565C0]' : 'text-[#6B7280] hover:text-[#1F2937] hover:bg-[#F3F6FA]'
                }`}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" className="flex-none">
                  <path d={item.icon} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                {item.label}
              </Link>
            )
          })}
        </nav>
      </header>

      {/* ── Content ── */}
      <main className="flex-1 min-w-0">{children}</main>
    </div>
  )
}
