import { useState, useEffect, useCallback, useRef } from 'react'
import TutorLayout from '../components/layout/TutorLayout'
import { useLang } from '../hooks/useLang'
import { translateNotif, extractApiError } from '../utils/i18n'
import {
  getTutorClasses, getMaterials, publishMaterial, deleteMaterial,
  getExams, createExam, updateExam, publishExam,
  getExamQuestions, addExamQuestion, deleteExamQuestion,
  getClassResults, exportResults,
} from '../services/tutorService'

const MAX_PDF_BYTES = 20 * 1024 * 1024 // 20 MB

// ── Text strings ──────────────────────────────────────────────────────────────
const TEXT = {
  en: {
    myClasses: 'My classes', noClasses: 'No classes assigned.',
    tabs: ['Materials', 'CBT Exams', 'Results & Students'],
    // Materials
    publishTitle: 'Publish a material', fTitle: 'Title', titlePh: 'e.g. Integrals — practice set 2',
    drop: 'Drop a PDF or Video here', dropHint: 'PDF or Video (MP4, WebM, MOV) · up to 20 MB',
    browse: 'Choose file', removeFile: 'Remove file', or: 'or',
    videoLabel: 'Video link (optional)', videoErr: 'Use a secure link starting with https://',
    publishBtn: 'Publish', publishing: 'Publishing…',
    published: 'Published materials', more: 'More actions',
    noMat: 'No materials yet.', delConfirm: 'Delete this material?',
    // Exams
    examsTitle: 'CBT Exams', newExam: 'New exam',
    examTitleLbl: 'Exam title', examTitlePh: 'e.g. Mathematics Tryout 1',
    durationLbl: 'Duration (min)', opensLbl: 'Opens (datetime)', closesLbl: 'Closes (datetime)',
    maxAttemptsLbl: 'Max attempts', noExam: 'No exams yet.',
    cantPublish: 'Cannot publish yet:', cantPublishOk: 'Ready to publish.',
    saveDraft: 'Save draft', saving: 'Saving…', publishExamBtn: 'Publish exam',
    statusLabels: { draft: 'Draft', published: 'Published', closed: 'Closed' },
    // Results
    studentsTitle: 'Students & results', examFilter: 'Exam', allExams: 'All exams',
    colName: 'Name', colStatus: 'Status', colScore: 'Score',
    sSubmitted: 'Submitted', sNotTaken: 'Not taken',
    exportCsv: 'Export CSV', exporting: 'Exporting…',
    noResults: 'No results yet.',
    loading: 'Loading…', errorRetry: 'Retry',
  },
  id: {
    myClasses: 'Kelas saya', noClasses: 'Belum ada kelas.',
    tabs: ['Materi', 'Ujian CBT', 'Hasil & Siswa'],
    // Materials
    publishTitle: 'Terbitkan materi', fTitle: 'Judul', titlePh: 'mis. Integral — latihan 2',
    drop: 'Letakkan PDF atau Video di sini', dropHint: 'PDF atau Video (MP4, WebM, MOV) · maks. 20 MB',
    browse: 'Pilih berkas', removeFile: 'Hapus berkas', or: 'atau',
    videoLabel: 'Tautan video (opsional)', videoErr: 'Gunakan tautan aman yang diawali https://',
    publishBtn: 'Terbitkan', publishing: 'Menerbitkan…',
    published: 'Materi terbit', more: 'Tindakan lain',
    noMat: 'Belum ada materi.', delConfirm: 'Hapus materi ini?',
    // Exams
    examsTitle: 'Ujian CBT', newExam: 'Ujian baru',
    examTitleLbl: 'Judul ujian', examTitlePh: 'mis. Tryout Matematika 1',
    durationLbl: 'Durasi (menit)', opensLbl: 'Dibuka (tanggal-waktu)', closesLbl: 'Ditutup (tanggal-waktu)',
    maxAttemptsLbl: 'Maks. percobaan', noExam: 'Belum ada ujian.',
    cantPublish: 'Belum bisa diterbitkan:', cantPublishOk: 'Siap diterbitkan.',
    saveDraft: 'Simpan draf', saving: 'Menyimpan…', publishExamBtn: 'Terbitkan ujian',
    statusLabels: { draft: 'Draf', published: 'Terbit', closed: 'Ditutup' },
    // Results
    studentsTitle: 'Siswa & hasil', examFilter: 'Ujian', allExams: 'Semua ujian',
    colName: 'Nama', colStatus: 'Status', colScore: 'Skor',
    sSubmitted: 'Dikumpulkan', sNotTaken: 'Tidak mengerjakan',
    exportCsv: 'Ekspor CSV', exporting: 'Mengekspor…',
    noResults: 'Belum ada hasil.',
    loading: 'Memuat…', errorRetry: 'Coba lagi',
  },
}

const TABS = ['mat', 'exam', 'stu']
const TAB_ICONS = [
  'M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z',
  'M12 20h9 M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
  'M3 3v18h18 M7 16v-5 M12 16V8 M17 16V5',
]

const STATUS_STYLE = {
  draft:     'bg-[#FCEFC9] text-[#6B4A00]',
  published: 'bg-[#E6F4EA] text-[#1E6B3A]',
  closed:    'bg-[#F1F1F4] text-[#4A4A55]',
}

function Spinner({ label }) {
  return (
    <div className="flex items-center gap-2 py-5 text-[#5F6368]">
      <div className="w-4 h-4 border-2 border-[#0D47A1] border-t-transparent rounded-full animate-spin flex-none" />
      <span className="text-sm">{label}</span>
    </div>
  )
}

function fmtDate(iso, lang) {
  if (!iso) return ''
  try {
    return new Date(iso).toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-US', {
      day: 'numeric', month: 'short', year: 'numeric',
    })
  } catch { return iso }
}

function toLocalInput(iso) {
  if (!iso) return ''
  try {
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return String(iso).slice(0, 16)
    const pad = (n) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
  } catch {
    return String(iso).slice(0, 16)
  }
}

// ── Main component ────────────────────────────────────────────────────────────
export default function TutorClass() {
  const { lang, setLang } = useLang()
  const t = TEXT[lang]

  // ── Class list ───────────────────────────────────────────────────────────────
  const [classes, setClasses]       = useState([])
  const [classesLoading, setClassesLoading] = useState(true)
  const [selClassId, setSelClassId] = useState(null)
  const [selCsId, setSelCsId]       = useState(null)

  useEffect(() => {
    getTutorClasses()
      .then((r) => {
        const data = r.data.data ?? r.data ?? []
        const arr = Array.isArray(data) ? data : []
        setClasses(arr)
        if (arr.length > 0) {
          setSelClassId(arr[0].id)
          setSelCsId(arr[0].subjects?.[0]?.cs_id ?? null)
        }
      })
      .catch(() => setClasses([]))
      .finally(() => setClassesLoading(false))
  }, [])

  const selClass = classes.find((c) => c.id === selClassId) ?? null
  const selSubject = selClass?.subjects?.find((s) => s.cs_id === selCsId) ?? null

  const [tab, setTab] = useState('mat')

  // ── Materials ────────────────────────────────────────────────────────────────
  const [materials, setMaterials]         = useState([])
  const [matsLoading, setMatsLoading]     = useState(false)
  const [matTitle, setMatTitle]           = useState('')
  const [matWeek, setMatWeek]             = useState('')
  const [videoUrl, setVideoUrl]           = useState('')
  const [pdfFile, setPdfFile]             = useState(null)
  const [matPublishing, setMatPublishing] = useState(false)
  const [matError, setMatError]           = useState('')
  const [matSuccess, setMatSuccess]       = useState('')
  const fileInputRef                      = useRef(null)

  const loadMaterials = useCallback((id, csId) => {
    if (!id) return
    setMatsLoading(true)
    getMaterials(id, csId)
      .then((r) => setMaterials(r.data.data ?? r.data ?? []))
      .catch(() => setMaterials([]))
      .finally(() => setMatsLoading(false))
  }, [])

  useEffect(() => { if (selClassId) loadMaterials(selClassId, selCsId) }, [selClassId, selCsId, loadMaterials])

  const videoErr = videoUrl !== '' && !videoUrl.startsWith('https://')

  const handleSelectPdf = (file) => {
    setMatError('')
    setMatSuccess('')
    if (!file) {
      setPdfFile(null)
      return
    }

    const name = file.name?.toLowerCase() || ''
    const isPdf = file.type === 'application/pdf' || name.endsWith('.pdf')
    const isVideo = file.type?.startsWith('video/') || /\.(mp4|webm|mov|avi|mkv)$/.test(name)
    if (!isPdf && !isVideo) {
      setPdfFile(null)
      if (fileInputRef.current) fileInputRef.current.value = ''
      setMatError('Hanya berkas berformat PDF atau video (MP4, WebM, MOV) yang diperbolehkan.')
      return
    }

    if (file.size > MAX_PDF_BYTES) {
      const sizeMb = (file.size / (1024 * 1024)).toFixed(1)
      setPdfFile(null)
      if (fileInputRef.current) fileInputRef.current.value = ''
      setMatError(`Ukuran berkas (${sizeMb} MB) melebihi batas maksimal 20 MB.`)
      return
    }

    setPdfFile(file)
  }

  const handlePublishMaterial = async () => {
    setMatError('')
    setMatSuccess('')

    if (!selClassId) return
    if (!matTitle.trim()) {
      setMatError('Judul materi wajib diisi.')
      return
    }
    if (!pdfFile && !videoUrl.trim()) {
      setMatError('Silakan unggah berkas PDF atau masukkan tautan video pembelajaran.')
      return
    }
    if (pdfFile && pdfFile.size > MAX_PDF_BYTES) {
      const sizeMb = (pdfFile.size / (1024 * 1024)).toFixed(1)
      setMatError(`Ukuran berkas PDF (${sizeMb} MB) melebihi batas maksimal 20 MB.`)
      return
    }

    setMatPublishing(true)
    try {
      const fd = new FormData()
      fd.append('title', matTitle.trim())
      if (selCsId) fd.append('classroom_subject_id', String(selCsId))
      if (matWeek) fd.append('week_number', String(matWeek))

      if (pdfFile) {
        let uploadedUrl = null
        try {
          const supabaseUrl = 'https://isxkzbrswxqdlswmupzt.supabase.co'
          const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlzeGt6YnJzd3hxZGxzd211cHp0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI4OTA2MzUsImV4cCI6MjEwODQ2NjYzNX0.QezwvGIg3iqhJzwAmz_0PceU2nKYibuUflN_bE1vDOM'
          const ext = (pdfFile.name?.split('.').pop() || 'mp4').toLowerCase()
          const uniqueName = `materials/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ext}`
          const uploadRes = await fetch(`${supabaseUrl}/storage/v1/object/materials/${uniqueName}`, {
            method: 'POST',
            headers: {
              apikey: supabaseKey,
              Authorization: `Bearer ${supabaseKey}`,
              'Content-Type': pdfFile.type || 'application/octet-stream',
            },
            body: pdfFile,
          })
          if (uploadRes.ok) {
            uploadedUrl = `${supabaseUrl}/storage/v1/object/public/materials/${uniqueName}`
          }
        } catch {
          // Fallback ke upload via backend
        }

        if (uploadedUrl) {
          const isVideo = pdfFile.type?.startsWith('video/') || /\.(mp4|webm|mov|avi|mkv)$/i.test(pdfFile.name || '')
          fd.append('file_url', uploadedUrl)
          fd.append('file_type', isVideo ? 'video' : 'pdf')
          fd.append('file_size_kb', String(Math.round(pdfFile.size / 1024)))
        } else {
          fd.append('file', pdfFile)
        }
      }

      if (videoUrl && !videoErr) fd.append('video_url', videoUrl)
      const res = await publishMaterial(selClassId, fd)
      setMatTitle('')
      setMatWeek('')
      setVideoUrl('')
      setPdfFile(null)
      if (fileInputRef.current) fileInputRef.current.value = ''
      setMatSuccess(res.data?.message || 'Materi pembelajaran berhasil diterbitkan.')
      loadMaterials(selClassId, selCsId)
    } catch (err) {
      setMatError(extractApiError(err, 'Gagal menerbitkan materi pembelajaran.', true))
    } finally {
      setMatPublishing(false)
    }
  }

  const handleDeleteMaterial = async (matId) => {
    if (!window.confirm(t.delConfirm)) return
    setMatError('')
    setMatSuccess('')
    try {
      const res = await deleteMaterial(matId)
      setMaterials((prev) => prev.filter((m) => m.id !== matId))
      setMatSuccess(res.data?.message || 'Materi berhasil dihapus.')
    } catch (err) {
      setMatError(extractApiError(err, 'Gagal menghapus materi.'))
    }
  }

  // ── Exams ────────────────────────────────────────────────────────────────────
  const [exams, setExams]                 = useState([])
  const [examsLoading, setExamsLoading]   = useState(false)
  const [selExamId, setSelExamId]         = useState(null)
  const [examForm, setExamForm]           = useState({ title: '', exam_type: 'exam', week_number: '', duration_minutes: 45, opens_at: '', closes_at: '', max_attempts: 1, grading_method: 'highest', count_toward_grade: true })
  const [examSaving, setExamSaving]       = useState(false)
  const [examSuccess, setExamSuccess]     = useState('')
  const [examError, setExamError]         = useState('')
  const [showNewExam, setShowNewExam]     = useState(false)

  const loadExams = useCallback((id, csId) => {
    if (!id) return
    setExamsLoading(true)
    getExams(id, csId)
      .then((r) => {
        const data = r.data.data ?? r.data ?? []
        setExams(Array.isArray(data) ? data : [])
      })
      .catch(() => setExams([]))
      .finally(() => setExamsLoading(false))
  }, [])

  useEffect(() => { if (selClassId) loadExams(selClassId, selCsId) }, [selClassId, selCsId, loadExams])

  const selExam = exams.find((e) => e.id === selExamId) ?? null

  // Saat pilih exam, isi form
  useEffect(() => {
    if (selExam) {
      setExamForm({
        title: selExam.title ?? '',
        exam_type: selExam.exam_type ?? 'exam',
        week_number: selExam.week_number ? String(selExam.week_number) : '',
        duration_minutes: selExam.duration_minutes ?? 45,
        opens_at: toLocalInput(selExam.opens_at),
        closes_at: toLocalInput(selExam.closes_at),
        max_attempts: selExam.max_attempts ?? 1,
        grading_method: selExam.grading_method ?? 'highest',
        count_toward_grade: selExam.count_toward_grade ?? true,
      })
    }
    setExamError('')
    setExamSuccess('')
  // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [selExamId])

  // ── Questions (Bank Soal) ────────────────────────────────────────────────────
  const [questions, setQuestions] = useState([])
  const [qLoading, setQLoading]   = useState(false)
  const [qSaving, setQSaving]     = useState(false)
  const [qError, setQError]       = useState('')
  const [qForm, setQForm]         = useState({
    text: '',
    optA: '',
    optB: '',
    optC: '',
    optD: '',
    correct_letter: 'A',
  })

  const loadQuestions = useCallback((examId) => {
    if (!examId) { setQuestions([]); return }
    setQLoading(true)
    getExamQuestions(examId)
      .then((r) => {
        const d = r.data?.data ?? r.data ?? {}
        setQuestions(Array.isArray(d.questions) ? d.questions : [])
      })
      .catch(() => setQuestions([]))
      .finally(() => setQLoading(false))
  }, [])

  useEffect(() => {
    loadQuestions(selExamId)
    setQError('')
  }, [selExamId, loadQuestions])

  const handleAddQuestion = async () => {
    if (!selExamId) return
    setQError('')
    const opts = [
      { letter: 'A', text: qForm.optA.trim() },
      { letter: 'B', text: qForm.optB.trim() },
      { letter: 'C', text: qForm.optC.trim() },
      { letter: 'D', text: qForm.optD.trim() },
    ].filter((o) => o.text !== '')

    if (!qForm.text.trim()) {
      setQError(lang === 'id' ? 'Pertanyaan wajib diisi.' : 'Question text is required.')
      return
    }
    if (opts.length < 2) {
      setQError(lang === 'id' ? 'Minimal 2 opsi jawaban harus diisi.' : 'At least 2 options are required.')
      return
    }
    if (!opts.some((o) => o.letter === qForm.correct_letter)) {
      setQError(lang === 'id' ? 'Kunci jawaban harus berasal dari opsi yang terisi.' : 'Correct answer must be a filled option.')
      return
    }

    setQSaving(true)
    try {
      await addExamQuestion(selExamId, {
        text: qForm.text.trim(),
        options: opts,
        correct_letter: qForm.correct_letter,
      })
      setQForm({ text: '', optA: '', optB: '', optC: '', optD: '', correct_letter: 'A' })
      loadQuestions(selExamId)
      loadExams(selClassId, selCsId)
    } catch (err) {
      setQError(extractApiError(err, lang === 'id' ? 'Gagal menambah soal.' : 'Failed to add question.'))
    } finally {
      setQSaving(false)
    }
  }

  const handleDeleteQuestion = async (questionId) => {
    if (!selExamId) return
    try {
      await deleteExamQuestion(selExamId, questionId)
      loadQuestions(selExamId)
      loadExams(selClassId, selCsId)
    } catch (err) {
      setQError(extractApiError(err, lang === 'id' ? 'Gagal menghapus soal.' : 'Failed to delete question.'))
    }
  }

  const setEF = (key) => (e) => setExamForm((f) => ({ ...f, [key]: e.target.value }))

  const handleSaveDraft = async () => {
    if (!selClassId) return
    setExamSaving(true)
    setExamError('')
    setExamSuccess('')
    try {
      const payload = {
        ...examForm,
        classroom_subject_id: selCsId || null,
        week_number: examForm.week_number ? Number(examForm.week_number) : null,
      }
      if (selExamId) {
        await updateExam(selExamId, payload)
      } else {
        const r = await createExam(selClassId, payload)
        const newExam = r.data.data ?? r.data
        setSelExamId(newExam.id)
      }
      setExamSuccess('Tersimpan.')
      loadExams(selClassId, selCsId)
      setShowNewExam(false)
      setTimeout(() => setExamSuccess(''), 2500)
    } catch (err) {
      setExamError(extractApiError(err, 'Gagal menyimpan ujian.'))
    } finally {
      setExamSaving(false)
    }
  }

  const handlePublishExam = async () => {
    if (!selExamId) return
    setExamSaving(true)
    setExamError('')
    setExamSuccess('')
    try {
      const res = await publishExam(selExamId)
      setExamSuccess(res.data?.message || 'Ujian berhasil diterbitkan ke siswa.')
      loadExams(selClassId)
    } catch (err) {
      setExamError(extractApiError(err, 'Gagal menerbitkan ujian.'))
    } finally {
      setExamSaving(false)
    }
  }

  const canPublish = selExam?.status === 'draft' && selExam?.question_count > 0

  // ── Results ──────────────────────────────────────────────────────────────────
  const [results, setResults]           = useState([])
  const [resultsLoading, setResultsLoading] = useState(false)
  const [filterExamId, setFilterExamId] = useState('')
  const [exporting, setExporting]       = useState(false)
  const [exportError, setExportError]   = useState('')

  const loadResults = useCallback((classId, examId) => {
    if (!classId) return
    setResultsLoading(true)
    getClassResults(classId, examId || undefined)
      .then((r) => setResults(r.data.data ?? r.data ?? []))
      .catch(() => setResults([]))
      .finally(() => setResultsLoading(false))
  }, [])

  useEffect(() => {
    if (tab === 'stu' && selClassId) loadResults(selClassId, filterExamId)
  // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, selClassId, filterExamId, loadResults])

  const handleExportCsv = async () => {
    if (!selClassId) return
    setExporting(true)
    setExportError('')
    try {
      const res = await exportResults(selClassId, filterExamId || undefined)
      const url = URL.createObjectURL(new Blob([res.data]))
      const a = document.createElement('a')
      a.href = url
      a.download = `results-class-${selClassId}.csv`
      a.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      setExportError(extractApiError(err, 'Gagal mengekspor data CSV.'))
    } finally {
      setExporting(false)
    }
  }

  return (
    <TutorLayout lang={lang} setLang={setLang}>
      <div className="p-6 flex flex-col gap-6">

        {/* ── Page header ───────────────────────────────────────────────── */}
        <div className="flex flex-col gap-1">
          <h1 className="m-0 text-[28px] font-extrabold tracking-[-0.02em]">
            {lang === 'id' ? 'Kelas Saya' : 'My Classes'}
          </h1>
          <span className="text-sm text-[#5F6368]">
            {lang === 'id' ? 'Kelola materi, ujian, dan hasil siswa' : 'Manage materials, exams and student results'}
          </span>
        </div>

        {/* ── Class selector / title ─────────────────────────────────────── */}
        {classesLoading ? (
          <Spinner label={t.loading} />
        ) : classes.length === 0 ? (
          <div className="bg-white border border-[#E6E6EA] rounded-[18px] p-12 flex flex-col items-center gap-4 text-center">
            <span className="w-14 h-14 rounded-2xl bg-[#EEF4FF] text-[#0D47A1] flex items-center justify-center">
              <svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M2 4h20 M4 4v11a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V4 M12 16v4 M8 21h8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <p className="font-bold text-[17px] text-[#1F2937] m-0">
              {lang === 'id' ? 'Belum ada kelas' : 'No classes yet'}
            </p>
            <p className="text-[14px] text-[#5F6368] max-w-[320px] m-0">
              {lang === 'id'
                ? 'Admin bimbel perlu menugaskan kamu ke kelas terlebih dahulu.'
                : 'Your bimbel admin needs to assign you to a class first.'}
            </p>
          </div>
        ) : (
          <>
            {/* Class tabs when multiple classes */}
            {classes.length > 1 && (
              <div className="flex flex-wrap gap-2">
                {classes.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setSelClassId(c.id)
                      setSelCsId(c.subjects?.[0]?.cs_id ?? null)
                      setSelExamId(null)
                      setMatError('')
                      setMatSuccess('')
                    }}
                    className={`h-11 px-4 rounded-[10px] font-bold text-sm transition cursor-pointer border ${
                      c.id === selClassId
                        ? 'bg-[#0D47A1] text-white border-[#0D47A1]'
                        : 'bg-white text-[#1F2937] border-[#C7C7CF] hover:border-[#0D47A1]'
                    }`}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
            )}

            {/* Class header & subject selector */}
            {selClass && (
              <div className="flex flex-col gap-2">
                <h1 className="m-0 text-[32px] font-extrabold tracking-[-0.02em]">
                  {selSubject ? `${selSubject.subject_name} · ${selClass.name}` : (selClass.subject ? `${selClass.subject} · ${selClass.name}` : selClass.name)}
                </h1>
                <span className="text-[15px] text-[#4A4A55]">
                  {selClass.student_count ?? 0} {lang === 'id' ? 'siswa' : 'students'}
                  {selClass.schedule_label ? ` · ${selClass.schedule_label}` : ''}
                </span>
                {Array.isArray(selClass.subjects) && selClass.subjects.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 mt-1">
                    <span className="text-[12px] font-bold text-[#6B7280] uppercase tracking-wide">
                      {lang === 'id' ? 'Mata Pelajaran:' : 'Subject:'}
                    </span>
                    {selClass.subjects.map((s) => (
                      <button
                        key={s.cs_id}
                        type="button"
                        onClick={() => { setSelCsId(s.cs_id); setSelExamId(null) }}
                        className={`h-8 px-3 rounded-lg text-[13px] font-bold border cursor-pointer transition ${
                          selCsId === s.cs_id
                            ? 'bg-[#1565C0] text-white border-[#1565C0]'
                            : 'bg-white text-[#374151] border-[#D1D5DB] hover:border-[#1565C0]'
                        }`}
                      >
                        {s.subject_name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ── Tabs ──────────────────────────────────────────────────── */}
            <div role="tablist" aria-label="Class sections" className="flex flex-wrap gap-1.5 border-b border-[#E6E6EA]">
              {t.tabs.map((label, i) => {
                const id = TABS[i]
                const active = tab === id
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setTab(id)}
                    className={`h-12 px-[18px] border-0 border-b-[3px] bg-transparent font-['Plus_Jakarta_Sans',sans-serif] text-[15px] cursor-pointer flex items-center gap-2 mb-[-1px] transition ${
                      active
                        ? 'border-[#0D47A1] text-[#1F2937] font-extrabold'
                        : 'border-transparent text-[#5F6368] font-semibold hover:text-[#1F2937]'
                    }`}
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="flex-none">
                      <path d={TAB_ICONS[i]} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    {label}
                  </button>
                )
              })}
            </div>

            {/* ── Tab: Materials ─────────────────────────────────────────── */}
            {tab === 'mat' && (
              <div className="flex flex-wrap gap-5 items-start">
                {/* Upload form */}
                <section aria-labelledby="pub-h" className="flex-1 min-w-[320px] bg-white border border-[#E6E6EA] rounded-[18px] p-6 flex flex-col gap-4">
                  <h2 id="pub-h" className="m-0 text-[19px] font-extrabold">{t.publishTitle}</h2>

                  {matError && (
                    <div role="alert" className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-semibold flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2">
                        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="flex-none mt-0.5">
                          <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z M12 9v4 M12 17h.01" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                        <span>{translateNotif(matError, lang)}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setMatError('')}
                        aria-label={lang === 'id' ? 'Tutup peringatan' : 'Dismiss alert'}
                        className="text-red-700 hover:opacity-70 bg-transparent border-0 cursor-pointer font-bold text-xs flex-none"
                      >
                        ✕
                      </button>
                    </div>
                  )}

                  {matSuccess && (
                    <div role="status" className="px-4 py-3 rounded-xl bg-[#E6F4EA] border border-[#CEEAD6] text-[#1E6B3A] text-sm font-bold flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" className="flex-none">
                          <path d="M20 6 9 17l-5-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                        <span>{translateNotif(matSuccess, lang)}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setMatSuccess('')}
                        aria-label={lang === 'id' ? 'Tutup notifikasi' : 'Dismiss notification'}
                        className="text-[#1E6B3A] hover:opacity-70 bg-transparent border-0 cursor-pointer font-bold text-xs flex-none"
                      >
                        ✕
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-[1fr_170px] gap-3">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[13px] font-bold" htmlFor="mat-title">{t.fTitle}</label>
                      <input
                        id="mat-title"
                        value={matTitle}
                        onChange={(e) => setMatTitle(e.target.value)}
                        placeholder={t.titlePh}
                        className="h-11 border border-[#C7C7CF] rounded-[10px] px-3 text-sm text-[#1F2937] focus:outline-none focus:border-[#0D47A1] transition"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[13px] font-bold" htmlFor="mat-week">{lang === 'id' ? 'Minggu Ke-' : 'Week #'}</label>
                      <select
                        id="mat-week"
                        value={matWeek}
                        onChange={(e) => setMatWeek(e.target.value)}
                        className="h-11 border border-[#C7C7CF] rounded-[10px] px-2.5 text-sm text-[#1F2937] bg-white focus:outline-none focus:border-[#0D47A1] transition"
                      >
                        <option value="">{lang === 'id' ? 'Umum' : 'General'}</option>
                        {Array.from({ length: 16 }, (_, i) => i + 1).map((w) => (
                          <option key={w} value={w}>{lang === 'id' ? `Minggu Ke-${String(w).padStart(2, '0')}` : `Week #${w}`}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Drop zone */}
                  <div
                    className={`flex flex-col items-center gap-2 py-6 px-4 border-2 border-dashed rounded-[14px] text-center cursor-pointer transition ${
                      matError && !pdfFile
                        ? 'border-red-400 bg-red-50/40 hover:border-red-500'
                        : 'border-[#C7C7CF] bg-[#FAFAFB] hover:border-[#0D47A1]'
                    }`}
                    onClick={() => fileInputRef.current?.click()}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault()
                      const f = e.dataTransfer.files?.[0]
                      if (f) handleSelectPdf(f)
                    }}
                  >
                    <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
                      <path d="M9 4h10l6 6v18H9z" fill="none" stroke="#0D47A1" strokeWidth="2" strokeLinejoin="round" />
                      <path d="M19 4v6h6M17 22v-8m0 0l-3 3m3-3l3 3" fill="none" stroke="#0D47A1" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    {pdfFile ? (
                      <div className="flex flex-col items-center gap-1">
                        <span className="font-bold text-[15px] text-[#0D47A1] break-all">{pdfFile.name}</span>
                        <span className="text-xs font-mono text-[#5F6368]">
                          {(pdfFile.size / (1024 * 1024)).toFixed(2)} MB
                        </span>
                        <button
                          type="button"
                          onClick={(ev) => {
                            ev.stopPropagation()
                            setPdfFile(null)
                            if (fileInputRef.current) fileInputRef.current.value = ''
                          }}
                          className="mt-1 px-2.5 py-1 rounded-md text-xs font-bold text-red-600 hover:bg-red-50 border-0 bg-transparent cursor-pointer"
                        >
                          {t.removeFile}
                        </button>
                      </div>
                    ) : (
                      <span className="font-bold text-[15px]">{t.drop}</span>
                    )}
                    <span className="text-[13px] text-[#5F6368]">{t.dropHint}</span>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="application/pdf,.pdf,video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.avi,.mkv"
                      className="hidden"
                      onChange={(e) => handleSelectPdf(e.target.files?.[0] ?? null)}
                    />
                  </div>

                  <div className="flex items-center gap-2 text-[13px] text-[#5F6368]">
                    <span className="flex-1 h-px bg-[#E6E6EA]" />{t.or}<span className="flex-1 h-px bg-[#E6E6EA]" />
                  </div>

                  {/* Video link */}
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[13px] font-bold" htmlFor="mat-video">{t.videoLabel}</label>
                    <input
                      id="mat-video"
                      value={videoUrl}
                      onChange={(e) => setVideoUrl(e.target.value)}
                      placeholder="https://youtube.com/…"
                      className={`h-11 border-2 rounded-[10px] px-3 font-mono text-sm focus:outline-none transition ${
                        videoErr
                          ? 'border-red-400 bg-red-50 text-red-700'
                          : 'border-[#C7C7CF] text-[#1F2937] focus:border-[#0D47A1]'
                      }`}
                    />
                    {videoErr && (
                      <span className="text-[13px] font-semibold text-red-600">{t.videoErr}</span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={handlePublishMaterial}
                    disabled={matPublishing || !matTitle.trim() || videoErr || (!pdfFile && !videoUrl)}
                    className="h-12 rounded-xl border-0 bg-[#0D47A1] text-white font-bold text-[15px] cursor-pointer hover:bg-[#0a3880] transition flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="flex-none">
                      <path d="M22 2 11 13 M22 2l-7 20-4-9-9-4z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    {matPublishing ? t.publishing : t.publishBtn}
                  </button>
                </section>

                {/* Materials list */}
                <section aria-labelledby="list-h" className="flex-[2_1_480px] min-w-0 bg-white border border-[#E6E6EA] rounded-[18px] overflow-hidden">
                  <h2 id="list-h" className="m-0 px-6 py-5 text-[19px] font-extrabold border-b border-[#ECECF0]">
                    {t.published}
                  </h2>
                  {matsLoading ? (
                    <div className="px-6"><Spinner label={t.loading} /></div>
                  ) : materials.length === 0 ? (
                    <p className="px-6 py-5 text-[14px] text-[#5F6368] m-0">{t.noMat}</p>
                  ) : (
                    materials.map((m) => {
                      const kind = (m.type ?? m.kind ?? '').toUpperCase()
                      const isPDF = kind === 'PDF'
                      return (
                        <div key={m.id} className="flex flex-wrap items-center gap-3 px-6 py-4 border-b border-[#F2F2F5] last:border-0">
                          <span className={`flex-none font-mono text-[12px] font-semibold px-2 py-1.5 rounded-md min-w-[44px] text-center ${
                            isPDF ? 'bg-[#FDE7E5] text-[#8A1C12]' : 'bg-[#F1F1F4] text-[#1F2937]'
                          }`}>
                            {isPDF ? 'PDF' : kind === 'VIDEO' ? 'Video' : kind}
                          </span>
                          <div className="flex-1 min-w-[200px] flex flex-col gap-0.5">
                            <span className="font-bold text-[15px]">{m.title}</span>
                            <span className="text-[13px] text-[#5F6368]">
                              {[m.file_size_label, fmtDate(m.created_at, lang)].filter(Boolean).join(' · ')}
                            </span>
                          </div>
                          <button
                            type="button"
                            aria-label={`${t.more}: ${m.title}`}
                            onClick={() => handleDeleteMaterial(m.id)}
                            className="w-11 h-11 rounded-[10px] border border-[#E6E6EA] bg-white cursor-pointer flex items-center justify-center hover:bg-[#FDE7E5] hover:border-[#B42318] hover:text-[#B42318] transition text-[#5F6368]"
                          >
                            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                              <path d="M3 6h18 M19 6l-1 14H6L5 6 M10 11v6 M14 11v6 M9 6V4h6v2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                          </button>
                        </div>
                      )
                    })
                  )}
                </section>
              </div>
            )}

            {/* ── Tab: CBT Exams ─────────────────────────────────────────── */}
            {tab === 'exam' && (
              <div className="flex flex-wrap gap-5 items-start">
                {/* Exam list */}
                <section aria-labelledby="ex-h" className="flex-1 min-w-[280px] bg-white border border-[#E6E6EA] rounded-[18px] overflow-hidden">
                  <div className="px-6 py-5 flex items-center justify-between gap-2 border-b border-[#ECECF0]">
                    <h2 id="ex-h" className="m-0 text-[19px] font-extrabold">{t.examsTitle}</h2>
                    <button
                      type="button"
                      onClick={() => { setSelExamId(null); setExamForm({ title: '', exam_type: 'exam', week_number: '', duration_minutes: 45, opens_at: '', closes_at: '', max_attempts: 1, grading_method: 'highest', count_toward_grade: true }); setExamError(''); setExamSuccess(''); setShowNewExam(true) }}
                      className="h-11 px-4 rounded-[10px] border-0 bg-[#0D47A1] text-white font-bold text-sm cursor-pointer flex items-center gap-1.5 hover:bg-[#0a3880] transition"
                    >
                      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="flex-none">
                        <path d="M12 5v14 M5 12h14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      {t.newExam}
                    </button>
                  </div>
                  {examsLoading ? (
                    <div className="px-6"><Spinner label={t.loading} /></div>
                  ) : exams.length === 0 ? (
                    <p className="px-6 py-5 text-[14px] text-[#5F6368] m-0">{t.noExam}</p>
                  ) : (
                    exams.map((e) => {
                      const status = e.status ?? 'draft'
                      const isQuiz = (e.exam_type ?? 'exam') === 'quiz'
                      return (
                        <div
                          key={e.id}
                          onClick={() => { setSelExamId(e.id); setShowNewExam(false) }}
                          className={`flex flex-wrap items-center gap-3 px-6 py-4 border-b border-[#F2F2F5] last:border-0 cursor-pointer hover:bg-[#F3F6FA] transition ${selExamId === e.id ? 'bg-[#EEF4FF]' : ''}`}
                        >
                          <div className="flex-1 min-w-[160px] flex flex-col gap-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded-md ${isQuiz ? 'bg-[#CCFBF1] text-[#0F766E]' : 'bg-[#DBEAFE] text-[#1D4ED8]'}`}>
                                {isQuiz ? 'Quiz' : (lang === 'id' ? 'Ujian' : 'Exam')}
                              </span>
                              {e.week_number && (
                                <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[#F3F4F6] text-[#4B5563]">
                                  {lang === 'id' ? `Minggu ${String(e.week_number).padStart(2, '0')}` : `Week #${e.week_number}`}
                                </span>
                              )}
                              <span className="font-bold text-[15px]">{e.title}</span>
                            </div>
                            <span className="text-[13px] text-[#5F6368]">
                              {[
                                e.question_count != null && `${e.question_count} ${lang === 'id' ? 'soal' : 'questions'}`,
                                e.duration_minutes && `${e.duration_minutes} ${lang === 'id' ? 'menit' : 'min'}`,
                                isQuiz && e.max_attempts && `${e.max_attempts}x ${lang === 'id' ? 'percobaan' : 'attempts'}`,
                                e.opens_at && fmtDate(e.opens_at, lang),
                              ].filter(Boolean).join(' · ')}
                            </span>
                          </div>
                          <span className={`flex-none text-[12px] font-bold px-2.5 py-1.5 rounded-full ${STATUS_STYLE[status] ?? STATUS_STYLE.draft}`}>
                            {t.statusLabels[status] ?? status}
                          </span>
                        </div>
                      )
                    })
                  )}
                </section>

                {/* Exam editor */}
                {(selExamId || showNewExam) && (
                  <section aria-labelledby="ed-h" className="flex-[2_1_480px] min-w-0 bg-white border border-[#E6E6EA] rounded-[18px] p-6 flex flex-col gap-4">
                    <h2 id="ed-h" className="m-0 text-[19px] font-extrabold">
                      {selExam ? selExam.title : t.newExam}
                    </h2>

                    {/* Publish readiness */}
                    {selExam && (
                      <div role="status" className={`px-3.5 py-3 rounded-[10px] text-sm leading-relaxed ${
                        canPublish
                          ? 'bg-[#E6F4EA] text-[#1E6B3A]'
                          : 'bg-[#FCEFC9] text-[#4A3A12]'
                      }`}>
                        {canPublish ? t.cantPublishOk : (
                          <><strong>{t.cantPublish}</strong> {lang === 'id' ? 'Belum ada soal yang ditambahkan.' : 'No questions added yet.'}</>
                        )}
                      </div>
                    )}

                    {/* Exam form fields */}
                    <div className="grid grid-cols-1 sm:grid-cols-[1fr_130px_155px] gap-3">
                      <div className="flex flex-col gap-1.5">
                        <label className="text-[13px] font-bold" htmlFor="exam-title">{t.examTitleLbl}</label>
                        <input
                          id="exam-title"
                          value={examForm.title}
                          onChange={setEF('title')}
                          placeholder={t.examTitlePh}
                          className="h-11 border border-[#C7C7CF] rounded-[10px] px-3 text-sm text-[#1F2937] focus:outline-none focus:border-[#0D47A1] transition"
                        />
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <label className="text-[13px] font-bold" htmlFor="exam-type">{lang === 'id' ? 'Tipe' : 'Type'}</label>
                        <select
                          id="exam-type"
                          value={examForm.exam_type}
                          onChange={(e) => {
                            const val = e.target.value
                            setExamForm((f) => ({
                              ...f,
                              exam_type: val,
                              max_attempts: val === 'quiz' ? Math.max(2, Number(f.max_attempts || 3)) : 1,
                            }))
                          }}
                          className="h-11 border border-[#C7C7CF] rounded-[10px] px-2.5 text-sm text-[#1F2937] bg-white focus:outline-none focus:border-[#0D47A1] transition"
                        >
                          <option value="exam">{lang === 'id' ? 'Ujian' : 'Exam'}</option>
                          <option value="quiz">Quiz</option>
                        </select>
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <label className="text-[13px] font-bold" htmlFor="exam-week">{lang === 'id' ? 'Minggu Ke-' : 'Week #'}</label>
                        <select
                          id="exam-week"
                          value={examForm.week_number}
                          onChange={setEF('week_number')}
                          className="h-11 border border-[#C7C7CF] rounded-[10px] px-2.5 text-sm text-[#1F2937] bg-white focus:outline-none focus:border-[#0D47A1] transition"
                        >
                          <option value="">{lang === 'id' ? 'Umum' : 'General'}</option>
                          {Array.from({ length: 16 }, (_, i) => i + 1).map((w) => (
                            <option key={w} value={w}>{lang === 'id' ? `Minggu Ke-${String(w).padStart(2, '0')}` : `Week #${w}`}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-[repeat(auto-fit,minmax(140px,1fr))] gap-3">
                      <div className="flex flex-col gap-1.5">
                        <label className="text-[13px] font-bold" htmlFor="exam-dur">{t.durationLbl}</label>
                        <input
                          id="exam-dur"
                          type="number"
                          min={1}
                          value={examForm.duration_minutes}
                          onChange={setEF('duration_minutes')}
                          className="h-11 border border-[#C7C7CF] rounded-[10px] px-2.5 font-mono text-sm text-[#1F2937] focus:outline-none focus:border-[#0D47A1] transition"
                        />
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <label className="text-[13px] font-bold" htmlFor="exam-opens">{t.opensLbl}</label>
                        <input
                          id="exam-opens"
                          type="datetime-local"
                          value={examForm.opens_at}
                          onChange={setEF('opens_at')}
                          className="h-11 border border-[#C7C7CF] rounded-[10px] px-2.5 font-mono text-sm text-[#1F2937] focus:outline-none focus:border-[#0D47A1] transition"
                        />
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <label className="text-[13px] font-bold" htmlFor="exam-closes">{t.closesLbl}</label>
                        <input
                          id="exam-closes"
                          type="datetime-local"
                          value={examForm.closes_at}
                          onChange={setEF('closes_at')}
                          className="h-11 border border-[#C7C7CF] rounded-[10px] px-2.5 font-mono text-sm text-[#1F2937] focus:outline-none focus:border-[#0D47A1] transition"
                        />
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <label className="text-[13px] font-bold" htmlFor="exam-att">{t.maxAttemptsLbl}</label>
                        <input
                          id="exam-att"
                          type="number"
                          min={1}
                          max={10}
                          disabled={examForm.exam_type !== 'quiz'}
                          value={examForm.exam_type === 'quiz' ? examForm.max_attempts : 1}
                          onChange={setEF('max_attempts')}
                          className="h-11 border border-[#C7C7CF] rounded-[10px] px-2.5 font-mono text-sm text-[#1F2937] disabled:bg-[#F3F4F6] disabled:text-[#9CA3AF] focus:outline-none focus:border-[#0D47A1] transition"
                        />
                      </div>
                    </div>

                    {examForm.exam_type === 'quiz' && (
                      <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-3 items-center bg-[#F8FAFC] border border-[#E2E8F0] rounded-[12px] p-3.5">
                        <div className="flex flex-col gap-1.5">
                          <label className="text-[13px] font-bold" htmlFor="exam-grading">{lang === 'id' ? 'Metode Penilaian' : 'Grading method'}</label>
                          <select
                            id="exam-grading"
                            value={examForm.grading_method}
                            onChange={setEF('grading_method')}
                            className="h-10 border border-[#C7C7CF] rounded-[10px] px-2.5 text-sm text-[#1F2937] bg-white focus:outline-none focus:border-[#0D47A1] transition"
                          >
                            <option value="highest">{lang === 'id' ? 'Nilai Tertinggi (Highest grade)' : 'Highest grade'}</option>
                            <option value="average">{lang === 'id' ? 'Rata-rata (Average grade)' : 'Average grade'}</option>
                            <option value="first">{lang === 'id' ? 'Percobaan Pertama (First attempt)' : 'First attempt'}</option>
                            <option value="last">{lang === 'id' ? 'Percobaan Terakhir (Last attempt)' : 'Last attempt'}</option>
                          </select>
                        </div>
                        <label className="inline-flex items-center gap-2 text-sm font-semibold text-[#374151] cursor-pointer select-none pt-5">
                          <input
                            type="checkbox"
                            checked={Boolean(examForm.count_toward_grade)}
                            onChange={(e) => setExamForm((f) => ({ ...f, count_toward_grade: e.target.checked }))}
                            className="w-4 h-4 accent-[#0D47A1]"
                          />
                          {lang === 'id' ? 'Nilai quiz masuk ke rekap nilai siswa' : 'Count quiz score toward student grades'}
                        </label>
                      </div>
                    )}

                    {examError && (
                      <div role="alert" className="px-3.5 py-2.5 rounded-[10px] bg-red-50 border border-red-200 text-red-700 text-sm font-semibold">
                        {translateNotif(examError, lang)}
                      </div>
                    )}

                    {examSuccess && (
                      <div role="status" className="px-3.5 py-2.5 rounded-[10px] bg-[#E6F4EA] text-[#1E6B3A] text-sm font-bold">
                        {translateNotif(examSuccess, lang)}
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2.5 justify-end">
                      <button
                        type="button"
                        onClick={handleSaveDraft}
                        disabled={examSaving || !examForm.title.trim()}
                        className="h-11 px-[18px] rounded-[10px] border border-[#1F2937] bg-white text-[#1F2937] font-bold text-sm cursor-pointer flex items-center gap-2 hover:bg-[#F3F6FA] transition disabled:opacity-60"
                      >
                        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="flex-none">
                          <path d="M5 3h11l5 5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z M7 3v5h8 M7 21v-7h10v7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                        {examSaving ? t.saving : t.saveDraft}
                      </button>
                      <button
                        type="button"
                        onClick={handlePublishExam}
                        disabled={!canPublish || examSaving}
                        className="h-11 px-[18px] rounded-[10px] border-0 font-bold text-sm cursor-pointer transition disabled:opacity-50 disabled:cursor-not-allowed bg-[#0D47A1] text-white hover:bg-[#0a3880]"
                      >
                        {t.publishExamBtn}
                      </button>
                    </div>

                    {/* Bank Soal / Question Editor */}
                    {selExamId && (
                      <div className="mt-2 pt-5 border-t border-[#E6E6EA] flex flex-col gap-4">
                        <div className="flex items-center justify-between">
                          <h3 className="m-0 text-[16px] font-extrabold text-[#111827]">
                            {lang === 'id' ? `Daftar Soal (${questions.length})` : `Questions (${questions.length})`}
                          </h3>
                        </div>

                        {qLoading ? (
                          <Spinner label={t.loading} />
                        ) : questions.length > 0 && (
                          <div className="flex flex-col gap-2.5">
                            {questions.map((q, idx) => (
                              <div key={q.id} className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFB] p-3.5 flex flex-col gap-2">
                                <div className="flex items-start justify-between gap-2">
                                  <p className="m-0 text-sm font-bold text-[#111827]">{idx + 1}. {q.text}</p>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteQuestion(q.id)}
                                    className="text-xs font-bold text-red-600 hover:underline bg-transparent border-0 cursor-pointer flex-none"
                                  >
                                    {lang === 'id' ? 'Hapus' : 'Delete'}
                                  </button>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                                  {(q.options ?? []).map((opt) => (
                                    <div
                                      key={opt.id ?? opt.letter}
                                      className={`px-2.5 py-1.5 rounded-lg border ${
                                        opt.is_correct
                                          ? 'bg-[#E6F4EA] border-[#CEEAD6] text-[#1E6B3A] font-bold'
                                          : 'bg-white border-[#E5E7EB] text-[#4B5563]'
                                      }`}
                                    >
                                      <span className="font-mono font-bold mr-1.5">{opt.letter}.</span>
                                      {opt.text}
                                      {opt.is_correct && ' ✓'}
                                    </div>
                                  ))}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Form Tambah Soal */}
                        <div className="rounded-xl border border-[#DBEAFE] bg-[#F8FAFF] p-4 flex flex-col gap-3">
                          <h4 className="m-0 text-[14px] font-extrabold text-[#0D47A1]">
                            {lang === 'id' ? '+ Tambah Soal Pilihan Ganda' : '+ Add Multiple-Choice Question'}
                          </h4>
                          <div className="flex flex-col gap-1">
                            <label className="text-[12px] font-bold text-[#374151]" htmlFor="q-text">
                              {lang === 'id' ? 'Pertanyaan' : 'Question'}
                            </label>
                            <textarea
                              id="q-text"
                              rows={2}
                              value={qForm.text}
                              onChange={(e) => setQForm((f) => ({ ...f, text: e.target.value }))}
                              placeholder={lang === 'id' ? 'Tulis pertanyaan soal…' : 'Enter question text…'}
                              className="border border-[#C7C7CF] rounded-[10px] p-2.5 text-sm text-[#1F2937] bg-white focus:outline-none focus:border-[#0D47A1]"
                            />
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {['A', 'B', 'C', 'D'].map((letter) => (
                              <div key={letter} className="flex items-center gap-2">
                                <input
                                  type="radio"
                                  name="q-correct"
                                  aria-label={`Correct ${letter}`}
                                  checked={qForm.correct_letter === letter}
                                  onChange={() => setQForm((f) => ({ ...f, correct_letter: letter }))}
                                  className="w-4 h-4 accent-[#0D47A1] flex-none cursor-pointer"
                                />
                                <span className="font-mono text-xs font-bold w-4">{letter}.</span>
                                <input
                                  type="text"
                                  value={qForm[`opt${letter}`]}
                                  onChange={(e) => setQForm((f) => ({ ...f, [`opt${letter}`]: e.target.value }))}
                                  placeholder={lang === 'id' ? `Opsi ${letter}` : `Option ${letter}`}
                                  className="flex-1 h-9 border border-[#C7C7CF] rounded-lg px-2.5 text-sm bg-white focus:outline-none focus:border-[#0D47A1]"
                                />
                              </div>
                            ))}
                          </div>
                          {qError && (
                            <p className="m-0 text-xs font-semibold text-red-600">{qError}</p>
                          )}
                          <div className="flex justify-end">
                            <button
                              type="button"
                              onClick={handleAddQuestion}
                              disabled={qSaving}
                              className="h-10 px-4 rounded-[10px] bg-[#1565C0] text-white font-bold text-xs border-0 cursor-pointer hover:bg-[#0D47A1] disabled:opacity-60"
                            >
                              {qSaving ? t.saving : (lang === 'id' ? '+ Tambah Soal' : '+ Add Question')}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </section>
                )}
              </div>
            )}

            {/* ── Tab: Results & Students ────────────────────────────────── */}
            {tab === 'stu' && (
              <section aria-labelledby="st-h" className="bg-white border border-[#E6E6EA] rounded-[18px] overflow-hidden">
                <div className="px-6 py-5 flex flex-wrap items-center gap-3 border-b border-[#ECECF0]">
                  <h2 id="st-h" className="m-0 text-[19px] font-extrabold flex-1">{t.studentsTitle}</h2>
                  <label className="text-[13px] font-bold" htmlFor="res-filter">{t.examFilter}</label>
                  <select
                    id="res-filter"
                    value={filterExamId}
                    onChange={(e) => setFilterExamId(e.target.value)}
                    className="h-11 border border-[#C7C7CF] rounded-[10px] px-2.5 text-sm font-semibold text-[#1F2937] bg-white focus:outline-none focus:border-[#0D47A1]"
                  >
                    <option value="">{t.allExams}</option>
                    {exams.map((e) => (
                      <option key={e.id} value={e.id}>{e.title}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    disabled={exporting}
                    className="h-11 px-4 rounded-[10px] border border-[#1F2937] bg-white text-[#1F2937] font-bold text-sm cursor-pointer flex items-center gap-2 hover:bg-[#F3F6FA] transition disabled:opacity-60"
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="flex-none">
                      <path d="M12 3v12 M7 10l5 5 5-5 M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    {exporting ? t.exporting : t.exportCsv}
                  </button>
                </div>

                {exportError && (
                  <div role="alert" className="mx-6 mt-4 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-semibold">
                    {translateNotif(exportError, lang)}
                  </div>
                )}

                {resultsLoading ? (
                  <div className="px-6"><Spinner label={t.loading} /></div>
                ) : results.length === 0 ? (
                  <p className="px-6 py-6 text-[14px] text-[#5F6368] m-0">{t.noResults}</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[480px] border-collapse text-sm">
                      <thead>
                        <tr className="text-left text-[#5F6368] text-[12px] uppercase tracking-widest">
                          <th className="px-6 py-3 font-bold">{t.colName}</th>
                          <th className="px-3 py-3 font-bold">{t.colStatus}</th>
                          <th className="px-6 py-3 font-bold">{t.colScore}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {results.map((r) => {
                          const submitted = r.status === 'submitted'
                          return (
                            <tr key={r.id} className="border-t border-[#F2F2F5]">
                              <td className="px-6 py-3.5 font-semibold">{r.name}</td>
                              <td className="px-3 py-3.5">
                                <span className={`text-[12px] font-bold px-2.5 py-1 rounded-full ${
                                  submitted ? 'bg-[#E6F4EA] text-[#1E6B3A]' : 'bg-[#FDE7E5] text-[#8A1C12]'
                                }`}>
                                  {submitted ? t.sSubmitted : t.sNotTaken}
                                </span>
                              </td>
                              <td className="px-6 py-3.5 font-mono font-semibold">
                                {r.score != null ? r.score : '—'}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </TutorLayout>
  )
}
