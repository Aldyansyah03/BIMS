import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'

const NAV_ITEMS = {
  en: [
    { label: 'Overview',       href: '/super-admin',          matchPath: '/super-admin',          matchHash: '',         icon: 'M3 3h7v7H3z M14 3h7v7h-7z M14 14h7v7h-7z M3 14h7v7H3z' },
    { label: 'Invoices',       href: '/super-admin/invoices', matchPath: '/super-admin/invoices', matchHash: null,       icon: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z M14 2v6h6 M8 13h8 M8 17h5' },
    { label: 'Plans',          href: '/super-admin/packages', matchPath: '/super-admin/packages', matchHash: null,       icon: 'M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z' },
    { label: 'Service health', href: '/super-admin#tenants',  matchPath: '/super-admin',          matchHash: '#tenants', icon: 'M22 12h-4l-3 9L9 3l-3 9H2' },
  ],
  id: [
    { label: 'Ringkasan',       href: '/super-admin',          matchPath: '/super-admin',          matchHash: '',         icon: 'M3 3h7v7H3z M14 3h7v7h-7z M14 14h7v7h-7z M3 14h7v7H3z' },
    { label: 'Tagihan',         href: '/super-admin/invoices', matchPath: '/super-admin/invoices', matchHash: null,       icon: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z M14 2v6h6 M8 13h8 M8 17h5' },
    { label: 'Paket',           href: '/super-admin/packages', matchPath: '/super-admin/packages', matchHash: null,       icon: 'M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z' },
    { label: 'Kondisi layanan', href: '/super-admin#tenants',  matchPath: '/super-admin',          matchHash: '#tenants', icon: 'M22 12h-4l-3 9L9 3l-3 9H2' },
  ],
}

export default function SuperAdminLayout({ children, lang, setLang }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const userName = user?.name || 'Super Admin'
  const initials = userName.split(' ').slice(0, 2).map((w) => w[0]?.toUpperCase() || '').join('') || 'SA'

  const btnOn = 'h-8 min-w-[40px] px-3 rounded-full bg-[#0D47A1] text-white text-sm font-bold border-0 cursor-pointer transition-all'
  const btnOff = 'h-8 min-w-[40px] px-3 rounded-full bg-transparent text-[#1F2937] text-sm font-bold border-0 cursor-pointer transition-all'

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const navItems = NAV_ITEMS[lang] || NAV_ITEMS.id

  const isNavActive = (item) => {
    if (location.pathname !== item.matchPath) return false
    if (item.matchHash === null) return true
    if (item.matchHash === '') return location.hash !== '#tenants'
    return location.hash === item.matchHash
  }

  return (
    <div className="h-screen bg-[#F3F6FA] font-['Plus_Jakarta_Sans',system-ui,sans-serif] text-[#1F2937] flex flex-col overflow-hidden">
      {/* ── Header — floating pill style matching AdminLayout & TutorLayout ── */}
      <header className="flex-none z-40 px-4 pt-3 pb-2">
        <div className="bg-white border border-[#E6E6EA] rounded-2xl shadow-[0_4px_24px_rgba(13,71,161,0.06)] px-5 py-2.5 flex items-center gap-4">
          {/* Logo */}
          <Link to="/super-admin" className="flex items-center no-underline flex-none group">
            <img src="/logo.png" alt="BIMS" className="h-9 w-auto object-contain transition-transform group-hover:scale-105" />
          </Link>

          <span className="w-px h-6 bg-[#E6E6EA] flex-none" aria-hidden="true" />

          {/* Role / Platform */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex flex-col min-w-0">
              <span className="font-bold text-[14px] text-[#1F2937] truncate leading-tight">BIMS Platform</span>
              <span className="text-[11px] text-[#5F6368] leading-tight font-medium">
                {lang === 'id' ? 'Panel Pengelola' : 'Platform Console'}
              </span>
            </div>
            <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-[#EEF4FF] text-[#0D47A1]">
              Super Admin
            </span>
          </div>

          <div className="flex-1" />

          {/* Language toggle */}
          <div className="flex gap-0.5 p-[3px] border border-[#E6E6EA] rounded-full items-center bg-[#F3F6FA]">
            <button type="button" onClick={() => setLang('en')} aria-pressed={lang === 'en'} className={lang === 'en' ? btnOn : btnOff}>EN</button>
            <button type="button" onClick={() => setLang('id')} aria-pressed={lang === 'id'} className={lang === 'id' ? btnOn : btnOff}>ID</button>
          </div>

          {/* Avatar + name */}
          <div className="flex items-center gap-2.5 pl-1">
            <div className="w-8 h-8 rounded-full bg-[#EEF4FF] text-[#0D47A1] flex items-center justify-center font-bold text-[12px] flex-none select-none">
              {initials}
            </div>
            <span className="hidden sm:block text-[13px] font-semibold text-[#1F2937]">{userName}</span>
          </div>

          <span className="w-px h-6 bg-[#E6E6EA] flex-none" aria-hidden="true" />

          {/* Logout */}
          <button
            type="button"
            onClick={handleLogout}
            aria-label={lang === 'id' ? 'Keluar' : 'Log out'}
            title={lang === 'id' ? 'Keluar' : 'Log out'}
            className="inline-flex items-center gap-1.5 h-9 px-3 text-[#5F6368] font-semibold text-sm rounded-xl hover:bg-[#FDE7E5] hover:text-[#8A1C12] transition cursor-pointer border-0 bg-transparent"
          >
            <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true" className="flex-none">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4 M16 17l5-5-5-5 M21 12H9" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="hidden sm:block">{lang === 'id' ? 'Keluar' : 'Log out'}</span>
          </button>
        </div>

        {/* Mobile navigation strip */}
        <nav aria-label="Super Admin mobile" className="md:hidden mt-2 bg-white border border-[#E6E6EA] rounded-xl p-1.5 flex items-center gap-1 overflow-x-auto">
          {navItems.map((item) => {
            const active = isNavActive(item)
            return (
              <Link
                key={item.label}
                to={item.href}
                className={`flex items-center gap-1.5 h-9 px-3 rounded-lg no-underline text-[13px] whitespace-nowrap transition-all ${
                  active
                    ? 'bg-[#EEF4FF] text-[#0D47A1] font-bold'
                    : 'text-[#4A4A55] font-medium hover:bg-[#F3F6FA]'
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
      </header>

      {/* ── Body: floating sidebar + main ────────────────────────────────────── */}
      <div className="flex flex-1 overflow-hidden px-4 pb-4 gap-3">
        <nav
          aria-label="Super Admin"
          className="hidden md:flex w-[210px] flex-none bg-white border border-[#E6E6EA] rounded-2xl shadow-[0_4px_24px_rgba(13,71,161,0.04)] p-3 flex-col gap-1 overflow-y-auto"
        >
          {navItems.map((item) => {
            const active = isNavActive(item)
            return (
              <Link
                key={item.label}
                to={item.href}
                className={`flex items-center gap-2.5 min-h-[40px] px-3 rounded-[10px] no-underline text-[14px] transition-all ${
                  active
                    ? 'bg-[#EEF4FF] text-[#0D47A1] font-bold'
                    : 'text-[#4A4A55] font-medium hover:bg-[#F3F6FA] hover:text-[#1F2937]'
                }`}
              >
                <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true" className="flex-none">
                  <path d={item.icon} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                {item.label}
              </Link>
            )
          })}
        </nav>

        <main className="flex-1 min-w-0 overflow-y-auto p-6">
          {children}
        </main>
      </div>
    </div>
  )
}
