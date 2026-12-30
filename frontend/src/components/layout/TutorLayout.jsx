import './admin.css'
import './tutor.css'
import { getImageUrl } from '../../services/api'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'

const ROLE_HOME = {
  super_admin:  '/super-admin',
  admin_bimbel: '/admin/dashboard',
  tutor:        '/tutor',
  student:      '/student',
}

export default function TutorLayout({ children, lang, setLang }) {
  const { logout, user } = useAuth()
  const navigate  = useNavigate()

  const tutorName  = user?.name ?? 'Tutor'
  const bimbelName = user?.tenant?.name ?? user?.tenant_name ?? 'BIMS'
  const initials   = tutorName.split(' ').slice(0, 2).map((w) => w[0]?.toUpperCase() || '').join('') || 'T'

  const btnOn  = 'h-8 min-w-[40px] px-3 rounded-full bg-[#0D47A1] text-white text-sm font-bold border-0 cursor-pointer transition-all'
  const btnOff = 'h-8 min-w-[40px] px-3 rounded-full bg-transparent text-[#1F2937] text-sm font-bold border-0 cursor-pointer transition-all'

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const brand = (
    <Link to={ROLE_HOME[user?.role] ?? '/tutor'} className="flex items-center gap-3 min-w-0 no-underline">
      <img src={getImageUrl(user?.tenant?.logo || user?.tenant?.logo_url) || '/favicon.svg'}
        onError={e => { if (!e.currentTarget.src.endsWith('/favicon.svg')) e.currentTarget.src = '/favicon.svg' }}
        alt={bimbelName} className="size-10 object-contain shrink-0" />
      <div className="flex flex-col min-w-0">
        <span className="truncate font-bold text-sm text-[#1F2937]">{bimbelName}</span>
        <span className="text-xs text-slate-500">Tutor</span>
      </div>
    </Link>
  )
  return (
    <div className="admin-space tutor-space h-dvh bg-[#F3F6FA] font-['Plus_Jakarta_Sans',system-ui,sans-serif] text-[#1F2937] flex flex-col overflow-hidden">

        <header className="tutor-bar">
        <section className="tutor-bar-inner">
          {brand}

          <div className="tutor-tools">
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
            <span className="hidden lg:block truncate max-w-44 text-[13px] font-semibold text-[#1F2937]">{tutorName}</span>
          </div>

          <span className="hidden sm:block w-px h-6 bg-[#E6E6EA] flex-none" aria-hidden="true" />

          {/* Logout */}
          <button
            type="button"
            onClick={handleLogout}
            aria-label={lang === 'id' ? 'Keluar' : 'Log out'}
            title={lang === 'id' ? 'Keluar' : 'Log out'}
            className="inline-flex items-center gap-1.5 h-9 px-2.5 sm:px-3 text-[#5F6368] font-semibold text-sm rounded-xl hover:bg-[#FDE7E5] hover:text-[#8A1C12] transition cursor-pointer border-0 bg-transparent"
          >
            <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true" className="flex-none">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4 M16 17l5-5-5-5 M21 12H9" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="hidden sm:block">{lang === 'id' ? 'Keluar' : 'Log out'}</span>
          </button>
        </div>
        </section>
      </header>
      <div className="flex flex-1 overflow-hidden px-3 sm:px-4 md:px-0">

        {/* Main content */}
        <main className="flex-1 min-w-0 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  )
}
