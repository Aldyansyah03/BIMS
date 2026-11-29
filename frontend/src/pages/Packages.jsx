import { useState, useEffect } from 'react'
import SuperAdminLayout from '../components/layout/SuperAdminLayout'
import { useLang } from '../hooks/useLang'
import { translateNotif, extractApiError } from '../utils/i18n'
import { getPackages } from '../services/packageService'
import api from '../services/api'

const formatPrice = (price) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(Number(price))

const EMPTY_FORM = {
  name: '',
  price: '',
  duration_days: '30',
  max_users: '',
  description: '',
}

const TEXT = {
  en: {
    title: 'Subscription Plans',
    subtitle: 'Manage plans available for bimbels',
    addBtn: 'Add Plan',
    newPlan: 'New Plan',
    nameLbl: 'Plan Name *',
    namePh: 'Monthly Starter Plan',
    priceLbl: 'Price (IDR) *',
    durLbl: 'Duration (days) *',
    maxUsersLbl: 'Max Users *',
    descLbl: 'Description',
    descPh: 'Short description of this plan...',
    saving: 'Saving...',
    saveBtn: 'Save Plan',
    cancelBtn: 'Cancel',
    listTitle: 'Plan List',
    loading: 'Loading data...',
    empty: 'No plans yet.',
    active: 'Active',
    inactive: 'Inactive',
    perMonth: '/ month',
    maxUsers: (n) => `Up to ${n} users`,
    days: (n) => `${n} days`,
  },
  id: {
    title: 'Paket Langganan',
    subtitle: 'Kelola paket yang tersedia untuk bimbel',
    addBtn: 'Tambah Paket',
    newPlan: 'Paket Baru',
    nameLbl: 'Nama Paket *',
    namePh: 'Paket Bulanan Starter',
    priceLbl: 'Harga (Rp) *',
    durLbl: 'Durasi (hari) *',
    maxUsersLbl: 'Maks. Pengguna *',
    descLbl: 'Deskripsi',
    descPh: 'Deskripsi singkat paket ini...',
    saving: 'Menyimpan...',
    saveBtn: 'Simpan Paket',
    cancelBtn: 'Batal',
    listTitle: 'Daftar Paket',
    loading: 'Memuat data...',
    empty: 'Belum ada paket.',
    active: 'Aktif',
    inactive: 'Nonaktif',
    perMonth: '/ bulan',
    maxUsers: (n) => `Maks. ${n} pengguna`,
    days: (n) => `${n} hari`,
  },
}

export default function Packages() {
  const { lang, setLang } = useLang()
  const t = TEXT[lang]
  const [packages, setPackages] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(EMPTY_FORM)
  const [formLoading, setFormLoading] = useState(false)
  const [formError, setFormError] = useState('')
  const [formSuccess, setFormSuccess] = useState('')

  const fetchPackages = () => {
    setLoading(true)
    getPackages()
      .then((res) => {
        const data = res.data?.data ?? res.data ?? []
        setPackages(Array.isArray(data) ? data : [])
      })
      .catch(() => setError('Gagal memuat paket.'))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    fetchPackages()
  }, [])

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  const validate = () => {
    if (!form.name) return 'Nama paket wajib diisi.'
    if (!form.price || isNaN(form.price)) return 'Harga harus berupa angka.'
    if (!form.max_users || isNaN(form.max_users)) return 'Maks. pengguna harus berupa angka.'
    if (!form.duration_days || isNaN(form.duration_days)) return 'Durasi harus berupa angka.'
    return null
  }

  const handleSubmit = async () => {
    setFormError('')
    setFormSuccess('')
    const err = validate()
    if (err) { setFormError(err); return }

    setFormLoading(true)
    try {
      const response = await api.post('/admin/packages', {
        name: form.name,
        price: Number(form.price),
        duration_days: Number(form.duration_days),
        max_users: Number(form.max_users),
        description: form.description,
      })
      if (response.data.success) {
        setFormSuccess('Paket berhasil ditambahkan.')
        setForm(EMPTY_FORM)
        setShowForm(false)
        fetchPackages()
      } else {
        setFormError(response.data.message || 'Gagal menambahkan paket.')
      }
    } catch (err) {
      setFormError(extractApiError(err, 'Gagal menambahkan paket.'))
    } finally {
      setFormLoading(false)
    }
  }

  const inputCls = 'h-11 border border-[#C7C7CF] rounded-[10px] px-3 text-sm text-[#1F2937] focus:outline-none focus:border-[#0D47A1] transition w-full bg-white'

  return (
    <SuperAdminLayout lang={lang} setLang={setLang}>
      <div className="flex flex-col gap-6">

        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h1 className="m-0 text-[28px] font-extrabold tracking-[-0.02em]">
              {t.title}
            </h1>
            <span className="text-sm text-[#5F6368]">
              {t.subtitle}
            </span>
          </div>
          <button
            type="button"
            onClick={() => { setShowForm(!showForm); setFormError(''); setFormSuccess('') }}
            className="h-11 px-5 rounded-xl border-0 bg-[#0D47A1] text-white font-bold text-sm cursor-pointer hover:bg-[#0a3880] transition flex items-center gap-2"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="flex-none">
              <path d="M12 5v14 M5 12h14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {t.addBtn}
          </button>
        </div>

        {!showForm && formSuccess && (
          <div role="status" className="px-4 py-3 rounded-xl bg-[#E6F4EA] border border-[#CEEAD6] text-[#1E6B3A] text-sm font-semibold flex items-center justify-between">
            <span>{translateNotif(formSuccess, lang)}</span>
            <button type="button" onClick={() => setFormSuccess('')} className="bg-transparent border-0 text-[#1E6B3A] font-bold cursor-pointer">✕</button>
          </div>
        )}

        {/* Form tambah paket */}
        {showForm && (
          <section className="bg-white border border-[#E6E6EA] rounded-[18px] p-6 flex flex-col gap-4">
            <h2 className="m-0 text-[19px] font-extrabold">{t.newPlan}</h2>

            {formError && (
              <div role="alert" className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-semibold flex items-center gap-2">
                <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" className="flex-none">
                  <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z M12 9v4 M12 17h.01" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                {translateNotif(formError, lang)}
              </div>
            )}

            {formSuccess && (
              <div role="status" className="px-4 py-3 rounded-xl bg-[#E6F4EA] border border-[#CEEAD6] text-[#1E6B3A] text-sm font-semibold">
                {translateNotif(formSuccess, lang)}
              </div>
            )}

            <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-bold">{t.nameLbl}</label>
                <input
                  value={form.name}
                  onChange={set('name')}
                  placeholder={t.namePh}
                  className={inputCls}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-bold">{t.priceLbl}</label>
                <input
                  value={form.price}
                  onChange={set('price')}
                  type="number"
                  placeholder="150000"
                  className={inputCls}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-bold">{t.durLbl}</label>
                <input
                  value={form.duration_days}
                  onChange={set('duration_days')}
                  type="number"
                  placeholder="30"
                  className={inputCls}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-bold">{t.maxUsersLbl}</label>
                <input
                  value={form.max_users}
                  onChange={set('max_users')}
                  type="number"
                  placeholder="50"
                  className={inputCls}
                />
              </div>

              <div className="flex flex-col gap-1.5 col-span-full">
                <label className="text-[13px] font-bold">{t.descLbl}</label>
                <textarea
                  value={form.description}
                  onChange={set('description')}
                  placeholder={t.descPh}
                  rows={3}
                  className="border border-[#C7C7CF] rounded-[10px] px-3 py-2.5 text-sm text-[#1F2937] focus:outline-none focus:border-[#0D47A1] transition w-full bg-white resize-none"
                />
              </div>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={handleSubmit}
                disabled={formLoading}
                className="h-11 px-5 rounded-xl border-0 bg-[#0D47A1] text-white font-bold text-sm cursor-pointer disabled:opacity-50 hover:bg-[#0a3880] transition flex items-center gap-2"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="flex-none">
                  <path d="M22 2 11 13 M22 2l-7 20-4-9-9-4z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                {formLoading ? t.saving : t.saveBtn}
              </button>
              <button
                type="button"
                onClick={() => { setShowForm(false); setForm(EMPTY_FORM); setFormError('') }}
                className="h-11 px-5 rounded-xl border border-[#C7C7CF] bg-white text-[#1F2937] font-bold text-sm cursor-pointer hover:bg-[#F3F6FA] transition"
              >
                {t.cancelBtn}
              </button>
            </div>
          </section>
        )}

        {/* List paket */}
        <section aria-labelledby="pkg-h" className="bg-white border border-[#E6E6EA] rounded-[18px] overflow-hidden">
          <h2 id="pkg-h" className="m-0 px-6 py-5 text-[19px] font-extrabold border-b border-[#ECECF0]">
            {t.listTitle} ({packages.length})
          </h2>

          {loading ? (
            <div className="px-6 py-12 text-center text-[#5F6368]">{t.loading}</div>
          ) : error ? (
            <div className="px-6 py-8 text-center text-red-600 text-sm">{translateNotif(error, lang)}</div>
          ) : packages.length === 0 ? (
            <div className="px-6 py-12 text-center text-[#5F6368]">{t.empty}</div>
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-5 p-6">
              {packages.map((pkg) => (
                <div
                  key={pkg.id}
                  className="border border-[#E6E6EA] rounded-[16px] p-5 flex flex-col gap-3 hover:shadow-[0_4px_16px_rgba(13,71,161,0.08)] hover:border-[#BFDBFE] transition"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-extrabold text-[17px] text-[#1F2937]">{pkg.name}</span>
                    <span className={`text-[12px] font-bold px-2.5 py-1 rounded-full flex-none ${
                      pkg.is_active
                        ? 'bg-[#E6F4EA] text-[#1E6B3A]'
                        : 'bg-[#F2F2F5] text-[#4A4A55]'
                    }`}>
                      {pkg.is_active ? t.active : t.inactive}
                    </span>
                  </div>

                  <div className="flex items-baseline gap-1.5">
                    <span className="font-mono text-[26px] font-semibold text-[#0D47A1]">
                      {formatPrice(pkg.price)}
                    </span>
                    <span className="text-sm text-[#5F6368]">{t.perMonth}</span>
                  </div>

                  <div className="flex flex-wrap gap-2 text-sm text-[#4A4A55]">
                    <span className="flex items-center gap-1.5">
                      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" className="flex-none text-[#0D47A1]">
                        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      {t.maxUsers(pkg.max_users)}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" className="flex-none text-[#0D47A1]">
                        <path d="M8 2v4 M16 2v4 M3 10h18 M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      {t.days(pkg.duration_days)}
                    </span>
                  </div>

                  {pkg.description && (
                    <p className="m-0 text-[13px] text-[#5F6368] leading-relaxed">{pkg.description}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

      </div>
    </SuperAdminLayout>
  )
}
