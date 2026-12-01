import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import { getImageUrl } from '../../services/api'

const NAV_ITEMS = {
  en: [
    { label: 'Home',    href: '/student',         matchExact: true,  icon: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z' },
    { label: 'Classes', href: '/student/classes', matchExact: false, icon: 'M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z' },
    { label: 'Exams',   href: '/student/exams',   matchExact: false, icon: 'M12 20h9 M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z' },
    { label: 'Scores',  href: '/student/scores',  matchExact: false, icon: 'M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12z M8.5 13.9 7 22l5-3 5 3-1.5-8.1' },
  ],
  id: [
    { label: 'Beranda', href: '/student',         matchExact: true,  icon: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z' },
    { label: 'Kelas',   href: '/student/classes', matchExact: false, icon: 'M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z' },
    { label: 'Ujian',   href: '/student/exams',   matchExact: false, icon: 'M12 20h9 M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z' },
    { label: 'Nilai',   href: '/student/scores',  matchExact: false, icon: 'M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12z M8.5 13.9 7 22l5-3 5 3-1.5-8.1' },
  ],
}

export default function StudentLayout({ children, lang, setLang }) {
  const { user } = useAuth()
  const location = useLocation()

  const initials = user?.name
    ? user.name.split(' ').slice(0, 2).map((w) => w[0].toUpperCase()).join('')
    : '?'

  // Logo & nama bimbel milik tenant siswa
  const tenantLogo = getImageUrl(user?.tenant?.logo ?? user?.tenant?.logo_url)
  const tenantName = user?.tenant?.name ?? 'BIMS'

  const navItems = NAV_ITEMS[lang]
  const isProfileActive = location.pathname.startsWith('/student/profile')

  return (
    <div className="min-h-screen bg-[#F3F6FA] font-['Plus_Jakarta_Sans',system-ui,sans-serif] text-[#1F2937] flex flex-col">
      {/* ── Navbar ── */}
      <header className="sticky top-0 z-40 bg-white border-b border-[#E5E7EB]">
        <div className="max-w-[1200px] mx-auto px-6 h-[60px] flex items-center gap-3">

          {/* Logo bimbel — klik ke beranda siswa */}
          <Link to="/student" className="flex items-center gap-2.5 no-underline flex-none mr-3">
            {tenantLogo ? (
              <img
                src={tenantLogo}
                alt={tenantName}
                className="h-9 w-auto max-w-[130px] object-contain rounded-lg"
                onError={(e) => { e.currentTarget.style.display = 'none' }}
              />
            ) : (
              /* Fallback: inisial nama bimbel dalam kotak biru */
              <span className="h-9 w-9 rounded-lg bg-[#1565C0] text-white font-extrabold text-[15px] flex items-center justify-center flex-none">
                {tenantName.slice(0, 2).toUpperCase()}
              </span>
            )}
            <span className="font-extrabold text-[15px] text-[#111827] leading-tight hidden sm:block truncate max-w-[120px]">
              {tenantName}
            </span>
          </Link>

          {/* Nav */}
          <nav aria-label="Student" className="flex items-center gap-0.5 flex-1">
            {navItems.map((item) => {
              const active = item.matchExact
                ? location.pathname === item.href
                : location.pathname.startsWith(item.href)
              return (
                <Link
                  key={item.label}
                  to={item.href}
                  className={`flex items-center gap-1.5 h-9 px-3 rounded-lg no-underline text-[14px] font-semibold transition-colors ${
                    active
                      ? 'bg-[#EEF4FF] text-[#1565C0]'
                      : 'text-[#6B7280] hover:text-[#1F2937] hover:bg-[#F3F6FA]'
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

          {/* Right: lang toggle + avatar (link ke profil) */}
          <div className="flex items-center gap-2 flex-none">
            <div className="flex gap-0.5 p-[3px] rounded-full bg-[#F3F6FA] border border-[#E5E7EB]">
              <button
                type="button"
                onClick={() => setLang('en')}
                aria-pressed={lang === 'en'}
                className={`h-7 px-3 rounded-full text-[13px] font-bold border-0 cursor-pointer transition-all ${
                  lang === 'en' ? 'bg-[#1565C0] text-white' : 'bg-transparent text-[#6B7280]'
                }`}
              >EN</button>
              <button
                type="button"
                onClick={() => setLang('id')}
                aria-pressed={lang === 'id'}
                className={`h-7 px-3 rounded-full text-[13px] font-bold border-0 cursor-pointer transition-all ${
                  lang === 'id' ? 'bg-[#1565C0] text-white' : 'bg-transparent text-[#6B7280]'
                }`}
              >ID</button>
            </div>

            {/* Avatar — link ke halaman profil siswa */}
            <Link
              to="/student/profile"
              aria-label={lang === 'id' ? `Profil ${user?.name ?? 'Siswa'}` : `Profile: ${user?.name ?? 'Student'}`}
              title={user?.name ?? (lang === 'id' ? 'Profil saya' : 'My profile')}
              className={`w-9 h-9 rounded-full flex items-center justify-center font-extrabold text-[13px] no-underline transition-all flex-none ${
                isProfileActive
                  ? 'bg-[#1255A8] text-white ring-2 ring-[#1565C0] ring-offset-1'
                  : 'bg-[#1565C0] text-white hover:bg-[#1255A8]'
              }`}
            >
              {initials}
            </Link>
          </div>
        </div>
      </header>

      {/* ── Content ── */}
      <main className="flex-1 min-w-0">
        {children}
      </main>
    </div>
  )
}
