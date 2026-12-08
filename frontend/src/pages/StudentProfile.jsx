import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import StudentLayout from '../components/layout/StudentLayout'
import { useAuth } from '../hooks/useAuth'
import { useLang } from '../hooks/useLang'
import { getImageUrl } from '../services/api'
import api from '../services/api'
import { translateNotif } from '../utils/i18n'

const TEXT = {
  en: {
    title: 'My Profile',
    subtitle: 'Manage your personal information and account settings',
    // Sections
    personalInfo: 'Personal information',
    accountInfo: 'Account',
    bimbelInfo: 'My bimbel',
    changePwd: 'Change password',
    // Fields
    name: 'Full name', email: 'Email', phone: 'Phone number',
    role: 'Role', student: 'Student',
    class: 'Class', noClass: 'Not enrolled',
    tenantName: 'Bimbel name', tenantAddress: 'Address', tenantCity: 'City',
    tenantPhone: 'Phone',
    // Password
    currentPwd: 'Current password', newPwd: 'New password', confirmPwd: 'Confirm new password',
    savePwd: 'Update password', savingPwd: 'Updating…',
    // Actions
    saveProfile: 'Save changes', saving: 'Saving…',
    logout: 'Log out',
    // Status
    active: 'Active', inactive: 'Inactive',
    // Validation
    pwdMin: 'Password must be at least 8 characters.',
    pwdMatch: 'Passwords do not match.',
    pwdRequired: 'Please fill in all password fields.',
    // Success/error
    profileSaved: 'Profile updated successfully!',
    pwdSaved: 'Password updated successfully!',
  },
  id: {
    title: 'Profil Saya',
    subtitle: 'Kelola informasi pribadi dan pengaturan akun',
    personalInfo: 'Informasi pribadi',
    accountInfo: 'Akun',
    bimbelInfo: 'Bimbel saya',
    changePwd: 'Ganti kata sandi',
    name: 'Nama lengkap', email: 'Email', phone: 'Nomor telepon',
    role: 'Peran', student: 'Siswa',
    class: 'Kelas', noClass: 'Belum terdaftar',
    tenantName: 'Nama bimbel', tenantAddress: 'Alamat', tenantCity: 'Kota',
    tenantPhone: 'Telepon',
    currentPwd: 'Kata sandi saat ini', newPwd: 'Kata sandi baru', confirmPwd: 'Konfirmasi kata sandi baru',
    savePwd: 'Perbarui kata sandi', savingPwd: 'Memperbarui…',
    saveProfile: 'Simpan perubahan', saving: 'Menyimpan…',
    logout: 'Keluar',
    active: 'Aktif', inactive: 'Nonaktif',
    pwdMin: 'Kata sandi minimal 8 karakter.',
    pwdMatch: 'Kata sandi tidak cocok.',
    pwdRequired: 'Mohon isi semua kolom kata sandi.',
    profileSaved: 'Profil berhasil diperbarui!',
    pwdSaved: 'Kata sandi berhasil diperbarui!',
  },
}

function Field({ label, value, children }) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-[12px] font-semibold text-[#9CA3AF] uppercase tracking-wide">{label}</label>
      {children ?? <p className="m-0 text-[14px] font-medium text-[#111827]">{value || '—'}</p>}
    </div>
  )
}

function SectionCard({ title, icon, children }) {
  return (
    <div className="bg-white rounded-2xl border border-[#E5E7EB] overflow-hidden">
      <div className="px-6 py-4 border-b border-[#F3F4F6] flex items-center gap-2.5">
        <span className="w-8 h-8 rounded-lg bg-[#EEF4FF] flex items-center justify-center flex-none">
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" className="text-[#1565C0]">
            <path d={icon} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        <h2 className="m-0 text-[15px] font-extrabold text-[#111827]">{title}</h2>
      </div>
      <div className="px-6 py-5">{children}</div>
    </div>
  )
}

export default function StudentProfile() {
  const { lang, setLang } = useLang()
  const t = TEXT[lang]
  const { user, refreshUser, logout } = useAuth()
  const navigate = useNavigate()

  // Profile edit state
  const [name, setName]       = useState(user?.name ?? '')
  const [phone, setPhone]     = useState(user?.phone ?? '')
  const [saving, setSaving]   = useState(false)
  const [profileMsg, setProfileMsg] = useState('')
  const [profileErr, setProfileErr] = useState('')

  // Password state
  const [curPwd, setCurPwd]     = useState('')
  const [newPwd, setNewPwd]     = useState('')
  const [confPwd, setConfPwd]   = useState('')
  const [pwdSaving, setPwdSaving] = useState(false)
  const [pwdMsg, setPwdMsg]     = useState('')
  const [pwdErr, setPwdErr]     = useState('')
  const [showCur, setShowCur]   = useState(false)
  const [showNew, setShowNew]   = useState(false)

  const tenantLogo    = getImageUrl(user?.tenant?.logo ?? user?.tenant?.logo_url)
  const tenantName    = user?.tenant?.name ?? '—'
  const tenantAddress = user?.tenant?.address ?? '—'
  const tenantCity    = user?.tenant?.city ?? '—'
  const tenantPhone   = user?.tenant?.phone ?? '—'
  const isActive      = (user?.is_active ?? true)

  const initials = (user?.name ?? '?').split(' ').slice(0, 2).map((w) => w[0].toUpperCase()).join('')

  const handleSaveProfile = async (e) => {
    e.preventDefault()
    setSaving(true)
    setProfileMsg('')
    setProfileErr('')
    try {
      await api.patch('/student/profile', { name: name.trim(), phone: phone.trim() })
      await refreshUser()
      setProfileMsg(t.profileSaved)
    } catch (err) {
      setProfileErr(translateNotif(err.response?.data?.message ?? err.message ?? 'Gagal menyimpan.', lang))
    } finally {
      setSaving(false)
    }
  }

  const handleChangePwd = async (e) => {
    e.preventDefault()
    setPwdMsg('')
    setPwdErr('')
    if (!curPwd || !newPwd || !confPwd) { setPwdErr(t.pwdRequired); return }
    if (newPwd.length < 8) { setPwdErr(t.pwdMin); return }
    if (newPwd !== confPwd) { setPwdErr(t.pwdMatch); return }
    setPwdSaving(true)
    try {
      await api.patch('/student/change-password', {
        current_password: curPwd,
        password: newPwd,
        password_confirmation: confPwd,
      })
      setPwdMsg(t.pwdSaved)
      setCurPwd(''); setNewPwd(''); setConfPwd('')
    } catch (err) {
      setPwdErr(translateNotif(err.response?.data?.message ?? err.message ?? 'Gagal.', lang))
    } finally {
      setPwdSaving(false)
    }
  }

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const EyeIcon = ({ show }) => (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {show ? (
        <>
          <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19M14.12 14.12a3 3 0 1 1-4.24-4.24" />
          <line x1="1" y1="1" x2="23" y2="23" />
        </>
      ) : (
        <>
          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
          <circle cx="12" cy="12" r="3" />
        </>
      )}
    </svg>
  )

  return (
    <StudentLayout lang={lang} setLang={setLang}>
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-7 pb-16">

        {/* ── Page header ── */}
        <div className="mb-6">
          <h1 className="m-0 text-[24px] font-extrabold text-[#111827]">{t.title}</h1>
          <p className="m-0 text-[14px] text-[#6B7280] mt-1">{t.subtitle}</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-5 items-start">

          {/* ── LEFT: edit forms ── */}
          <div className="flex flex-col gap-5 min-w-0">

            {/* Personal info */}
            <SectionCard title={t.personalInfo} icon="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2 M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z">
              {/* Avatar + name */}
              <div className="flex items-center gap-4 mb-5">
                <div className="w-16 h-16 rounded-full bg-[#1565C0] text-white font-extrabold text-[22px] flex items-center justify-center flex-none">
                  {initials}
                </div>
                <div>
                  <p className="m-0 font-extrabold text-[18px] text-[#111827]">{user?.name ?? '—'}</p>
                  <p className="m-0 text-[13px] text-[#6B7280]">{user?.email ?? '—'}</p>
                  <span className={`inline-block mt-1 text-[11px] font-bold px-2 py-0.5 rounded-full ${
                    isActive ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-[#FEE2E2] text-[#991B1B]'
                  }`}>
                    {isActive ? t.active : t.inactive}
                  </span>
                </div>
              </div>

              {/* Alert */}
              {profileErr && (
                <div role="alert" className="mb-4 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-semibold">
                  {profileErr}
                </div>
              )}
              {profileMsg && (
                <div role="status" className="mb-4 px-4 py-3 rounded-xl bg-[#DCFCE7] border border-[#A7F3D0] text-[#15803D] text-sm font-semibold flex items-center gap-2">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                  {profileMsg}
                </div>
              )}

              <form onSubmit={handleSaveProfile} className="flex flex-col gap-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[13px] font-semibold text-[#374151]" htmlFor="pf-name">{t.name}</label>
                    <input
                      id="pf-name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="h-11 px-3.5 rounded-xl border border-[#D1D5DB] text-[14px] focus:outline-none focus:border-[#1565C0] focus:ring-2 focus:ring-[#1565C0]/10 transition"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[13px] font-semibold text-[#374151]" htmlFor="pf-phone">{t.phone}</label>
                    <input
                      id="pf-phone"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="08xx-xxxx-xxxx"
                      className="h-11 px-3.5 rounded-xl border border-[#D1D5DB] text-[14px] focus:outline-none focus:border-[#1565C0] focus:ring-2 focus:ring-[#1565C0]/10 transition"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[13px] font-semibold text-[#374151]">{t.email}</label>
                  <input
                    value={user?.email ?? ''}
                    readOnly
                    className="h-11 px-3.5 rounded-xl border border-[#E5E7EB] text-[14px] text-[#9CA3AF] bg-[#F9FAFB] cursor-not-allowed"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="h-10 px-6 rounded-xl bg-[#1565C0] text-white font-bold text-[14px] border-0 cursor-pointer hover:bg-[#1255A8] transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {saving ? t.saving : t.saveProfile}
                  </button>
                </div>
              </form>
            </SectionCard>

            {/* Change password */}
            <SectionCard title={t.changePwd} icon="M18 8h1a4 4 0 0 1 0 8h-1 M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z M6 1v3 M10 1v3 M14 1v3">
              {pwdErr && (
                <div role="alert" className="mb-4 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-semibold">
                  {pwdErr}
                </div>
              )}
              {pwdMsg && (
                <div role="status" className="mb-4 px-4 py-3 rounded-xl bg-[#DCFCE7] border border-[#A7F3D0] text-[#15803D] text-sm font-semibold flex items-center gap-2">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                  {pwdMsg}
                </div>
              )}

              <form onSubmit={handleChangePwd} className="flex flex-col gap-4">
                {[
                  { id: 'cur', label: t.currentPwd, val: curPwd, set: setCurPwd, show: showCur, toggle: () => setShowCur(v => !v) },
                  { id: 'new', label: t.newPwd,     val: newPwd, set: setNewPwd, show: showNew, toggle: () => setShowNew(v => !v) },
                  { id: 'con', label: t.confirmPwd,  val: confPwd, set: setConfPwd, show: showNew, toggle: () => setShowNew(v => !v) },
                ].map(({ id, label, val, set, show, toggle }) => (
                  <div key={id} className="flex flex-col gap-1.5">
                    <label htmlFor={`pwd-${id}`} className="text-[13px] font-semibold text-[#374151]">{label}</label>
                    <div className="relative">
                      <input
                        id={`pwd-${id}`}
                        type={show ? 'text' : 'password'}
                        value={val}
                        onChange={(e) => set(e.target.value)}
                        placeholder="••••••••"
                        className="w-full h-11 pl-3.5 pr-10 rounded-xl border border-[#D1D5DB] text-[14px] focus:outline-none focus:border-[#1565C0] focus:ring-2 focus:ring-[#1565C0]/10 transition"
                      />
                      <button
                        type="button"
                        onClick={toggle}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9CA3AF] hover:text-[#374151] bg-transparent border-0 cursor-pointer p-0.5"
                      >
                        <EyeIcon show={show} />
                      </button>
                    </div>
                  </div>
                ))}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={pwdSaving}
                    className="h-10 px-6 rounded-xl bg-[#1565C0] text-white font-bold text-[14px] border-0 cursor-pointer hover:bg-[#1255A8] transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {pwdSaving ? t.savingPwd : t.savePwd}
                  </button>
                </div>
              </form>
            </SectionCard>
          </div>

          {/* ── RIGHT sidebar ── */}
          <div className="flex flex-col gap-5">

            {/* Account info */}
            <SectionCard title={t.accountInfo} icon="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z">
              <div className="flex flex-col gap-4">
                <Field label={t.role} value={t.student} />
                <Field label={t.class} value={user?.class_name ?? t.noClass} />
                <Field label={t.email} value={user?.email} />
              </div>
            </SectionCard>

            {/* Bimbel info */}
            <SectionCard title={t.bimbelInfo} icon="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16 M16 9h2a2 2 0 0 1 2 2v10 M2 21h20 M8 7h4 M8 11h4 M8 15h4">
              <div className="flex flex-col gap-4">
                {/* Logo bimbel */}
                {tenantLogo && (
                  <img
                    src={tenantLogo}
                    alt={tenantName}
                    className="h-10 w-auto max-w-[140px] object-contain rounded-lg"
                    onError={(e) => { e.currentTarget.style.display = 'none' }}
                  />
                )}
                <Field label={t.tenantName} value={tenantName} />
                {tenantCity !== '—' && <Field label={t.tenantCity} value={tenantCity} />}
                {tenantAddress !== '—' && <Field label={t.tenantAddress} value={tenantAddress} />}
                {tenantPhone !== '—' && <Field label={t.tenantPhone} value={tenantPhone} />}
              </div>
            </SectionCard>

            {/* Logout */}
            <button
              type="button"
              onClick={handleLogout}
              className="w-full h-11 rounded-xl border border-[#E5E7EB] bg-white text-[#374151] font-semibold text-[14px] cursor-pointer hover:border-red-300 hover:text-red-600 hover:bg-red-50 transition-colors flex items-center justify-center gap-2"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4 M16 17l5-5-5-5 M21 12H9" />
              </svg>
              {t.logout}
            </button>
          </div>
        </div>
      </div>
    </StudentLayout>
  )
}
