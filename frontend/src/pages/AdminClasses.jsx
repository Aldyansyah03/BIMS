import { useState, useEffect, useCallback } from 'react'
import AdminLayout from '../components/layout/AdminLayout'
import { useLang } from '../hooks/useLang'
import { translateNotif, extractApiError } from '../utils/i18n'
import {
  getAdminClasses, createAdminClass, updateAdminClass, deleteAdminClass,
  getAdminTutors, getAdminSubjects, searchAdminStudents,
  getClassroomSubjects, addSubjectToClassroom, updateClassroomSubject, deleteClassroomSubject,
  getClassroomSubjectStudents, addStudentsToSubject, removeStudentFromSubject,
  toggleStudentActive,
} from '../services/adminService'

// ── i18n ──────────────────────────────────────────────────────────────────────
const TEXT = {
  en: {
    title: 'Classes', newClass: 'New class',
    className: 'Class name', classNamePh: 'e.g. Class 12 Science',
    academicYear: 'Academic year', academicYearPh: 'e.g. 2025/2026',
    save: 'Save', saving: 'Saving…', saved: 'Saved.',
    edit: 'Edit', delete: 'Delete class',
    deleteConfirm: 'Delete this class and all its subjects/students?',
    noClass: 'No classes yet. Create one above.',
    students: 'students',
    // Subjects panel
    subjectsTitle: 'Subjects', addSubject: 'Add subject',
    subjectLabel: 'Subject', tutorLabel: 'Tutor (responsible)',
    selectSubject: 'Select subject', selectTutor: 'Select tutor',
    addSubjectBtn: 'Add', adding: 'Adding…',
    noSubject: 'No subjects yet. Add one above.',
    removeSubject: 'Remove subject',
    removeSubjectConfirm: (name) => `Remove "${name}" from this class?`,
    changeTutor: 'Change tutor',
    // Students panel
    studentsTitle: 'Students', addStudents: 'Add students',
    searchPh: 'Search by name or email',
    noStudentsInSubject: 'No students enrolled yet.',
    removeStudent: 'Remove',
    removeStudentConfirm: (name) => `Remove "${name}" from this subject?`,
    deactivate: 'Deactivate', activate: 'Reactivate',
    active: 'Active', inactive: 'Inactive',
    pickClass: 'Select a class to manage its subjects.',
    pickSubject: 'Select a subject to manage its students.',
    loading: 'Loading…',
  },
  id: {
    title: 'Kelas', newClass: 'Kelas baru',
    className: 'Nama kelas', classNamePh: 'mis. Kelas 12 IPA',
    academicYear: 'Tahun ajaran', academicYearPh: 'mis. 2025/2026',
    save: 'Simpan', saving: 'Menyimpan…', saved: 'Tersimpan.',
    edit: 'Edit', delete: 'Hapus kelas',
    deleteConfirm: 'Hapus kelas ini beserta semua mata pelajaran dan siswanya?',
    noClass: 'Belum ada kelas. Buat kelas di atas.',
    students: 'siswa',
    subjectsTitle: 'Mata pelajaran', addSubject: 'Tambah mapel',
    subjectLabel: 'Mata pelajaran', tutorLabel: 'Tutor penanggung jawab',
    selectSubject: 'Pilih mata pelajaran', selectTutor: 'Pilih tutor',
    addSubjectBtn: 'Tambahkan', adding: 'Menambahkan…',
    noSubject: 'Belum ada mata pelajaran. Tambahkan di atas.',
    removeSubject: 'Hapus mapel',
    removeSubjectConfirm: (name) => `Hapus "${name}" dari kelas ini?`,
    changeTutor: 'Ganti tutor',
    studentsTitle: 'Siswa', addStudents: 'Tambah siswa',
    searchPh: 'Cari nama atau email',
    noStudentsInSubject: 'Belum ada siswa terdaftar.',
    removeStudent: 'Keluarkan',
    removeStudentConfirm: (name) => `Keluarkan "${name}" dari mata pelajaran ini?`,
    deactivate: 'Nonaktifkan', activate: 'Aktifkan',
    active: 'Aktif', inactive: 'Nonaktif',
    pickClass: 'Pilih kelas untuk mengelola mata pelajarannya.',
    pickSubject: 'Pilih mata pelajaran untuk mengelola siswanya.',
    loading: 'Memuat…',
  },
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function Spinner({ label }) {
  return (
    <div className="flex items-center gap-2 py-5 text-[#9CA3AF] text-sm">
      <div className="w-4 h-4 border-2 border-[#0D47A1] border-t-transparent rounded-full animate-spin flex-none" />
      {label && <span>{label}</span>}
    </div>
  )
}
function Empty({ text }) { return <p className="py-4 text-sm text-[#9CA3AF] m-0">{text}</p> }
function Divider() { return <div className="border-t border-[#F3F4F6]" /> }

function Alert({ type, msg, onClose }) {
  if (!msg) return null
  const cls = type === 'error'
    ? 'bg-red-50 border-red-200 text-red-700'
    : 'bg-[#DCFCE7] border-[#A7F3D0] text-[#15803D]'
  return (
    <div role={type === 'error' ? 'alert' : 'status'} className={`px-4 py-3 rounded-xl border text-sm font-semibold flex items-start justify-between gap-2 ${cls}`}>
      <span>{translateNotif(msg, 'id')}</span>
      {onClose && <button type="button" onClick={onClose} className="bg-transparent border-0 cursor-pointer text-current opacity-60 hover:opacity-100 font-bold flex-none">✕</button>}
    </div>
  )
}

// ── PANEL 1: Daftar kelas ──────────────────────────────────────────────────────
function ClassList({ classes, loading, selId, onSelect, onCreate, onEdit, onDelete, t, lang }) {
  const [showForm, setShowForm] = useState(false)
  const [editId, setEditId]     = useState(null)
  const [name, setName]         = useState('')
  const [year, setYear]         = useState('')
  const [saving, setSaving]     = useState(false)
  const [msg, setMsg]           = useState('')
  const [err, setErr]           = useState('')

  const openNew  = () => { setEditId(null); setName(''); setYear(''); setErr(''); setMsg(''); setShowForm(true) }
  const openEdit = (c) => { setEditId(c.id); setName(c.name); setYear(c.academic_year); setErr(''); setMsg(''); setShowForm(true) }
  const cancel   = () => setShowForm(false)

  const handleSave = async () => {
    if (!name.trim() || !year.trim()) { setErr('Nama dan tahun ajaran wajib diisi.'); return }
    if (!/^\d{4}(\s*\/\s*\d{4})?$/.test(year.trim())) {
      setErr('Tahun ajaran harus berupa angka tahun yang valid (contoh: 2025/2026).')
      return
    }
    setSaving(true); setErr(''); setMsg('')
    try {
      if (editId) {
        await onEdit(editId, { name: name.trim(), academic_year: year.trim() })
      } else {
        await onCreate({ name: name.trim(), academic_year: year.trim() })
      }
      setMsg(t.saved)
      setShowForm(false)
    } catch (e) {
      setErr(extractApiError(e, 'Gagal menyimpan kelas.'))
    } finally { setSaving(false) }
  }

  return (
    <div className="admin-panel bg-white rounded-2xl border border-[#E5E7EB] overflow-hidden flex flex-col h-full">
      <div className="px-5 py-4 border-b border-[#F3F4F6] flex items-center justify-between gap-2">
        <h2 className="m-0 text-[15px] font-extrabold text-[#111827]">{t.title}</h2>
        <button type="button" onClick={openNew}
          className="h-8 px-3 rounded-lg bg-[#1565C0] text-white font-bold text-[12px] border-0 cursor-pointer hover:bg-[#1255A8] transition-colors flex items-center gap-1.5">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 5v14 M5 12h14"/></svg>
          {t.newClass}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {/* Form tambah/edit */}
        {showForm && (
          <div className="px-5 py-4 bg-[#F9FAFB] border-b border-[#F3F4F6] flex flex-col gap-3">
            <Alert type="error" msg={err} onClose={() => setErr('')} />
            <div className="flex flex-col gap-1.5">
              <label className="text-[12px] font-semibold text-[#374151]">{t.className}</label>
              <input value={name} onChange={e => setName(e.target.value)} placeholder={t.classNamePh}
                className="h-9 px-3 rounded-lg border border-[#D1D5DB] text-[13px] focus:outline-none focus:border-[#1565C0]" />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-[12px] font-semibold text-[#374151]">{t.academicYear}</label>
              <input value={year} onChange={e => setYear(e.target.value)} placeholder={t.academicYearPh}
                className="h-9 px-3 rounded-lg border border-[#D1D5DB] text-[13px] focus:outline-none focus:border-[#1565C0]" />
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={handleSave} disabled={saving}
                className="h-8 px-4 rounded-lg bg-[#1565C0] text-white font-bold text-[12px] border-0 cursor-pointer hover:bg-[#1255A8] disabled:opacity-60">
                {saving ? t.saving : t.save}
              </button>
              <button type="button" onClick={cancel}
                className="h-8 px-4 rounded-lg border border-[#E5E7EB] bg-white text-[#374151] font-semibold text-[12px] cursor-pointer hover:bg-[#F9FAFB]">
                Batal
              </button>
            </div>
          </div>
        )}

        {loading ? <div className="px-5"><Spinner /></div>
          : classes.length === 0 ? <div className="px-5"><Empty text={t.noClass} /></div>
          : classes.map((c, idx) => (
            <div key={c.id}>
              {idx > 0 && <Divider />}
              <div
                role="button"
                tabIndex={0}
                onClick={() => onSelect(c.id)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(c.id) } }}
                className={`w-full text-left px-5 py-3.5 flex items-center gap-3 transition-colors cursor-pointer ${
                  selId === c.id ? 'bg-[#EEF4FF]' : 'bg-white hover:bg-[#F9FAFB]'
                }`}
              >
                <div className="flex-1 min-w-0">
                  <p className={`m-0 font-bold text-[14px] truncate ${selId === c.id ? 'text-[#1565C0]' : 'text-[#111827]'}`}>{c.name}</p>
                  <p className="m-0 text-[12px] text-[#9CA3AF] mt-0.5">{c.academic_year}</p>
                </div>
                <div className="flex items-center gap-1 flex-none" onClick={e => e.stopPropagation()}>
                  <button type="button" onClick={() => openEdit(c)}
                    className="w-7 h-7 rounded-lg flex items-center justify-center text-[#9CA3AF] hover:text-[#1565C0] hover:bg-[#EEF4FF] bg-transparent border-0 cursor-pointer transition-colors">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.1 2.1 0 0 1 3 3L12 15l-4 1 1-4z"/></svg>
                  </button>
                  <button type="button" onClick={() => onDelete(c)}
                    className="w-7 h-7 rounded-lg flex items-center justify-center text-[#9CA3AF] hover:text-red-600 hover:bg-red-50 bg-transparent border-0 cursor-pointer transition-colors">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>
                  </button>
                </div>
              </div>
            </div>
          ))
        }
      </div>
    </div>
  )
}

// ── PANEL 2: Mata pelajaran di kelas ──────────────────────────────────────────
function SubjectPanel({ classroomId, selSubjectId, onSelectSubject, subjects, subjectsLoading, allTutors, onAdd, onDelete, onChangeTutor, t }) {
  const [showForm, setShowForm] = useState(false)
  const [subjectName, setSubjectName] = useState('')
  const [tutorId, setTutorId]    = useState('')
  const [adding, setAdding]      = useState(false)
  const [err, setErr]            = useState('')
  const [editCsId, setEditCsId]  = useState(null)
  const [editTutorId, setEditTutorId] = useState('')
  const [savingTutor, setSavingTutor] = useState(false)
  const lang = t === TEXT.en ? 'en' : 'id'

  const handleAdd = async () => {
    if (!subjectName.trim() || !tutorId) { setErr(lang === 'id' ? 'Isi nama mata pelajaran dan pilih tutor.' : 'Enter a subject name and select a tutor.'); return }
    setAdding(true); setErr('')
    try {
      await onAdd(classroomId, { subject_name: subjectName.trim(), tutor_id: parseInt(tutorId) })
      setSubjectName(''); setTutorId(''); setShowForm(false)
    } catch (e) {
      setErr(extractApiError(e, 'Gagal menambahkan.'))
    } finally { setAdding(false) }
  }

  if (!classroomId) {
    return (
      <div className="admin-panel bg-white rounded-2xl border border-[#E5E7EB] h-full flex items-center justify-center p-6">
        <p className="text-[13px] text-[#9CA3AF] text-center">{t.pickClass}</p>
      </div>
    )
  }

  return (
    <div className="admin-panel bg-white rounded-2xl border border-[#E5E7EB] overflow-hidden flex flex-col h-full">
      <div className="px-5 py-4 border-b border-[#F3F4F6] flex items-center justify-between">
        <h2 className="m-0 text-[15px] font-extrabold text-[#111827]">{t.subjectsTitle}</h2>
        <button type="button" onClick={() => { setShowForm(v => !v); setErr('') }}
          className="h-8 px-3 rounded-lg bg-[#1565C0] text-white font-bold text-[12px] border-0 cursor-pointer hover:bg-[#1255A8] flex items-center gap-1.5">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 5v14 M5 12h14"/></svg>
          {t.addSubject}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {showForm && (
          <div className="px-5 py-4 bg-[#F9FAFB] border-b border-[#F3F4F6] flex flex-col gap-3">
            <Alert type="error" msg={err} onClose={() => setErr('')} />
            <div className="flex flex-col gap-1.5">
              <label className="text-[12px] font-semibold text-[#374151]">{t.subjectLabel}</label>
              <input
                value={subjectName}
                onChange={e => setSubjectName(e.target.value)}
                placeholder={t === TEXT.id ? 'mis. Matematika, Fisika…' : 'e.g. Mathematics, Physics…'}
                className="h-9 px-3 rounded-lg border border-[#D1D5DB] text-[13px] focus:outline-none focus:border-[#1565C0]"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-[12px] font-semibold text-[#374151]">{t.tutorLabel}</label>
              <select value={tutorId} onChange={e => setTutorId(e.target.value)}
                className="h-9 px-2.5 rounded-lg border border-[#D1D5DB] text-[13px] bg-white focus:outline-none focus:border-[#1565C0]">
                <option value="">{t.selectTutor}</option>
                {allTutors.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={handleAdd} disabled={adding}
                className="h-8 px-4 rounded-lg bg-[#1565C0] text-white font-bold text-[12px] border-0 cursor-pointer disabled:opacity-60">
                {adding ? t.adding : t.addSubjectBtn}
              </button>
              <button type="button" onClick={() => setShowForm(false)}
                className="h-8 px-4 rounded-lg border border-[#E5E7EB] bg-white text-[#374151] font-semibold text-[12px] cursor-pointer">
                Batal
              </button>
            </div>
          </div>
        )}

        {subjectsLoading ? <div className="px-5"><Spinner /></div>
          : subjects.length === 0 ? <div className="px-5"><Empty text={t.noSubject} /></div>
          : subjects.map((cs, idx) => (
            <div key={cs.id}>
              {idx > 0 && <Divider />}
              <div
                role="button"
                tabIndex={0}
                onClick={() => onSelectSubject(cs.id)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelectSubject(cs.id) } }}
                className={`w-full text-left px-5 py-3.5 flex items-center gap-3 transition-colors cursor-pointer ${
                  selSubjectId === cs.id ? 'bg-[#EEF4FF]' : 'bg-white hover:bg-[#F9FAFB]'
                }`}
              >
                <div className="flex-1 min-w-0">
                  <p className={`m-0 font-bold text-[14px] truncate ${selSubjectId === cs.id ? 'text-[#1565C0]' : 'text-[#111827]'}`}>
                    {cs.subject_name}
                  </p>
                  {editCsId === cs.id ? (
                    <div className="flex items-center gap-1.5 mt-1.5" onClick={e => e.stopPropagation()}>
                      <select
                        value={editTutorId}
                        onChange={e => setEditTutorId(e.target.value)}
                        className="h-7 px-2 rounded-md border border-[#D1D5DB] text-[12px] bg-white focus:outline-none focus:border-[#1565C0]"
                      >
                        {allTutors.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
                      </select>
                      <button
                        type="button"
                        disabled={savingTutor || !editTutorId}
                        onClick={async () => {
                          setSavingTutor(true)
                          try {
                            await onChangeTutor(cs.id, parseInt(editTutorId))
                            setEditCsId(null)
                          } finally { setSavingTutor(false) }
                        }}
                        className="h-7 px-2.5 rounded-md bg-[#1565C0] text-white font-bold text-[11px] border-0 cursor-pointer disabled:opacity-60"
                      >
                        {savingTutor ? '…' : t.save}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditCsId(null)}
                        className="h-7 px-2 rounded-md border border-[#E5E7EB] bg-white text-[#374151] text-[11px] cursor-pointer"
                      >
                        ×
                      </button>
                    </div>
                  ) : (
                    <p className="m-0 text-[12px] text-[#9CA3AF] mt-0.5">
                      Tutor: {cs.tutor_name} · {cs.student_count} {t.students}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1 flex-none" onClick={e => e.stopPropagation()}>
                  <button
                    type="button"
                    title={lang === 'id' ? 'Ganti tutor' : 'Change tutor'}
                    onClick={() => { setEditCsId(cs.id); setEditTutorId(String(cs.tutor_id || '')) }}
                    className="w-7 h-7 rounded-lg flex items-center justify-center text-[#9CA3AF] hover:text-[#1565C0] hover:bg-[#EEF4FF] bg-transparent border-0 cursor-pointer"
                  >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>
                  </button>
                  <button type="button" onClick={() => onDelete(cs)}
                    className="w-7 h-7 rounded-lg flex items-center justify-center text-[#9CA3AF] hover:text-red-600 hover:bg-red-50 bg-transparent border-0 cursor-pointer">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>
                  </button>
                </div>
              </div>
            </div>
          ))
        }
      </div>
    </div>
  )
}

// ── PANEL 3: Siswa dalam mapel ────────────────────────────────────────────────
function StudentPanel({ csId, students, studentsLoading, onAddStudents, onRemove, onToggle, t }) {
  const [search, setSearch]     = useState('')
  const [results, setResults]   = useState([])
  const [searching, setSearching] = useState(false)
  const [selected, setSelected] = useState([])
  const [adding, setAdding]     = useState(false)
  const [err, setErr]           = useState('')
  const [showPicker, setShowPicker] = useState(false)

  const handleSearch = useCallback(async (q) => {
    setSearch(q)
    setSearching(true)
    try {
      const res = await searchAdminStudents(q.trim())
      setResults(res.data.data ?? [])
    } catch { setResults([]) }
    finally { setSearching(false) }
  }, [])

  const toggle = (id) => setSelected(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])

  const handleAdd = async () => {
    if (!selected.length) return
    setAdding(true); setErr('')
    try {
      await onAddStudents(csId, selected)
      setSelected([]); setSearch(''); setResults([]); setShowPicker(false)
    } catch (e) {
      setErr(extractApiError(e, 'Gagal menambahkan siswa.'))
    } finally { setAdding(false) }
  }

  if (!csId) {
    return (
      <div className="admin-panel bg-white rounded-2xl border border-[#E5E7EB] h-full flex items-center justify-center p-6">
        <p className="text-[13px] text-[#9CA3AF] text-center">{t.pickSubject}</p>
      </div>
    )
  }

  return (
    <div className="admin-panel bg-white rounded-2xl border border-[#E5E7EB] overflow-hidden flex flex-col h-full">
      <div className="px-5 py-4 border-b border-[#F3F4F6] flex items-center justify-between">
        <h2 className="m-0 text-[15px] font-extrabold text-[#111827]">{t.studentsTitle}</h2>
        <button type="button" onClick={() => {
          const next = !showPicker
          setShowPicker(next)
          setErr('')
          if (next) handleSearch(search)
        }}
          className="h-8 px-3 rounded-lg bg-[#1565C0] text-white font-bold text-[12px] border-0 cursor-pointer hover:bg-[#1255A8] flex items-center gap-1.5">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 5v14 M5 12h14"/></svg>
          {t.addStudents}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {showPicker && (
          <div className="px-5 py-4 bg-[#F9FAFB] border-b border-[#F3F4F6] flex flex-col gap-3">
            <Alert type="error" msg={err} onClose={() => setErr('')} />
            <input
              value={search}
              onChange={e => handleSearch(e.target.value)}
              placeholder={t.searchPh}
              className="h-9 px-3 rounded-lg border border-[#D1D5DB] text-[13px] focus:outline-none focus:border-[#1565C0]"
            />
            {searching && <Spinner />}
            {!searching && results.length > 0 && (
              <div className="border border-[#E5E7EB] rounded-xl overflow-hidden max-h-48 overflow-y-auto">
                {results.map(u => (
                  <label key={u.id} className="flex items-center gap-3 px-4 py-2.5 hover:bg-[#F9FAFB] cursor-pointer">
                    <input type="checkbox" checked={selected.includes(u.id)} onChange={() => toggle(u.id)} className="cursor-pointer" />
                    <div className="min-w-0">
                      <p className="m-0 text-[13px] font-semibold text-[#111827] truncate">{u.name}</p>
                      <p className="m-0 text-[12px] text-[#9CA3AF] truncate">{u.email}</p>
                    </div>
                  </label>
                ))}
              </div>
            )}
            {selected.length > 0 && (
              <div className="flex gap-2 items-center">
                <button type="button" onClick={handleAdd} disabled={adding}
                  className="h-8 px-4 rounded-lg bg-[#1565C0] text-white font-bold text-[12px] border-0 cursor-pointer disabled:opacity-60">
                  {adding ? t.saving : `${t.addStudents} (${selected.length})`}
                </button>
                <button type="button" onClick={() => { setSelected([]); setSearch(''); setResults([]) }}
                  className="text-[12px] text-[#9CA3AF] hover:text-[#374151] bg-transparent border-0 cursor-pointer">
                  Reset
                </button>
              </div>
            )}
          </div>
        )}

        {studentsLoading ? <div className="px-5"><Spinner /></div>
          : students.length === 0 ? <div className="px-5"><Empty text={t.noStudentsInSubject} /></div>
          : students.map((s, idx) => (
            <div key={s.id}>
              {idx > 0 && <Divider />}
              <div className="flex items-center gap-3 px-5 py-3">
                <div className="w-8 h-8 rounded-full bg-[#EEF4FF] text-[#1565C0] font-extrabold text-[12px] flex items-center justify-center flex-none">
                  {s.name.split(' ').slice(0,2).map(w => w[0]).join('').toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="m-0 text-[13px] font-semibold text-[#111827] truncate">{s.name}</p>
                  <p className="m-0 text-[12px] text-[#9CA3AF] truncate">{s.email}</p>
                </div>
                <span className={`flex-none text-[11px] font-semibold px-2 py-0.5 rounded-full ${s.is_active ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-[#FEE2E2] text-[#991B1B]'}`}>
                  {s.is_active ? t.active : t.inactive}
                </span>
                <div className="flex gap-1 flex-none">
                  <button type="button" onClick={() => onToggle(s.id)}
                    className="text-[11px] font-semibold px-2 py-1 rounded-lg border border-[#E5E7EB] bg-white text-[#374151] hover:bg-[#F9FAFB] cursor-pointer">
                    {s.is_active ? t.deactivate : t.activate}
                  </button>
                  <button type="button" onClick={() => onRemove(s)}
                    className="text-[11px] font-semibold px-2 py-1 rounded-lg border border-transparent bg-transparent text-red-500 hover:bg-red-50 cursor-pointer">
                    {t.removeStudent}
                  </button>
                </div>
              </div>
            </div>
          ))
        }
      </div>
    </div>
  )
}

// ═════════════════════════════════════════════════════════════════════════════
export default function AdminClasses() {
  const { lang, setLang } = useLang()
  const t = TEXT[lang]

  // Global data
  const [classes, setClasses]       = useState([])
  const [classesLoading, setCLLoading] = useState(true)
  const [allSubjects, setAllSubjects] = useState([])
  const [allTutors, setAllTutors]   = useState([])

  // Selection
  const [selClassId, setSelClassId]     = useState(null)
  const [selSubjectId, setSelSubjectId] = useState(null)

  // Panel 2: subjects per kelas
  const [subjects, setSubjects]           = useState([])
  const [subjectsLoading, setSubjLoading] = useState(false)

  // Panel 3: students per cs
  const [students, setStudents]           = useState([])
  const [studentsLoading, setStudLoading] = useState(false)

  const [globalMsg, setGlobalMsg] = useState('')
  const [globalErr, setGlobalErr] = useState('')

  // ── Load initial data ──────────────────────────────────────────────────────
  useEffect(() => {
    getAdminClasses().then(r => setClasses(r.data.data ?? r.data ?? [])).catch(() => {}).finally(() => setCLLoading(false))
    getAdminSubjects().then(r => setAllSubjects(r.data.data ?? r.data ?? [])).catch(() => {})
    getAdminTutors().then(r => setAllTutors(r.data.data ?? r.data ?? [])).catch(() => {})
  }, [])

  // ── Load subjects saat kelas dipilih ───────────────────────────────────────
  const loadSubjects = useCallback((classroomId) => {
    if (!classroomId) return
    setSubjLoading(true)
    setSubjects([])
    setSelSubjectId(null)
    setStudents([])
    getClassroomSubjects(classroomId)
      .then(r => setSubjects(r.data.data ?? []))
      .catch(() => setSubjects([]))
      .finally(() => setSubjLoading(false))
  }, [])

  const handleSelectClass = (id) => {
    setSelClassId(id)
    loadSubjects(id)
  }

  // ── Load students saat mapel dipilih ──────────────────────────────────────
  const loadStudents = useCallback((csId) => {
    if (!csId) return
    setStudLoading(true)
    setStudents([])
    getClassroomSubjectStudents(csId)
      .then(r => setStudents(r.data.data ?? []))
      .catch(() => setStudents([]))
      .finally(() => setStudLoading(false))
  }, [])

  const handleSelectSubject = (csId) => {
    setSelSubjectId(csId)
    loadStudents(csId)
  }

  // ── Class CRUD ─────────────────────────────────────────────────────────────
  const handleCreateClass = async (payload) => {
    const r = await createAdminClass(payload)
    const newCls = r.data.data ?? r.data
    setClasses(prev => [...prev, newCls])
  }

  const handleEditClass = async (id, payload) => {
    await updateAdminClass(id, payload)
    setClasses(prev => prev.map(c => c.id === id ? { ...c, ...payload } : c))
  }

  const handleDeleteClass = async (c) => {
    if (!window.confirm(t.deleteConfirm)) return
    try {
      await deleteAdminClass(c.id)
      setClasses(prev => prev.filter(x => x.id !== c.id))
      if (selClassId === c.id) { setSelClassId(null); setSubjects([]); setStudents([]) }
    } catch (e) {
      setGlobalErr(extractApiError(e, 'Gagal menghapus kelas.'))
    }
  }

  // ── Subject CRUD ───────────────────────────────────────────────────────────
  const handleAddSubject = async (classroomId, payload) => {
    // payload sudah berisi { subject_name, tutor_id }
    const r = await addSubjectToClassroom(classroomId, payload)
    const newCs = r.data.data
    setSubjects(prev => [...prev, newCs])
  }

  const handleDeleteSubject = async (cs) => {
    if (!window.confirm(t.removeSubjectConfirm(cs.subject_name))) return
    try {
      await deleteClassroomSubject(cs.id)
      setSubjects(prev => prev.filter(x => x.id !== cs.id))
      if (selSubjectId === cs.id) { setSelSubjectId(null); setStudents([]) }
    } catch (e) {
      setGlobalErr(extractApiError(e, 'Gagal menghapus.'))
    }
  }

  const handleChangeSubjectTutor = async (csId, newTutorId) => {
    try {
      await updateClassroomSubject(csId, { tutor_id: newTutorId })
      const tutorObj = allTutors.find(u => u.id === newTutorId)
      setSubjects(prev => prev.map(x => x.id === csId
        ? { ...x, tutor_id: newTutorId, tutor_name: tutorObj?.name ?? x.tutor_name }
        : x))
    } catch (e) {
      setGlobalErr(extractApiError(e, 'Gagal mengganti tutor.'))
    }
  }

  // ── Student CRUD ───────────────────────────────────────────────────────────
  const handleAddStudents = async (csId, studentIds) => {
    await addStudentsToSubject(csId, studentIds)
    loadStudents(csId)
    if (selClassId) loadSubjects(selClassId)
  }

  const handleRemoveStudent = async (s) => {
    if (!window.confirm(t.removeStudentConfirm(s.name))) return
    try {
      await removeStudentFromSubject(selSubjectId, s.id)
      setStudents(prev => prev.filter(x => x.id !== s.id))
      // Update student_count di subjects
      setSubjects(prev => prev.map(cs => cs.id === selSubjectId
        ? { ...cs, student_count: Math.max(0, (cs.student_count ?? 1) - 1) }
        : cs))
    } catch (e) {
      setGlobalErr(extractApiError(e, 'Gagal mengeluarkan siswa.'))
    }
  }

  const handleToggleStudent = async (userId) => {
    try {
      await toggleStudentActive(userId)
      setStudents(prev => prev.map(s => s.id === userId ? { ...s, is_active: !s.is_active } : s))
    } catch (e) {
      setGlobalErr(extractApiError(e, 'Gagal mengubah status.'))
    }
  }

  return (
    <AdminLayout lang={lang} setLang={setLang}>
      <div data-menu="classes" className="p-1 sm:p-3 xl:p-5 flex flex-col gap-5">

        {/* Page header */}
        <div className="admin-banner">
          <h1 className="m-0 text-[24px] font-extrabold text-[#111827]">{t.title}</h1>
          <p className="m-0 text-[13px] text-[#6B7280] mt-1">
            {lang === 'id'
              ? 'Kelola kelas, mata pelajaran, tutor, dan siswa.'
              : 'Manage classes, subjects, tutors and students.'}
          </p>
        </div>

        {/* Global alerts */}
        <Alert type="error"   msg={globalErr} onClose={() => setGlobalErr('')} />
        <Alert type="success" msg={globalMsg} onClose={() => setGlobalMsg('')} />

        {/* Three-panel layout */}
        <div className="grid grid-cols-1 admin-columns xl:grid-cols-[260px_280px_minmax(0,1fr)] gap-5" style={{ minHeight: '520px' }}>

          {/* Panel 1: Classes */}
          <ClassList
            classes={classes}
            loading={classesLoading}
            selId={selClassId}
            onSelect={handleSelectClass}
            onCreate={handleCreateClass}
            onEdit={handleEditClass}
            onDelete={handleDeleteClass}
            t={t}
            lang={lang}
          />

          {/* Panel 2: Subjects */}
          <SubjectPanel
            classroomId={selClassId}
            selSubjectId={selSubjectId}
            onSelectSubject={handleSelectSubject}
            subjects={subjects}
            subjectsLoading={subjectsLoading}
            allTutors={allTutors}
            onAdd={handleAddSubject}
            onDelete={handleDeleteSubject}
            onChangeTutor={handleChangeSubjectTutor}
            t={t}
          />

          {/* Panel 3: Students */}
          <StudentPanel
            csId={selSubjectId}
            students={students}
            studentsLoading={studentsLoading}
            onAddStudents={handleAddStudents}
            onRemove={handleRemoveStudent}
            onToggle={handleToggleStudent}
            t={t}
          />
        </div>
      </div>
    </AdminLayout>
  )
}
