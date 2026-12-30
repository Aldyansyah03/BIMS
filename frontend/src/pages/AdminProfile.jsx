import { useState, useEffect, useRef } from 'react'
import AdminLayout from '../components/layout/AdminLayout'
import { useAuth } from '../hooks/useAuth'
import { useLang } from '../hooks/useLang'
import { translateNotif, extractApiError } from '../utils/i18n'
import { setStoredUser } from '../utils/authStorage'
import api, { getImageUrl } from '../services/api'

const INDONESIA_CITIES = [
  'Ambon', 'Balikpapan', 'Banda Aceh', 'Bandar Lampung', 'Bandung', 'Banjar', 'Banjarbaru', 'Banjarmasin',
  'Batam', 'Batu', 'Bau-Bau', 'Bekasi', 'Bengkulu', 'Bima', 'Binjai', 'Bitung', 'Blitar', 'Bogor',
  'Bontang', 'Bukittinggi', 'Cilegon', 'Cimahi', 'Cirebon', 'Denpasar', 'Depok', 'Dumai', 'Gorontalo',
  'Gunungsitoli', 'Jakarta Barat', 'Jakarta Pusat', 'Jakarta Selatan', 'Jakarta Timur', 'Jakarta Utara',
  'Jambi', 'Jayapura', 'Kediri', 'Kendari', 'Kotamobagu', 'Kupang', 'Langsa', 'Lhokseumawe',
  'Lubuklinggau', 'Madiun', 'Magelang', 'Makassar', 'Malang', 'Manado', 'Mataram', 'Medan', 'Metro',
  'Mojokerto', 'Padang', 'Padang Panjang', 'Padang Sidempuan', 'Pagar Alam', 'Palangka Raya', 'Palembang',
  'Palopo', 'Palu', 'Pangkalpinang', 'Parepare', 'Pariaman', 'Pasuruan', 'Payakumbuh', 'Pekalongan',
  'Pekanbaru', 'Pematangsiantar', 'Pontianak', 'Prabumulih', 'Probolinggo', 'Sabang', 'Salatiga',
  'Samarinda', 'Sawahlunto', 'Semarang', 'Serang', 'Sibolga', 'Singkawang', 'Solok', 'Sorong',
  'Subulussalam', 'Sukabumi', 'Sungai Penuh', 'Surabaya', 'Surakarta (Solo)', 'Tangerang',
  'Tangerang Selatan', 'Tanjungbalai', 'Tanjungpinang', 'Tarakan', 'Tasikmalaya', 'Tebing Tinggi',
  'Tegal', 'Ternate', 'Tidore Kepulauan', 'Tomohon', 'Tual', 'Yogyakarta',
]

const TEXT = {
  en: {
    title: 'Bimbel Profile & Account Settings',
    subtitle: 'Manage your tutoring institution details, workspace identity, and administrator account.',
    wsActive: 'Active Workspace',
    secBimbel: 'Tutoring Institution Details',
    secBimbelSub: 'Public information and identity of your institution on BIMS',
    logoLabel: 'Bimbel Logo',
    logoHintRight: 'PNG, JPG, SVG up to 2 MB',
    changeLogo: 'Change Logo',
    uploadLogo: 'Upload Logo',
    removeLogo: 'Remove',
    logoFoot: 'Your logo appears on the dashboard navigation and learning materials.',
    bimbelName: 'Bimbel Name *',
    city: 'City / Regency',
    selectCity: 'Select City / Regency',
    wsSlug: 'Workspace Address (Slug)',
    registered: '✓ Registered',
    wsSlugFoot: 'The workspace slug serves as your unique URL identifier.',
    fullAddress: 'Full Address',
    addressPh: 'e.g. Jl. Sudirman No. 123',
    desc: 'Institution Description',
    descPh: 'Write your vision, mission, or tutoring programs...',
    secAdmin: 'Administrator Account',
    secAdminSub: 'Sign-in account and primary contact details',
    fullName: 'Full Name *',
    phone: 'Phone / WhatsApp Number',
    email: 'Email Address',
    verified: '✓ Verified',
    emailFoot: 'Your email address is linked to account verification and billing notifications.',
    secPass: 'Security & Change Password',
    secPassSub: 'Leave blank if you do not want to change your password',
    newPass: 'New Password',
    newPassPh: 'Minimum 6 characters',
    confirmPass: 'Confirm New Password',
    confirmPassPh: 'Repeat new password',
    saving: 'Saving...',
    saveBtn: 'Save Profile Changes',
  },
  id: {
    title: 'Profil Bimbel & Pengaturan Akun',
    subtitle: 'Kelola informasi profil lembaga bimbel, identitas ruang kerja, dan akun administrator Anda.',
    wsActive: 'Ruang Kerja Aktif',
    secBimbel: 'Data Lembaga Bimbingan Belajar',
    secBimbelSub: 'Informasi publik dan identitas lembaga Anda di platform BIMS',
    logoLabel: 'Logo Bimbel',
    logoHintRight: 'PNG, JPG, SVG maks 2MB',
    changeLogo: 'Ganti Logo',
    uploadLogo: 'Upload Logo',
    removeLogo: 'Hapus',
    logoFoot: 'Logo akan tampil pada navigasi dashboard dan materi bimbingan belajar.',
    bimbelName: 'Nama Bimbel *',
    city: 'Kota / Kabupaten',
    selectCity: 'Pilih Kota / Kabupaten',
    wsSlug: 'Alamat Ruang Kerja (Workspace Slug)',
    registered: '✓ Terdaftar',
    wsSlugFoot: 'Slug ruang kerja digunakan sebagai identitas unik URL bimbingan belajar Anda.',
    fullAddress: 'Alamat Lengkap',
    addressPh: 'Jl. Sudirman No. 123',
    desc: 'Deskripsi Lembaga',
    descPh: 'Tuliskan deskripsi visi, misi, atau program bimbel Anda...',
    secAdmin: 'Akun Administrator',
    secAdminSub: 'Data akun login dan kontak penanggung jawab',
    fullName: 'Nama Lengkap *',
    phone: 'Nomor Telepon / WhatsApp',
    email: 'Alamat Email',
    verified: '✓ Terverifikasi',
    emailFoot: 'Alamat email terhubung dengan verifikasi akun dan penerimaan notifikasi tagihan.',
    secPass: 'Keamanan & Ubah Kata Sandi',
    secPassSub: 'Kosongkan jika Anda tidak ingin mengganti kata sandi',
    newPass: 'Kata Sandi Baru',
    newPassPh: 'Minimal 6 karakter',
    confirmPass: 'Konfirmasi Kata Sandi Baru',
    confirmPassPh: 'Ulangi kata sandi baru',
    saving: 'Menyimpan...',
    saveBtn: 'Simpan Perubahan Profil',
  },
}

const inputCls =
  'h-11 box-border border border-[#C7C7CF] rounded-[10px] px-3 text-[14px] font-medium text-[#1F2937] focus:outline-none focus:border-[#0D47A1] transition w-full bg-white'

export default function AdminProfile() {
  const { lang, setLang } = useLang()
  const t = TEXT[lang]
  const { user, setUser, refreshUser } = useAuth()
  const logoInputRef = useRef(null)

  const [form, setForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    bimbel_name: user?.tenant?.name || '',
    city: user?.tenant?.city || '',
    address: user?.tenant?.address || '',
    description: user?.tenant?.description || '',
    password: '',
    password_confirmation: '',
  })

  const [logoFile, setLogoFile] = useState(null)
  const [logoPreview, setLogoPreview] = useState(getImageUrl(user?.tenant?.logo || user?.tenant?.logo_url) || null)
  const [removeLogo, setRemoveLogo] = useState(false)

  const [saving, setSaving] = useState(false)
  const [successMsg, setSuccessMsg] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    if (user) {
      setForm((f) => ({
        ...f,
        name: user.name || '',
        email: user.email || '',
        phone: user.phone || user.tenant?.phone || '',
        bimbel_name: user.tenant?.name || '',
        city: user.tenant?.city || '',
        address: user.tenant?.address || '',
        description: user.tenant?.description || '',
      }))
      if (user.tenant?.logo || user.tenant?.logo_url) {
        setLogoPreview(getImageUrl(user.tenant.logo || user.tenant.logo_url))
      } else {
        setLogoPreview(null)
      }
    }
  }, [user])

  const handleLogoChange = (e) => {
    const file = e.target.files?.[0]
    setErrorMsg('')
    setSuccessMsg('')
    if (file) {
      if (!file.type.startsWith('image/')) {
        if (logoInputRef.current) logoInputRef.current.value = ''
        setErrorMsg('Format file logo harus berupa gambar (PNG, JPG, SVG, atau WEBP).')
        return
      }
      if (file.size > 2 * 1024 * 1024) {
        const sizeMb = (file.size / (1024 * 1024)).toFixed(1)
        if (logoInputRef.current) logoInputRef.current.value = ''
        setErrorMsg(`Ukuran file logo (${sizeMb} MB) melebihi batas maksimal 2 MB.`)
        return
      }
      setLogoFile(file)
      setRemoveLogo(false)
      const reader = new FileReader()
      reader.onload = (ev) => {
        setLogoPreview(ev.target.result)
      }
      reader.readAsDataURL(file)
    }
  }

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSuccessMsg('')
    setErrorMsg('')

    if (form.password || form.password_confirmation) {
      if (!form.password || !form.password_confirmation) {
        setErrorMsg(lang === 'id' ? 'Isi kedua kolom kata sandi baru dan konfirmasinya.' : 'Please fill in both new password and confirmation fields.')
        return
      }
      if (form.password.length < 6) {
        setErrorMsg(lang === 'id' ? 'Kata sandi minimal 6 karakter.' : 'Password must be at least 6 characters.')
        return
      }
      if (form.password !== form.password_confirmation) {
        setErrorMsg(lang === 'id' ? 'Konfirmasi kata sandi tidak cocok.' : 'Password confirmation does not match.')
        return
      }
    }

    setSaving(true)

    try {
      const formData = new FormData()
      formData.append('_method', 'PUT')
      formData.append('name', form.name)
      if (form.phone) formData.append('phone', form.phone)
      if (form.bimbel_name) formData.append('bimbel_name', form.bimbel_name)
      if (form.city) formData.append('city', form.city)
      if (form.address) formData.append('address', form.address)
      if (form.description) formData.append('description', form.description)
      if (form.password) {
        formData.append('password', form.password)
        formData.append('password_confirmation', form.password_confirmation)
      }
      if (logoFile) {
        formData.append('logo', logoFile)
      } else if (removeLogo) {
        formData.append('remove_logo', '1')
      }

      const res = await api.post('/profile', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })

      if (res.data?.success) {
        setSuccessMsg(res.data.message || 'Profil berhasil diperbarui!')
        const updatedUser = res.data.data
        if (updatedUser) {
          setStoredUser(updatedUser)
          if (setUser) setUser(updatedUser)
        } else if (refreshUser) {
          await refreshUser()
        }
        setForm((f) => ({ ...f, password: '', password_confirmation: '' }))
        setLogoFile(null)
        setRemoveLogo(false)
      } else {
        setErrorMsg(res.data?.message || 'Gagal menyimpan perubahan.')
      }
    } catch (err) {
      setErrorMsg(extractApiError(err, 'Terjadi kesalahan saat memperbarui profil.', Boolean(logoFile)))
    } finally {
      setSaving(false)
    }
  }

  const slug = user?.tenant?.slug || 'bimbel'

  return (
    <AdminLayout lang={lang} setLang={setLang}>
      <div data-menu="profile" className="p-1 sm:p-3 xl:p-5 max-w-4xl mx-auto flex flex-col gap-6">
        {/* Header */}
        <div className="admin-banner flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E6E6EA] pb-4">
          <div>
            <h1 className="text-2xl font-extrabold text-[#1F2937] tracking-tight m-0">
              {t.title}
            </h1>
            <p className="text-sm text-[#71717A] mt-1 m-0">
              {t.subtitle}
            </p>
          </div>
          <div className="flex items-center gap-2 bg-[#E8F5E9] text-[#1E6B3A] px-3 py-1.5 rounded-full text-xs font-bold self-start sm:self-auto">
            <span>●</span> {t.wsActive}
          </div>
        </div>

        {/* Notifikasi */}
        {successMsg && (
          <div role="status" className="bg-[#E8F5E9] border border-[#A5D6A7] text-[#1E6B3A] px-4 py-3 rounded-xl text-sm font-semibold flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span>✓</span> {translateNotif(successMsg, lang)}
            </div>
            <button
              type="button"
              onClick={() => setSuccessMsg('')}
              className="text-[#1E6B3A] hover:opacity-70 bg-transparent border-0 cursor-pointer font-bold"
            >
              ✕
            </button>
          </div>
        )}

        {errorMsg && (
          <div role="alert" className="bg-[#FEE2E2] border border-[#F87171] text-[#B91C1C] px-4 py-3 rounded-xl text-sm font-semibold flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span>⚠️</span> {translateNotif(errorMsg, lang)}
            </div>
            <button
              type="button"
              onClick={() => setErrorMsg('')}
              className="text-[#B91C1C] hover:opacity-70 bg-transparent border-0 cursor-pointer font-bold"
            >
              ✕
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-6">
          {/* Card 1: Data Lembaga Bimbel */}
          <div className="admin-panel bg-white border border-[#E6E6EA] rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col gap-4">
            <div className="flex items-center gap-2 border-b border-[#ECECF0] pb-3">
              <span className="w-8 h-8 rounded-lg bg-[#EEF4FF] text-[#0D47A1] flex items-center justify-center font-bold text-sm">
                🏢
              </span>
              <div>
                <h2 className="text-base font-bold text-[#1F2937] m-0">{t.secBimbel}</h2>
                <span className="text-xs text-[#71717A]">{t.secBimbelSub}</span>
              </div>
            </div>

            {/* Logo Bimbel Upload */}
            <div className="flex flex-col gap-2 p-3.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#1F2937]">{t.logoLabel}</span>
                <span className="text-[11px] text-[#71717A]">{t.logoHintRight}</span>
              </div>
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-xl border border-[#CBD5E1] bg-white flex items-center justify-center overflow-hidden flex-none shadow-sm">
                  {logoPreview ? (
                    <img src={logoPreview} alt="Logo Bimbel" className="w-full h-full object-contain p-1" />
                  ) : (
                    <span className="text-2xl text-[#94A3B8]">🏢</span>
                  )}
                </div>
                <div className="flex flex-col gap-1 flex-1 min-w-0">
                  <input
                    ref={logoInputRef}
                    type="file"
                    id="profile-logo-upload"
                    accept="image/*"
                    onChange={handleLogoChange}
                    className="hidden"
                  />
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor="profile-logo-upload"
                      className="px-3.5 py-1.5 bg-white border border-[#CBD5E1] hover:border-[#0D47A1] text-[#1F2937] text-xs font-bold rounded-lg cursor-pointer transition shadow-sm"
                    >
                      {logoPreview ? t.changeLogo : t.uploadLogo}
                    </label>
                    {logoPreview && (
                      <button
                        type="button"
                        onClick={() => {
                          setLogoFile(null)
                          setLogoPreview(null)
                          setRemoveLogo(true)
                          if (logoInputRef.current) logoInputRef.current.value = ''
                        }}
                        className="px-2.5 py-1.5 text-xs text-[#DC2626] hover:bg-[#FEE2E2] rounded-lg transition border-0 bg-transparent cursor-pointer font-semibold"
                      >
                        {t.removeLogo}
                      </button>
                    )}
                  </div>
                  <span className="text-[11px] text-[#64748B]">{t.logoFoot}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-[#1F2937]">{t.bimbelName}</label>
                <input
                  type="text"
                  value={form.bimbel_name}
                  onChange={set('bimbel_name')}
                  className={inputCls}
                  required
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-[#1F2937]">{t.city}</label>
                <select
                  value={form.city}
                  onChange={set('city')}
                  className={`${inputCls} cursor-pointer`}
                >
                  <option value="">{t.selectCity}</option>
                  {INDONESIA_CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Slug URL Ruang Kerja (Read Only) */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-[#1F2937]">{t.wsSlug}</label>
              <div className="flex items-center h-11 border border-[#E6E6EA] rounded-[10px] overflow-hidden bg-[#F8FAFC]">
                <span className="px-3 text-xs text-[#64748B] select-none font-medium bg-[#F1F5F9] border-r border-[#E6E6EA] h-full flex items-center">
                  bims.id/
                </span>
                <input
                  type="text"
                  value={slug}
                  disabled
                  className="flex-1 min-w-0 h-full border-0 px-3 text-[14px] font-mono font-semibold text-[#0D47A1] bg-transparent cursor-not-allowed select-all"
                />
                <span className="px-3 text-xs text-[#1E6B3A] font-bold select-none">
                  {t.registered}
                </span>
              </div>
              <span className="text-[11px] text-[#71717A]">{t.wsSlugFoot}</span>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-[#1F2937]">{t.fullAddress}</label>
              <input
                type="text"
                value={form.address}
                onChange={set('address')}
                className={inputCls}
                placeholder={t.addressPh}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-[#1F2937]">{t.desc}</label>
              <textarea
                value={form.description}
                onChange={set('description')}
                rows={3}
                className="border border-[#C7C7CF] rounded-[10px] p-3 text-[14px] font-medium text-[#1F2937] focus:outline-none focus:border-[#0D47A1] transition w-full resize-none bg-white"
                placeholder={t.descPh}
              />
            </div>
          </div>

          {/* Card 2: Akun Administrator */}
          <div className="admin-panel bg-white border border-[#E6E6EA] rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col gap-4">
            <div className="flex items-center gap-2 border-b border-[#ECECF0] pb-3">
              <span className="w-8 h-8 rounded-lg bg-[#EEF4FF] text-[#0D47A1] flex items-center justify-center font-bold text-sm">
                👤
              </span>
              <div>
                <h2 className="text-base font-bold text-[#1F2937] m-0">{t.secAdmin}</h2>
                <span className="text-xs text-[#71717A]">{t.secAdminSub}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-[#1F2937]">{t.fullName}</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={set('name')}
                  className={inputCls}
                  required
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-[#1F2937]">{t.phone}</label>
                <input
                  type="tel"
                  value={form.phone}
                  onChange={set('phone')}
                  className={inputCls}
                  placeholder="081234567890"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-[#1F2937]">{t.email}</label>
              <div className="flex items-center h-11 border border-[#E6E6EA] rounded-[10px] px-3 bg-[#F8FAFC] justify-between">
                <span className="text-sm font-medium text-[#4A4A55]">{form.email}</span>
                <span className="text-xs font-bold text-[#1E6B3A] bg-[#E8F5E9] px-2.5 py-1 rounded-full">
                  {t.verified}
                </span>
              </div>
              <span className="text-[11px] text-[#71717A]">{t.emailFoot}</span>
            </div>
          </div>

          {/* Card 3: Ubah Kata Sandi */}
          <div className="admin-panel bg-white border border-[#E6E6EA] rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col gap-4">
            <div className="flex items-center gap-2 border-b border-[#ECECF0] pb-3">
              <span className="w-8 h-8 rounded-lg bg-[#EEF4FF] text-[#0D47A1] flex items-center justify-center font-bold text-sm">
                🔒
              </span>
              <div>
                <h2 className="text-base font-bold text-[#1F2937] m-0">{t.secPass}</h2>
                <span className="text-xs text-[#71717A]">{t.secPassSub}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-[#1F2937]">{t.newPass}</label>
                <input
                  type="password"
                  value={form.password}
                  onChange={set('password')}
                  className={inputCls}
                  placeholder={t.newPassPh}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-[#1F2937]">{t.confirmPass}</label>
                <input
                  type="password"
                  value={form.password_confirmation}
                  onChange={set('password_confirmation')}
                  className={inputCls}
                  placeholder={t.confirmPassPh}
                />
              </div>
            </div>
          </div>

          {/* Tombol Simpan */}
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-3 bg-[#0D47A1] hover:bg-[#0A3880] text-white font-extrabold text-sm rounded-xl transition shadow-md flex items-center gap-2 cursor-pointer"
            >
              {saving ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>{t.saving}</span>
                </>
              ) : (
                <span>{t.saveBtn}</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </AdminLayout>
  )
}
