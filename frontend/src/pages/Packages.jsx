import { useState, useEffect, useCallback, useRef } from 'react'
import SuperAdminLayout from '../components/layout/SuperAdminLayout'
import { useLang } from '../hooks/useLang'
import { translateNotif, extractApiError } from '../utils/i18n'
import {
  getAdminPackages,
  createPackage,
  updatePackage,
  togglePackageStatus,
  deletePackage,
} from '../services/packageService'

const formatPrice = (price) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(Number(price || 0))

const EMPTY_FORM = {
  name: '',
  price: '',
  duration_days: '30',
  max_users: '',
  description: '',
  is_active: true,
}

const TEXT = {
  en: {
    title: 'Subscription Plans',
    subtitle: 'Create, edit, activate, or remove subscription plans offered to bimbels',
    addBtn: 'Add Plan',
    newPlan: 'New Plan',
    editPlan: 'Edit Plan',
    nameLbl: 'Plan Name *',
    namePh: 'Monthly Starter Plan',
    priceLbl: 'Price (IDR) *',
    durLbl: 'Duration (days) *',
    maxUsersLbl: 'Max Users *',
    statusLbl: 'Availability',
    statusActiveOpt: 'Active (visible to bimbels)',
    statusInactiveOpt: 'Inactive (hidden)',
    descLbl: 'Description',
    descPh: 'Short description of this plan...',
    saving: 'Saving...',
    saveBtn: 'Save Plan',
    updateBtn: 'Save Changes',
    cancelBtn: 'Cancel',
    listTitle: 'Plan List',
    loading: 'Loading data...',
    empty: 'No plans yet.',
    active: 'Active',
    inactive: 'Inactive',
    maxUsers: (n) => `Up to ${n} users`,
    days: (n) => `${n} days`,
    subsCount: (n) => `${n} subscription(s)`,
    editBtn: 'Edit',
    activateBtn: 'Activate',
    deactivateBtn: 'Deactivate',
    deleteBtn: 'Delete',
    inUseTip: 'Cannot delete a plan already linked to bimbel subscriptions. Deactivate it instead.',
    confirmDelete: (name) => `Delete plan "${name}" permanently?`,
    createdMsg: 'Plan created successfully.',
    updatedMsg: 'Plan updated successfully.',
    deletedMsg: 'Plan deleted successfully.',
    toggledMsg: (active) => (active ? 'Plan activated.' : 'Plan deactivated.'),
  },
  id: {
    title: 'Paket Langganan',
    subtitle: 'Kelola, ubah, aktifkan/nonaktifkan, atau hapus paket yang tersedia untuk bimbel',
    addBtn: 'Tambah Paket',
    newPlan: 'Paket Baru',
    editPlan: 'Edit Paket',
    nameLbl: 'Nama Paket *',
    namePh: 'Paket Bulanan Starter',
    priceLbl: 'Harga (Rp) *',
    durLbl: 'Durasi (hari) *',
    maxUsersLbl: 'Maks. Pengguna *',
    statusLbl: 'Status Paket',
    statusActiveOpt: 'Aktif (ditawarkan ke bimbel)',
    statusInactiveOpt: 'Nonaktif (disembunyikan)',
    descLbl: 'Deskripsi',
    descPh: 'Deskripsi singkat paket ini...',
    saving: 'Menyimpan...',
    saveBtn: 'Simpan Paket',
    updateBtn: 'Simpan Perubahan',
    cancelBtn: 'Batal',
    listTitle: 'Daftar Paket',
    loading: 'Memuat data...',
    empty: 'Belum ada paket.',
    active: 'Aktif',
    inactive: 'Nonaktif',
    maxUsers: (n) => `Maks. ${n} pengguna`,
    days: (n) => `${n} hari`,
    subsCount: (n) => `${n} langganan`,
    editBtn: 'Edit',
    activateBtn: 'Aktifkan',
    deactivateBtn: 'Nonaktifkan',
    deleteBtn: 'Hapus',
    inUseTip: 'Paket tidak dapat dihapus karena sudah dipakai langganan bimbel. Nonaktifkan paket sebagai gantinya.',
    confirmDelete: (name) => `Hapus paket "${name}" secara permanen?`,
    createdMsg: 'Paket berhasil ditambahkan.',
    updatedMsg: 'Paket berhasil diperbarui.',
    deletedMsg: 'Paket berhasil dihapus.',
    toggledMsg: (active) => (active ? 'Paket berhasil diaktifkan.' : 'Paket berhasil dinonaktifkan.'),
  },
}

export default function Packages() {
  const { lang, setLang } = useLang()
  const t = TEXT[lang]
  const formRef = useRef(null)

  const [packages, setPackages] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [formLoading, setFormLoading] = useState(false)
  const [formError, setFormError] = useState('')
  const [notice, setNotice] = useState('')
  const [actionError, setActionError] = useState('')
  const [busyId, setBusyId] = useState(null)

  const fetchPackages = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await getAdminPackages()
      const data = res.data?.data ?? res.data ?? []
      setPackages(Array.isArray(data) ? data : [])
    } catch (err) {
      setError(extractApiError(err, 'Gagal memuat paket.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let alive = true
    getAdminPackages()
      .then((res) => {
        if (!alive) return
        const data = res.data?.data ?? res.data ?? []
        setPackages(Array.isArray(data) ? data : [])
      })
      .catch((err) => {
        if (alive) setError(extractApiError(err, 'Gagal memuat paket.'))
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => { alive = false }
  }, [])

  const setField = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  const openCreateForm = () => {
    if (showForm && !editingId) {
      setShowForm(false)
      return
    }
    setEditingId(null)
    setForm(EMPTY_FORM)
    setFormError('')
    setNotice('')
    setActionError('')
    setShowForm(true)
  }

  const openEditForm = (pkg) => {
    setEditingId(pkg.id)
    setForm({
      name: pkg.name ?? '',
      price: pkg.price != null ? String(Number(pkg.price)) : '',
      duration_days: pkg.duration_days != null ? String(pkg.duration_days) : '30',
      max_users: pkg.max_users != null ? String(pkg.max_users) : '',
      description: pkg.description ?? '',
      is_active: Boolean(pkg.is_active),
    })
    setFormError('')
    setNotice('')
    setActionError('')
    setShowForm(true)
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 30)
  }

  const closeForm = () => {
    setShowForm(false)
    setEditingId(null)
    setForm(EMPTY_FORM)
    setFormError('')
  }

  const validate = () => {
    if (!form.name.trim()) return 'Nama paket wajib diisi.'
    if (form.price === '' || isNaN(form.price) || Number(form.price) < 0) return 'Harga harus berupa angka valid.'
    if (!form.duration_days || isNaN(form.duration_days) || Number(form.duration_days) < 1) return 'Durasi minimal 1 hari.'
    if (!form.max_users || isNaN(form.max_users) || Number(form.max_users) < 1) return 'Maks. pengguna minimal 1.'
    return null
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setFormError('')
    setNotice('')
    setActionError('')
    const err = validate()
    if (err) { setFormError(err); return }

    const payload = {
      name: form.name.trim(),
      price: Number(form.price),
      duration_days: Number(form.duration_days),
      max_users: Number(form.max_users),
      description: form.description.trim() || null,
      is_active: Boolean(form.is_active),
    }

    setFormLoading(true)
    try {
      const response = editingId
        ? await updatePackage(editingId, payload)
        : await createPackage(payload)

      if (response.data?.success) {
        const saved = response.data.data
        if (editingId && saved) {
          setPackages((prev) => prev.map((p) => (p.id === editingId ? saved : p)))
          setNotice(t.updatedMsg)
        } else if (saved) {
          setPackages((prev) => [...prev, saved])
          setNotice(t.createdMsg)
        } else {
          fetchPackages()
        }
        closeForm()
      } else {
        setFormError(response.data?.message || 'Gagal menyimpan paket.')
      }
    } catch (err) {
      setFormError(extractApiError(err, 'Gagal menyimpan paket.'))
    } finally {
      setFormLoading(false)
    }
  }

  const handleToggleStatus = async (pkg) => {
    setBusyId(pkg.id)
    setNotice('')
    setActionError('')
    try {
      const nextActive = !pkg.is_active
      const res = await togglePackageStatus(pkg.id, nextActive)
      if (res.data?.success) {
        const updated = res.data.data
        setPackages((prev) => prev.map((p) => (p.id === pkg.id ? (updated ?? { ...p, is_active: nextActive }) : p)))
        setNotice(t.toggledMsg(nextActive))
      } else {
        setActionError(res.data?.message || 'Gagal mengubah status paket.')
      }
    } catch (err) {
      setActionError(extractApiError(err, 'Gagal mengubah status paket.'))
    } finally {
      setBusyId(null)
    }
  }

  const handleDelete = async (pkg) => {
    if (!window.confirm(t.confirmDelete(pkg.name))) return
    setBusyId(pkg.id)
    setNotice('')
    setActionError('')
    try {
      const res = await deletePackage(pkg.id)
      if (res.data?.success) {
        setPackages((prev) => prev.filter((p) => p.id !== pkg.id))
        if (editingId === pkg.id) closeForm()
        setNotice(t.deletedMsg)
      } else {
        setActionError(res.data?.message || 'Gagal menghapus paket.')
      }
    } catch (err) {
      setActionError(extractApiError(err, 'Gagal menghapus paket.'))
    } finally {
      setBusyId(null)
    }
  }

  const inputCls = 'h-11 border border-[#C7C7CF] rounded-[10px] px-3 text-sm text-[#1F2937] focus:outline-none focus:border-[#0D47A1] transition w-full bg-white'

  return (
    <SuperAdminLayout lang={lang} setLang={setLang}>
      <div className="flex flex-col gap-6">

        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h1 className="m-0 text-[24px] sm:text-[28px] font-extrabold tracking-[-0.02em]">
              {t.title}
            </h1>
            <span className="text-sm text-[#5F6368]">
              {t.subtitle}
            </span>
          </div>
          <button
            type="button"
            onClick={openCreateForm}
            className="h-11 px-5 rounded-xl border-0 bg-[#0D47A1] text-white font-bold text-sm cursor-pointer hover:bg-[#0a3880] transition flex items-center gap-2"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="flex-none">
              <path d="M12 5v14 M5 12h14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {t.addBtn}
          </button>
        </div>

        {notice && (
          <div role="status" className="px-4 py-3 rounded-xl bg-[#E6F4EA] border border-[#CEEAD6] text-[#1E6B3A] text-sm font-semibold flex items-center justify-between gap-3">
            <span>{translateNotif(notice, lang)}</span>
            <button type="button" onClick={() => setNotice('')} className="bg-transparent border-0 text-[#1E6B3A] font-bold cursor-pointer">✕</button>
          </div>
        )}

        {actionError && (
          <div role="alert" className="px-4 py-3 rounded-xl bg-[#FDE7E5] border border-[#FECACA] text-[#8A1C12] text-sm font-semibold flex items-center justify-between gap-3">
            <span>{translateNotif(actionError, lang)}</span>
            <button type="button" onClick={() => setActionError('')} className="bg-transparent border-0 text-[#8A1C12] font-bold cursor-pointer">✕</button>
          </div>
        )}

        {/* Form tambah / edit paket */}
        {showForm && (
          <section ref={formRef} className="bg-white border border-[#E6E6EA] rounded-[18px] p-4 sm:p-6">
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="m-0 text-[19px] font-extrabold">
                  {editingId ? t.editPlan : t.newPlan}
                </h2>
                <button
                  type="button"
                  onClick={closeForm}
                  aria-label={t.cancelBtn}
                  className="bg-transparent border-0 text-[#5F6368] hover:text-[#1F2937] font-bold cursor-pointer text-base px-2 py-1"
                >
                  ✕
                </button>
              </div>

              {formError && (
                <div role="alert" className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-semibold flex items-center gap-2">
                  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" className="flex-none">
                    <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z M12 9v4 M12 17h.01" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  {translateNotif(formError, lang)}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-[13px] font-bold" htmlFor="pkg-name">{t.nameLbl}</label>
                  <input
                    id="pkg-name"
                    value={form.name}
                    onChange={setField('name')}
                    placeholder={t.namePh}
                    className={inputCls}
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[13px] font-bold" htmlFor="pkg-price">{t.priceLbl}</label>
                  <input
                    id="pkg-price"
                    value={form.price}
                    onChange={setField('price')}
                    type="number"
                    min="0"
                    placeholder="150000"
                    className={inputCls}
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[13px] font-bold" htmlFor="pkg-dur">{t.durLbl}</label>
                  <input
                    id="pkg-dur"
                    value={form.duration_days}
                    onChange={setField('duration_days')}
                    type="number"
                    min="1"
                    placeholder="30"
                    className={inputCls}
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[13px] font-bold" htmlFor="pkg-users">{t.maxUsersLbl}</label>
                  <input
                    id="pkg-users"
                    value={form.max_users}
                    onChange={setField('max_users')}
                    type="number"
                    min="1"
                    placeholder="50"
                    className={inputCls}
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[13px] font-bold" htmlFor="pkg-status">{t.statusLbl}</label>
                  <select
                    id="pkg-status"
                    value={form.is_active ? '1' : '0'}
                    onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.value === '1' }))}
                    className={inputCls}
                  >
                    <option value="1">{t.statusActiveOpt}</option>
                    <option value="0">{t.statusInactiveOpt}</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-3">
                  <label className="text-[13px] font-bold" htmlFor="pkg-desc">{t.descLbl}</label>
                  <textarea
                    id="pkg-desc"
                    value={form.description}
                    onChange={setField('description')}
                    placeholder={t.descPh}
                    rows={3}
                    className="border border-[#C7C7CF] rounded-[10px] px-3 py-2.5 text-sm text-[#1F2937] focus:outline-none focus:border-[#0D47A1] transition w-full bg-white resize-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={formLoading}
                  className="h-11 px-5 rounded-xl border-0 bg-[#0D47A1] text-white font-bold text-sm cursor-pointer disabled:opacity-50 hover:bg-[#0a3880] transition flex items-center gap-2"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="flex-none">
                    <path d="M5 13l4 4L19 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  {formLoading ? t.saving : (editingId ? t.updateBtn : t.saveBtn)}
                </button>
                <button
                  type="button"
                  onClick={closeForm}
                  className="h-11 px-5 rounded-xl border border-[#C7C7CF] bg-white text-[#1F2937] font-bold text-sm cursor-pointer hover:bg-[#F3F6FA] transition"
                >
                  {t.cancelBtn}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* List paket */}
        <section aria-labelledby="pkg-h" className="bg-white border border-[#E6E6EA] rounded-[18px] overflow-hidden">
          <h2 id="pkg-h" className="m-0 px-4 sm:px-6 py-4 sm:py-5 text-[19px] font-extrabold border-b border-[#ECECF0]">
            {t.listTitle} ({packages.length})
          </h2>

          {loading ? (
            <div className="px-6 py-12 text-center text-[#5F6368]">{t.loading}</div>
          ) : error ? (
            <div className="px-6 py-8 text-center text-red-600 text-sm flex flex-col items-center gap-3">
              <span>{translateNotif(error, lang)}</span>
              <button
                type="button"
                onClick={fetchPackages}
                className="h-9 px-4 rounded-xl border-0 bg-[#0D47A1] text-white font-bold text-xs cursor-pointer"
              >
                {lang === 'id' ? 'Coba lagi' : 'Retry'}
              </button>
            </div>
          ) : packages.length === 0 ? (
            <div className="px-6 py-12 text-center text-[#5F6368]">{t.empty}</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 p-4 sm:p-6">
              {packages.map((pkg) => {
                const isBusy = busyId === pkg.id
                const subsCount = pkg.subscriptions_count ?? 0
                const inUse = subsCount > 0

                return (
                  <div
                    key={pkg.id}
                    className={`border rounded-[16px] p-5 flex flex-col gap-3 transition ${
                      pkg.is_active
                        ? 'border-[#E6E6EA] bg-white hover:shadow-[0_4px_16px_rgba(13,71,161,0.08)] hover:border-[#BFDBFE]'
                        : 'border-[#E5E7EB] bg-[#F8FAFC] opacity-85'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-extrabold text-[17px] text-[#1F2937]">{pkg.name}</span>
                      <span className={`text-[12px] font-bold px-2.5 py-1 rounded-full flex-none ${
                        pkg.is_active
                          ? 'bg-[#E6F4EA] text-[#1E6B3A]'
                          : 'bg-[#E5E7EB] text-[#4B5563]'
                      }`}>
                        {pkg.is_active ? t.active : t.inactive}
                      </span>
                    </div>

                    <div className="flex items-baseline gap-1.5 flex-wrap">
                      <span className="font-mono text-[24px] sm:text-[26px] font-semibold text-[#0D47A1]">
                        {formatPrice(pkg.price)}
                      </span>
                      <span className="text-sm text-[#5F6368]">/ {t.days(pkg.duration_days)}</span>
                    </div>

                    <div className="flex flex-wrap gap-x-3 gap-y-1.5 text-sm text-[#4A4A55]">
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
                      {inUse && (
                        <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-[#EEF4FF] text-[#0D47A1]">
                          {t.subsCount(subsCount)}
                        </span>
                      )}
                    </div>

                    {pkg.description && (
                      <p className="m-0 text-[13px] text-[#5F6368] leading-relaxed">{pkg.description}</p>
                    )}

                    {/* CRUD Actions */}
                    <div className="pt-3 mt-auto border-t border-[#ECECF0] flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => openEditForm(pkg)}
                        className="h-9 px-3 rounded-lg border border-[#C7C7CF] bg-white text-[#1F2937] text-xs font-bold cursor-pointer hover:border-[#0D47A1] hover:text-[#0D47A1] transition disabled:opacity-50"
                      >
                        {t.editBtn}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleToggleStatus(pkg)}
                        className="h-9 px-3 rounded-lg border border-[#C7C7CF] bg-white text-[#374151] text-xs font-bold cursor-pointer hover:bg-[#F3F6FA] transition disabled:opacity-50"
                      >
                        {pkg.is_active ? t.deactivateBtn : t.activateBtn}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy || inUse}
                        title={inUse ? t.inUseTip : ''}
                        onClick={() => handleDelete(pkg)}
                        className="h-9 px-3 rounded-lg border border-[#FECACA] bg-white text-[#B42318] text-xs font-bold cursor-pointer hover:bg-[#FDE7E5] transition ml-auto disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white"
                      >
                        {t.deleteBtn}
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>

      </div>
    </SuperAdminLayout>
  )
}
