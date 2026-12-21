import { useState, useEffect, useCallback, useRef } from 'react'
import { Link } from 'react-router-dom'
import TutorLayout from '../components/layout/TutorLayout'
import { useLang } from '../hooks/useLang'
import { translateNotif, extractApiError } from '../utils/i18n'
import { openProtectedMaterial } from '../utils/openMaterial'
import {
  getTutorClasses, getMaterials, publishMaterial, updateMaterial, deleteMaterial,
  getExams, createExam, updateExam, deleteExam, publishExam, toggleExamReview,
  getExamQuestions, addExamQuestion, deleteExamQuestion, importExamQuestions,
  getClassResults, getEssaySubmission, gradeEssaySubmission, resetStudentResult, exportResults,
} from '../services/tutorService'

const MAX_PDF_BYTES = 20 * 1024 * 1024 // 20 MB

// ── Text strings ──────────────────────────────────────────────────────────────
const TEXT = {
  en: {
    myClasses: 'My classes', noClasses: 'No classes assigned.',
    tabs: ['Materials', 'Quizzes & Exams', 'Weekly Plan', 'Grades & Students'],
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
    exportCsv: 'Export Excel', exporting: 'Exporting…',
    noResults: 'No results yet.',
    loading: 'Loading…', errorRetry: 'Retry',
  },
  id: {
    myClasses: 'Kelas saya', noClasses: 'Belum ada kelas.',
    tabs: ['Materi', 'Quiz & Ujian', 'Pertemuan Mingguan', 'Nilai & Siswa'],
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
    exportCsv: 'Ekspor Excel', exporting: 'Mengekspor…',
    noResults: 'Belum ada hasil.',
    loading: 'Memuat…', errorRetry: 'Coba lagi',
  },
}

const TABS = ['mat', 'exam', 'weeks', 'stu']
const TAB_ICONS = [
  'M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z',
  'M12 20h9 M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
  'M8 2v4 M16 2v4 M3 10h18 M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z',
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

function buildDocxBlob(lines) {
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
  const paragraphs = lines.map((line, idx) => {
    if (!line) return '<w:p/>'
    const t = esc(line)
    if (idx === 0) return `<w:p><w:r><w:rPr><w:b/><w:sz w:val="28"/></w:rPr><w:t>${t}</w:t></w:r></w:p>`
    if (idx === 1) return `<w:p><w:r><w:rPr><w:i/><w:color w:val="555555"/></w:rPr><w:t>${t}</w:t></w:r></w:p>`
    return `<w:p><w:r><w:t xml:space="preserve">${t}</w:t></w:r></w:p>`
  }).join('')

  const files = [
    {
      name: '[Content_Types].xml',
      data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    },
    {
      name: '_rels/.rels',
      data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    },
    {
      name: 'word/document.xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paragraphs}<w:sectPr/></w:body></w:document>`,
    },
  ]

  const crcTable = new Uint32Array(256)
  for (let i = 0; i < 256; i++) {
    let c = i
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1)
    crcTable[i] = c >>> 0
  }
  const crc32 = (bytes) => {
    let crc = 0xffffffff
    for (let i = 0; i < bytes.length; i++) crc = crcTable[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8)
    return (crc ^ 0xffffffff) >>> 0
  }

  const enc = new TextEncoder()
  const localParts = []
  const centralParts = []
  let offset = 0

  for (const f of files) {
    const nameBytes = enc.encode(f.name)
    const dataBytes = enc.encode(f.data)
    const crc = crc32(dataBytes)

    const lh = new Uint8Array(30 + nameBytes.length)
    const lv = new DataView(lh.buffer)
    lv.setUint32(0, 0x04034b50, true)
    lv.setUint16(4, 20, true)
    lv.setUint16(6, 0x0800, true)
    lv.setUint16(8, 0, true)
    lv.setUint32(14, crc, true)
    lv.setUint32(18, dataBytes.length, true)
    lv.setUint32(22, dataBytes.length, true)
    lv.setUint16(26, nameBytes.length, true)
    lh.set(nameBytes, 30)

    const ch = new Uint8Array(46 + nameBytes.length)
    const cv = new DataView(ch.buffer)
    cv.setUint32(0, 0x02014b50, true)
    cv.setUint16(4, 20, true)
    cv.setUint16(6, 20, true)
    cv.setUint16(8, 0x0800, true)
    cv.setUint16(10, 0, true)
    cv.setUint32(16, crc, true)
    cv.setUint32(20, dataBytes.length, true)
    cv.setUint32(24, dataBytes.length, true)
    cv.setUint16(28, nameBytes.length, true)
    cv.setUint32(42, offset, true)
    ch.set(nameBytes, 46)

    localParts.push(lh, dataBytes)
    centralParts.push(ch)
    offset += lh.length + dataBytes.length
  }

  const cdSize = centralParts.reduce((s, p) => s + p.length, 0)
  const eocd = new Uint8Array(22)
  const ev = new DataView(eocd.buffer)
  ev.setUint32(0, 0x06054b50, true)
  ev.setUint16(8, files.length, true)
  ev.setUint16(10, files.length, true)
  ev.setUint32(12, cdSize, true)
  ev.setUint32(16, offset, true)

  return new Blob([...localParts, ...centralParts, eocd], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  })
}

async function readZipEntryText(file, targetName) {
  const buf = new Uint8Array(await file.arrayBuffer())
  const view = new DataView(buf.buffer)
  let i = 0
  while (i + 30 < buf.length) {
    if (view.getUint32(i, true) !== 0x04034b50) break
    const flags = view.getUint16(i + 6, true)
    const method = view.getUint16(i + 8, true)
    const compSize = view.getUint32(i + 18, true)
    const nameLen = view.getUint16(i + 26, true)
    const extraLen = view.getUint16(i + 28, true)
    const name = new TextDecoder().decode(buf.slice(i + 30, i + 30 + nameLen))
    const dataStart = i + 30 + nameLen + extraLen
    // If data descriptor (bit 3) and compSize === 0, scan for next PK signature
    let actualCompSize = compSize
    if ((flags & 0x08) && actualCompSize === 0) {
      let j = dataStart
      while (j + 4 < buf.length && view.getUint32(j, true) !== 0x04034b50 && view.getUint32(j, true) !== 0x02014b50 && view.getUint32(j, true) !== 0x08074b50) j++
      actualCompSize = j - dataStart
    }
    const raw = buf.slice(dataStart, dataStart + actualCompSize)
    if (name === targetName) {
      if (method === 0) return new TextDecoder().decode(raw)
      if (method === 8 && typeof DecompressionStream !== 'undefined') {
        const ds = new DecompressionStream('deflate-raw')
        const stream = new Blob([raw]).stream().pipeThrough(ds)
        return await new Response(stream).text()
      }
      throw new Error('Unsupported ZIP compression method')
    }
    i = dataStart + actualCompSize
    if ((flags & 0x08) && compSize === 0 && view.getUint32(i, true) === 0x08074b50) i += 16
  }
  throw new Error(`${targetName} not found`)
}

function parseTextQuestionsClient(lines) {
  const questions = []
  let current = null
  const flush = () => {
    if (current && current.text && current.options.length >= 2) {
      if (!current.correct_letter || !current.options.some((o) => o.letter === current.correct_letter)) {
        current.correct_letter = current.options[0].letter
      }
      questions.push(current)
    }
    current = null
  }
  for (const rawLine of lines) {
    const line = String(rawLine || '').trim()
    if (!line) continue
    const ansMatch = line.match(/^(?:jawaban|kunci(?:\s+jawaban)?|answer)\s*[:=]\s*([A-Ea-e])\b/i)
    if (ansMatch) {
      if (current) current.correct_letter = ansMatch[1].toUpperCase()
      continue
    }
    const optMatch = line.match(/^(\*)?\s*([A-Ea-e])\s*[.)]\s*(.+)$/)
    if (optMatch) {
      if (!current) continue
      let starred = Boolean(optMatch[1])
      const letter = optMatch[2].toUpperCase()
      let optText = optMatch[3].trim()
      if (optText.endsWith('*')) {
        starred = true
        optText = optText.slice(0, -1).trim()
      }
      current.options.push({ letter, text: optText })
      if (starred) current.correct_letter = letter
      continue
    }
    const numMatch = line.match(/^\d+\s*[.)]\s*(.+)$/)
    if (current && (current.options.length > 0 || numMatch)) flush()
    const qText = numMatch ? numMatch[1].trim() : line
    if (!current) current = { text: qText, options: [], correct_letter: null }
    else current.text += ' ' + qText
  }
  flush()
  return questions
}

function parseCsvQuestionsClient(text) {
  const clean = text.replace(/^\uFEFF/, '')
  const rows = clean.split(/\r?\n/).filter((l) => l.trim() !== '')
  const delim = (rows[0] || '').split(';').length > (rows[0] || '').split(',').length ? ';' : ','
  const splitRow = (row) => {
    const out = []
    let cur = '', inQ = false
    for (let i = 0; i < row.length; i++) {
      const ch = row[i]
      if (ch === '"') { inQ = !inQ }
      else if (ch === delim && !inQ) { out.push(cur.trim()); cur = '' }
      else { cur += ch }
    }
    out.push(cur.trim())
    return out
  }
  const letters = ['A', 'B', 'C', 'D', 'E']
  const parsed = []
  rows.forEach((r, idx) => {
    const cols = splitRow(r)
    if (cols.length < 3) return
    const first = (cols[0] || '').toLowerCase()
    if (idx === 0 && (first.includes('pertanyaan') || first.includes('question') || first.includes('soal') || first === 'no')) return
    const offset = (/^\d+$/.test(cols[0]) && cols.length >= 5) ? 1 : 0
    const qText = (cols[offset] || '').trim()
    if (!qText) return
    let lastIdx = cols.length - 1
    while (lastIdx > offset && !cols[lastIdx]) lastIdx--
    let correct = 'A', optEnd = lastIdx
    const lastVal = (cols[lastIdx] || '').toUpperCase()
    if (letters.includes(lastVal) && (lastIdx - offset) >= 3) {
      correct = lastVal
      optEnd = lastIdx - 1
    }
    const options = []
    for (let i = offset + 1, li = 0; i <= optEnd && li < 5; i++, li++) {
      if (cols[i]) options.push({ letter: letters[li], text: cols[i] })
    }
    if (options.length >= 2) {
      if (!options.some((o) => o.letter === correct)) correct = options[0].letter
      parsed.push({ text: qText, options, correct_letter: correct })
    }
  })
  return parsed
}

async function parseQuestionsFileClient(file) {
  const ext = (file.name.split('.').pop() || '').toLowerCase()
  if (ext === 'docx') {
    const xmlStr = await readZipEntryText(file, 'word/document.xml')
    const doc = new DOMParser().parseFromString(xmlStr, 'application/xml')
    const ps = Array.from(doc.getElementsByTagName('w:p'))
    const lines = ps.map((p) =>
      Array.from(p.getElementsByTagName('w:t')).map((t) => t.textContent || '').join('').trim()
    ).filter(Boolean)
    return parseTextQuestionsClient(lines)
  }
  if (ext === 'csv') {
    return parseCsvQuestionsClient(await file.text())
  }
  if (ext === 'txt') {
    return parseTextQuestionsClient((await file.text()).split(/\r?\n/))
  }
  return null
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
  const [qMode, setQMode]         = useState('upload') // 'upload' | 'pilgan' | 'essay'
  const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']
  const [essayKey, setEssayKey]   = useState('')
  const [qForm, setQForm]         = useState({
    text: '',
    answer_mode: 'single', // 'single' | 'multi'
    options: ['', '', '', ''],
    correct_letters: ['A'],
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

  const ensureExamId = async () => {
    if (selExamId) return selExamId
    if (!selClassId) return null
    if (!examForm.title.trim()) {
      setQError(lang === 'id' ? 'Isi judul ujian terlebih dahulu sebelum menambah soal.' : 'Please enter the exam title before adding questions.')
      return null
    }
    const payload = {
      ...examForm,
      classroom_subject_id: selCsId || null,
      week_number: examForm.week_number ? Number(examForm.week_number) : null,
    }
    const r = await createExam(selClassId, payload)
    const newExam = r.data.data ?? r.data
    setSelExamId(newExam.id)
    setShowNewExam(false)
    setExamForm((f) => ({
      ...f,
      opens_at: toLocalInput(newExam.opens_at ?? newExam.start_time),
      closes_at: toLocalInput(newExam.closes_at ?? newExam.end_time),
    }))
    loadExams(selClassId, selCsId)
    return newExam.id
  }

  const handleAddQuestion = async () => {
    setQError('')

    if (!qForm.text.trim()) {
      setQError(lang === 'id' ? 'Pertanyaan wajib diisi.' : 'Question text is required.')
      return
    }

    if (qMode === 'essay') {
      setQSaving(true)
      try {
        const targetExamId = await ensureExamId()
        if (!targetExamId) return
        await addExamQuestion(targetExamId, {
          text: qForm.text.trim(),
          question_type: 'essay',
          essay_answer_key: essayKey.trim() || null,
        })
        setQForm((f) => ({ ...f, text: '' }))
        setEssayKey('')
        loadQuestions(targetExamId)
        loadExams(selClassId, selCsId)
      } catch (err) {
        const msg = extractApiError(err, '')
        if (err.response?.status === 422 && /options/i.test(msg)) {
          try {
            const targetExamId = selExamId || (await ensureExamId())
            if (!targetExamId) return
            await addExamQuestion(targetExamId, {
              text: `[ESSAY] ${qForm.text.trim()}`,
              options: [
                { letter: 'A', text: essayKey.trim() || '(Jawaban Essay)' },
                { letter: 'B', text: '-' },
              ],
              correct_letter: 'A',
            })
            setQForm((f) => ({ ...f, text: '' }))
            setEssayKey('')
            loadQuestions(targetExamId)
            loadExams(selClassId, selCsId)
            return
          } catch (err2) {
            setQError(extractApiError(err2, lang === 'id' ? 'Gagal menambah soal essay.' : 'Failed to add essay question.'))
            return
          }
        }
        setQError(extractApiError(err, lang === 'id' ? 'Gagal menambah soal essay.' : 'Failed to add essay question.'))
      } finally {
        setQSaving(false)
      }
      return
    }

    const rawFilled = (qForm.options ?? [])
      .map((txt, idx) => ({ origLetter: OPTION_LETTERS[idx], text: String(txt || '').trim() }))
      .filter((o) => o.text !== '')

    if (rawFilled.length < 2) {
      setQError(lang === 'id' ? 'Minimal 2 opsi jawaban harus diisi.' : 'At least 2 options are required.')
      return
    }

    const letterMap = {}
    const opts = rawFilled.map((o, idx) => {
      const newLetter = OPTION_LETTERS[idx]
      letterMap[o.origLetter] = newLetter
      return { letter: newLetter, text: o.text }
    })

    const mappedCorrect = (qForm.correct_letters ?? [])
      .map((l) => letterMap[l])
      .filter(Boolean)

    if (mappedCorrect.length === 0) {
      setQError(lang === 'id' ? 'Pilih minimal 1 kunci jawaban yang benar dari opsi yang terisi.' : 'Select at least 1 correct answer from filled options.')
      return
    }

    const qType = (qForm.answer_mode === 'multi' || mappedCorrect.length > 1) ? 'multiple_select' : 'multiple_choice'

    setQSaving(true)
    try {
      const targetExamId = await ensureExamId()
      if (!targetExamId) return
      await addExamQuestion(targetExamId, {
        text: qForm.text.trim(),
        question_type: qType,
        options: opts,
        correct_letter: mappedCorrect[0],
        correct_letters: mappedCorrect,
      })
      setQForm((f) => ({
        text: '',
        answer_mode: f.answer_mode,
        options: Array.from({ length: Math.max(2, f.options.length) }, () => ''),
        correct_letters: ['A'],
      }))
      loadQuestions(targetExamId)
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

  // ── Bulk Import Word / Excel ─────────────────────────────────────────────────
  const [importFile, setImportFile] = useState(null)
  const [importing, setImporting]   = useState(false)
  const [importMsg, setImportMsg]   = useState('')
  const importInputRef              = useRef(null)

  const handleImportQuestions = async () => {
    if (!importFile) return
    setQError('')
    setImportMsg('')
    setImporting(true)
    try {
      const targetExamId = await ensureExamId()
      if (!targetExamId) return
      const fd = new FormData()
      fd.append('file', importFile)
      const res = await importExamQuestions(targetExamId, fd)
      const cnt = res.data?.data?.imported_count ?? 0
      setImportMsg(res.data?.message || (lang === 'id' ? `Berhasil mengimpor ${cnt} soal.` : `Successfully imported ${cnt} questions.`))
      setImportFile(null)
      if (importInputRef.current) importInputRef.current.value = ''
      loadQuestions(targetExamId)
      loadExams(selClassId, selCsId)
    } catch (err) {
      const status = err.response?.status
      if (status === 404 || status === 405) {
        try {
          const targetExamId = selExamId || (await ensureExamId())
          if (!targetExamId) return
          const parsed = await parseQuestionsFileClient(importFile)
          if (parsed && parsed.length > 0) {
            for (const q of parsed) {
              await addExamQuestion(targetExamId, q)
            }
            setImportMsg(lang === 'id' ? `Berhasil mengimpor ${parsed.length} soal.` : `Successfully imported ${parsed.length} questions.`)
            setImportFile(null)
            if (importInputRef.current) importInputRef.current.value = ''
            loadQuestions(targetExamId)
            loadExams(selClassId, selCsId)
            return
          }
        } catch {
          // fallback error shown below
        }
      }
      setQError(extractApiError(err, lang === 'id' ? 'Gagal mengimpor soal dari file.' : 'Failed to import questions from file.'))
    } finally {
      setImporting(false)
    }
  }

  const handleDownloadCsvTemplate = () => {
    const csv = [
      'Pertanyaan,Opsi A,Opsi B,Opsi C,Opsi D,Kunci',
      '"Berapa hasil 2 + 3?","4","5","6","7","B"',
      '"Ibu kota Indonesia adalah?","Bandung","Jakarta","Surabaya","Medan","B"',
    ].join('\n')
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'template-soal-bims.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleDownloadWordTemplate = () => {
    const blob = buildDocxBlob([
      'TEMPLATE SOAL BIMS (WORD .DOCX)',
      'Petunjuk: Tulis soal bernomor (1., 2., ...), opsi A-D (atau E), lalu baris "Jawaban: <Huruf>" di bawah setiap soal.',
      '',
      '1. Berapa hasil dari 2 + 3?',
      'A. 4',
      'B. 5',
      'C. 6',
      'D. 7',
      'Jawaban: B',
      '',
      '2. Ibu kota negara Indonesia adalah?',
      'A. Bandung',
      'B. Jakarta',
      'C. Surabaya',
      'D. Medan',
      'Jawaban: B',
      '',
      '3. Planet terdekat dengan Matahari adalah?',
      'A. Merkurius',
      'B. Venus',
      'C. Bumi',
      'D. Mars',
      'Jawaban: A',
    ])
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'template-soal-bims.docx'
    a.click()
    URL.revokeObjectURL(url)
  }

  // ── Update minggu / judul untuk Materi / Quiz / Ujian ──────────────────────
  const [editMatId, setEditMatId]       = useState(null)
  const [editMatTitle, setEditMatTitle] = useState('')

  const handleSaveMaterialTitle = async (materialId) => {
    if (!editMatTitle.trim()) return
    try {
      await updateMaterial(materialId, { title: editMatTitle.trim() })
      setEditMatId(null)
      setEditMatTitle('')
      loadMaterials(selClassId, selCsId)
    } catch (err) {
      setMatError(extractApiError(err, lang === 'id' ? 'Gagal memperbarui judul materi.' : 'Failed to update material title.'))
    }
  }

  const handleDeleteExam = async (examId) => {
    if (!window.confirm(lang === 'id' ? 'Hapus ujian/quiz ini beserta seluruh soalnya?' : 'Delete this exam/quiz and all its questions?')) return
    try {
      await deleteExam(examId)
      if (selExamId === examId) {
        setSelExamId(null)
        setShowNewExam(false)
      }
      loadExams(selClassId, selCsId)
    } catch (err) {
      setExamError(extractApiError(err, lang === 'id' ? 'Gagal menghapus ujian.' : 'Failed to delete exam.'))
    }
  }

  const handleResetStudentResult = async (row) => {
    if (!row?.result_id) return
    const ok = window.confirm(
      lang === 'id'
        ? `Reset nilai & percobaan "${row.name}"? Siswa ini bisa mengerjakan ulang dan nilai siswa lain tidak berubah.`
        : `Reset score & attempts for "${row.name}"? This student can retake while other students' scores stay unchanged.`
    )
    if (!ok) return
    setExportError('')
    try {
      await resetStudentResult(row.result_id)
      loadResults(selClassId, filterExamId, selCsId)
    } catch (err) {
      setExportError(extractApiError(err, lang === 'id' ? 'Gagal mereset nilai siswa.' : 'Failed to reset student result.'))
    }
  }

  const handleUpdateMaterialWeek = async (materialId, weekVal) => {
    try {
      await updateMaterial(materialId, { week_number: weekVal ? Number(weekVal) : null })
      loadMaterials(selClassId, selCsId)
    } catch { /* ignore */ }
  }

  const handleUpdateExamWeek = async (examItem, weekVal) => {
    try {
      await updateExam(examItem.id, {
        title: examItem.title,
        exam_type: examItem.exam_type ?? 'exam',
        duration_minutes: examItem.duration_minutes,
        week_number: weekVal ? Number(weekVal) : null,
      })
      loadExams(selClassId, selCsId)
    } catch { /* ignore */ }
  }

  // ── Koreksi Essay Modal ──────────────────────────────────────────────────────
  const [gradeModal, setGradeModal]     = useState(null) // { result_id, student_name, exam_title, total_questions, mcq_correct, essay_questions: [] }
  const [gradeLoading, setGradeLoading] = useState(false)
  const [gradeSaving, setGradeSaving]   = useState(false)

  const openGradeModal = async (resultId) => {
    if (!resultId) return
    setGradeLoading(true)
    try {
      const r = await getEssaySubmission(resultId)
      const d = r.data?.data ?? r.data
      setGradeModal(d)
    } catch {
      setGradeModal(null)
    } finally {
      setGradeLoading(false)
    }
  }

  const toggleEssayCorrect = (qId, val) => {
    setGradeModal((m) => m ? ({
      ...m,
      essay_questions: m.essay_questions.map((eq) =>
        eq.question_id === qId ? { ...eq, is_correct: val } : eq
      ),
    }) : null)
  }

  const handleSaveEssayGrade = async () => {
    if (!gradeModal) return
    setGradeSaving(true)
    try {
      await gradeEssaySubmission(gradeModal.result_id, {
        grades: gradeModal.essay_questions.map((eq) => ({
          question_id: eq.question_id,
          is_correct: Boolean(eq.is_correct),
        })),
      })
      setGradeModal(null)
      if (selClassId) loadResults(selClassId, filterExamId, selCsId)
    } catch { /* ignore */ }
    finally { setGradeSaving(false) }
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
        const r = await updateExam(selExamId, payload)
        const updated = r.data?.data ?? r.data
        if (updated?.start_time || updated?.opens_at) {
          setExamForm((f) => ({
            ...f,
            opens_at: toLocalInput(updated.opens_at ?? updated.start_time),
            closes_at: toLocalInput(updated.closes_at ?? updated.end_time),
          }))
        }
      } else {
        const r = await createExam(selClassId, payload)
        const newExam = r.data.data ?? r.data
        setSelExamId(newExam.id)
        setExamForm((f) => ({
          ...f,
          opens_at: toLocalInput(newExam.opens_at ?? newExam.start_time),
          closes_at: toLocalInput(newExam.closes_at ?? newExam.end_time),
        }))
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
      loadExams(selClassId, selCsId)
    } catch (err) {
      setExamError(extractApiError(err, 'Gagal menerbitkan ujian.'))
    } finally {
      setExamSaving(false)
    }
  }

  const [togglingReviewId, setTogglingReviewId] = useState(null)
  const handleToggleReview = async (examItem) => {
    if (!examItem?.id) return
    setTogglingReviewId(examItem.id)
    setExamError('')
    setExamSuccess('')
    try {
      const res = await toggleExamReview(examItem.id)
      const nextVal = Boolean(res.data?.data?.allow_review)
      setExams((prev) => prev.map((x) => (x.id === examItem.id ? { ...x, allow_review: nextVal } : x)))
      setExamSuccess(res.data?.message || (nextVal ? 'Review jawaban diizinkan untuk siswa.' : 'Review jawaban ditutup.'))
    } catch (err) {
      setExamError(extractApiError(err, 'Gagal mengubah izin review siswa.'))
    } finally {
      setTogglingReviewId(null)
    }
  }

  const isPublished = selExam?.status === 'published' || selExam?.status === 'closed'
  const canPublish = selExam?.status === 'draft' && (selExam?.question_count > 0 || questions.length > 0)

  // ── Results ──────────────────────────────────────────────────────────────────
  const [results, setResults]           = useState([])
  const [resultsLoading, setResultsLoading] = useState(false)
  const [filterExamId, setFilterExamId] = useState('')
  const [exporting, setExporting]       = useState(false)
  const [exportError, setExportError]   = useState('')

  const loadResults = useCallback((classId, examId, csId) => {
    if (!classId) return
    setResultsLoading(true)
    getClassResults(classId, examId || undefined, csId || undefined)
      .then((r) => setResults(r.data.data ?? r.data ?? []))
      .catch(() => setResults([]))
      .finally(() => setResultsLoading(false))
  }, [])

  useEffect(() => {
    if (tab === 'stu' && selClassId) loadResults(selClassId, filterExamId, selCsId)
  // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, selClassId, filterExamId, selCsId, loadResults])

  const handleExportCsv = async () => {
    if (!selClassId) return
    setExporting(true)
    setExportError('')
    try {
      const res = await exportResults(selClassId, filterExamId || undefined, selCsId || undefined)
      const blob = res.data instanceof Blob
        ? res.data
        : new Blob([res.data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
      if (blob.type && blob.type.includes('json')) {
        const text = await blob.text()
        try {
          const errJson = JSON.parse(text)
          throw new Error(errJson.message || 'Gagal mengekspor file Excel.')
        } catch (parseErr) {
          throw new Error(parseErr.message || 'Gagal mengekspor file Excel.')
        }
      }
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `rekap-nilai-kelas-${selClassId}.xlsx`
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1500)
    } catch (err) {
      setExportError(extractApiError(err, err?.message || 'Gagal mengekspor data Excel.'))
    } finally {
      setExporting(false)
    }
  }

  const handleSelectClass = (c) => {
    setSelClassId(c.id)
    setSelCsId(c.subjects?.[0]?.cs_id ?? null)
    setSelExamId(null)
    setShowNewExam(false)
    setMatError('')
    setMatSuccess('')
  }

  return (
    <TutorLayout
      lang={lang}
      setLang={setLang}
      classes={classes}
      selClassId={selClassId}
      onSelectClass={handleSelectClass}
    >
      <div className="p-4 sm:p-6 flex flex-col gap-5 max-w-[1280px] mx-auto">

        {/* ── Class loading / empty / workspace ─────────────────────────── */}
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
            {/* Unified Class Header Card */}
            {selClass && (
              <div className="bg-white border border-[#E6E6EA] rounded-[18px] p-5 sm:p-6 flex flex-col gap-4 shadow-[0_2px_12px_rgba(13,71,161,0.03)]">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex flex-col gap-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#5F6368]">
                      <span>{lang === 'id' ? 'Kelas Saya' : 'My Classes'}</span>
                      <span>/</span>
                      <span className="text-[#0D47A1] font-bold">{selClass.name}</span>
                    </div>

                    <h1 className="m-0 text-[26px] sm:text-[30px] font-extrabold tracking-[-0.02em] text-[#1F2937]">
                      {selSubject ? `${selSubject.subject_name} · ${selClass.name}` : (selClass.subject ? `${selClass.subject} · ${selClass.name}` : selClass.name)}
                    </h1>

                    <div className="flex flex-wrap items-center gap-2 text-[13px] text-[#4A4A55]">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F3F6FA] font-semibold">
                        <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                        {selSubject?.student_count ?? selClass.student_count ?? 0} {lang === 'id' ? 'siswa' : 'students'}
                      </span>
                      {selClass.schedule_label && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EEF4FF] text-[#0D47A1] font-semibold">
                          <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
                            <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="2" />
                            <path d="M12 6v6l4 2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                          </svg>
                          {selClass.schedule_label}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Quick shortcut to Zoom Live Class */}
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to="/tutor/live"
                      className="h-10 px-4 rounded-xl bg-[#0D47A1] text-white font-bold text-sm no-underline inline-flex items-center gap-2 hover:bg-[#0a3880] transition shadow-sm"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M15 10l4.553-2.276A1 1 0 0 1 21 8.618v6.764a1 1 0 0 1-1.447.894L15 14v-4z M3 6h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      {lang === 'id' ? 'Kelas Online (Zoom)' : 'Live Class (Zoom)'}
                    </Link>
                  </div>
                </div>

                {/* Mobile class switcher */}
                {classes.length > 1 && (
                  <div className="md:hidden flex flex-wrap items-center gap-2 pt-2 border-t border-[#F2F2F5]">
                    <label htmlFor="mobile-class-sel" className="text-[12px] font-bold text-[#6B7280] uppercase tracking-wide">
                      {lang === 'id' ? 'Kelas:' : 'Class:'}
                    </label>
                    <select
                      id="mobile-class-sel"
                      value={selClassId || ''}
                      onChange={(e) => {
                        const found = classes.find((c) => String(c.id) === e.target.value)
                        if (found) handleSelectClass(found)
                      }}
                      className="h-9 px-3 rounded-lg border border-[#D1D5DB] bg-white text-sm font-bold text-[#1F2937]"
                    >
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Subject selector + Quick jump stats */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#F2F2F5]">
                  {Array.isArray(selClass.subjects) && selClass.subjects.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-2">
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
                              ? 'bg-[#0D47A1] text-white border-[#0D47A1]'
                              : 'bg-white text-[#374151] border-[#D1D5DB] hover:border-[#0D47A1]'
                          }`}
                        >
                          {s.subject_name}
                        </button>
                      ))}
                    </div>
                  ) : <div />}

                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => setTab('mat')}
                      className="px-3 py-1.5 rounded-lg bg-[#F8FAFC] border border-[#E6E6EA] text-[#1F2937] hover:border-[#0D47A1] cursor-pointer transition"
                    >
                      {materials.length} {lang === 'id' ? 'Materi' : 'Materials'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('exam')}
                      className="px-3 py-1.5 rounded-lg bg-[#F8FAFC] border border-[#E6E6EA] text-[#1F2937] hover:border-[#0D47A1] cursor-pointer transition"
                    >
                      {exams.length} {lang === 'id' ? 'Quiz & Ujian' : 'Quizzes & Exams'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('stu')}
                      className="px-3 py-1.5 rounded-lg bg-[#F8FAFC] border border-[#E6E6EA] text-[#1F2937] hover:border-[#0D47A1] cursor-pointer transition"
                    >
                      {lang === 'id' ? 'Lihat Nilai & Ekspor →' : 'Grades & Export →'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ── Tabs ──────────────────────────────────────────────────── */}
            <div role="tablist" aria-label="Class sections" className="bg-white border border-[#E6E6EA] rounded-2xl p-1.5 flex flex-wrap gap-1">
              {t.tabs.map((label, i) => {
                const id = TABS[i]
                const active = tab === id
                const badgeCount = id === 'mat' ? materials.length : (id === 'exam' ? exams.length : null)
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setTab(id)}
                    className={`h-10 px-4 rounded-xl border-0 font-['Plus_Jakarta_Sans',sans-serif] text-[14px] cursor-pointer flex items-center gap-2 transition ${
                      active
                        ? 'bg-[#EEF4FF] text-[#0D47A1] font-extrabold shadow-xs'
                        : 'bg-transparent text-[#5F6368] font-semibold hover:bg-[#F3F6FA] hover:text-[#1F2937]'
                    }`}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" className="flex-none">
                      <path d={TAB_ICONS[i]} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <span>{label}</span>
                    {badgeCount !== null && (
                      <span className={`text-[11px] font-mono px-1.5 py-0.5 rounded-md ${
                        active ? 'bg-[#0D47A1] text-white' : 'bg-[#F3F4F6] text-[#6B7280]'
                      }`}>
                        {badgeCount}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>

            {/* ── Tab: Materials ─────────────────────────────────────────── */}
            {tab === 'mat' && (
              <div className="grid grid-cols-1 lg:grid-cols-[minmax(320px,390px)_1fr] gap-5 items-start">
                {/* Upload form */}
                <section aria-labelledby="pub-h" className="min-w-0 w-full bg-white border border-[#E6E6EA] rounded-[18px] p-5 sm:p-6 flex flex-col gap-4">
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

                  <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_150px] gap-3">
                    <div className="flex flex-col gap-1.5 min-w-0">
                      <label className="text-[13px] font-bold" htmlFor="mat-title">{t.fTitle}</label>
                      <input
                        id="mat-title"
                        value={matTitle}
                        onChange={(e) => setMatTitle(e.target.value)}
                        placeholder={t.titlePh}
                        className="w-full min-w-0 h-11 border border-[#C7C7CF] rounded-[10px] px-3 text-sm text-[#1F2937] focus:outline-none focus:border-[#0D47A1] transition"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5 min-w-0">
                      <label className="text-[13px] font-bold" htmlFor="mat-week">{lang === 'id' ? 'Minggu Ke-' : 'Week #'}</label>
                      <select
                        id="mat-week"
                        value={matWeek}
                        onChange={(e) => setMatWeek(e.target.value)}
                        className="w-full min-w-0 h-11 border border-[#C7C7CF] rounded-[10px] px-2.5 text-sm text-[#1F2937] bg-white focus:outline-none focus:border-[#0D47A1] transition"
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
                            {editMatId === m.id ? (
                              <div className="flex items-center gap-2">
                                <input
                                  value={editMatTitle}
                                  onChange={(e) => setEditMatTitle(e.target.value)}
                                  className="h-9 flex-1 border border-[#0D47A1] rounded-lg px-2.5 text-sm font-semibold text-[#1F2937] focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleSaveMaterialTitle(m.id)}
                                  className="h-9 px-3 rounded-lg bg-[#0D47A1] text-white text-xs font-bold border-0 cursor-pointer"
                                >
                                  {lang === 'id' ? 'Simpan' : 'Save'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditMatId(null)}
                                  className="h-9 px-2.5 rounded-lg bg-[#F3F4F6] text-[#374151] text-xs font-bold border-0 cursor-pointer"
                                >
                                  {lang === 'id' ? 'Batal' : 'Cancel'}
                                </button>
                              </div>
                            ) : (
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-bold text-[15px]">{m.title}</span>
                                {m.week_number && (
                                  <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[#EEF4FF] text-[#1565C0]">
                                    {lang === 'id' ? `Minggu ${String(m.week_number).padStart(2, '0')}` : `Week #${m.week_number}`}
                                  </span>
                                )}
                              </div>
                            )}
                            <span className="text-[13px] text-[#5F6368]">
                              {[m.file_size_label, fmtDate(m.created_at, lang)].filter(Boolean).join(' · ')}
                            </span>
                          </div>
                          <select
                            aria-label={`Week for ${m.title}`}
                            value={m.week_number ?? ''}
                            onChange={(e) => handleUpdateMaterialWeek(m.id, e.target.value)}
                            className="h-9 border border-[#E6E6EA] rounded-lg px-2 text-xs font-semibold text-[#374151] bg-white cursor-pointer"
                          >
                            <option value="">{lang === 'id' ? 'Umum' : 'General'}</option>
                            {Array.from({ length: 16 }, (_, i) => i + 1).map((w) => (
                              <option key={w} value={w}>{lang === 'id' ? `Minggu ${String(w).padStart(2, '0')}` : `Week #${w}`}</option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => { setEditMatId(m.id); setEditMatTitle(m.title) }}
                            className="h-9 px-3 rounded-lg border border-[#C7C7CF] bg-white text-[#1F2937] font-bold text-xs cursor-pointer hover:bg-[#F3F6FA] transition"
                          >
                            {lang === 'id' ? 'Edit' : 'Edit'}
                          </button>
                          <button
                            type="button"
                            onClick={() => openProtectedMaterial(m).catch((e) => setMatError(e.message))}
                            className="h-9 px-3 rounded-lg border border-[#0D47A1] bg-[#EEF4FF] text-[#0D47A1] font-bold text-xs cursor-pointer hover:bg-[#DCE9FF] transition flex items-center gap-1"
                            title={lang === 'id' ? 'Buka & cek materi' : 'Open & preview material'}
                          >
                            {lang === 'id' ? 'Buka' : 'Open'}
                          </button>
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
              <div className="grid grid-cols-1 lg:grid-cols-[minmax(280px,360px)_1fr] gap-5 items-start">
                {/* Exam list */}
                <section aria-labelledby="ex-h" className="min-w-0 w-full bg-white border border-[#E6E6EA] rounded-[18px] overflow-hidden">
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
                          <button
                            type="button"
                            onClick={(ev) => { ev.stopPropagation(); handleDeleteExam(e.id) }}
                            title={lang === 'id' ? 'Hapus ujian/quiz' : 'Delete exam/quiz'}
                            aria-label={`Delete ${e.title}`}
                            className="w-9 h-9 rounded-lg border border-[#E6E6EA] bg-white cursor-pointer flex items-center justify-center hover:bg-[#FDE7E5] hover:border-[#B42318] hover:text-[#B42318] transition text-[#5F6368]"
                          >
                            <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true">
                              <path d="M3 6h18 M19 6l-1 14H6L5 6 M10 11v6 M14 11v6 M9 6V4h6v2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                          </button>
                        </div>
                      )
                    })
                  )}
                </section>

                {/* Exam editor or friendly prompt */}
                {!selExamId && !showNewExam && (
                  <section className="flex-[2_1_480px] min-w-0 bg-white border border-[#E6E6EA] rounded-[18px] p-10 flex flex-col items-center justify-center text-center gap-3">
                    <span className="w-12 h-12 rounded-2xl bg-[#EEF4FF] text-[#0D47A1] flex items-center justify-center">
                      <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M12 20h9 M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </span>
                    <h3 className="m-0 text-[17px] font-extrabold text-[#1F2937]">
                      {lang === 'id' ? 'Kelola Quiz & Ujian di Sini' : 'Manage Quizzes & Exams Here'}
                    </h3>
                    <p className="m-0 text-sm text-[#5F6368] max-w-[380px]">
                      {exams.length > 0
                        ? (lang === 'id'
                          ? 'Pilih salah satu quiz atau ujian di panel sebelah kiri untuk mengedit soal dan menerbitkan ke siswa, atau buat baru.'
                          : 'Select an item on the left to edit questions and publish, or create a new one.')
                        : (lang === 'id'
                          ? 'Belum ada quiz atau ujian untuk kelas ini. Mulai dengan membuat yang pertama.'
                          : 'No quizzes or exams yet for this class. Start by creating your first one.')}
                    </p>
                    <button
                      type="button"
                      onClick={() => { setSelExamId(null); setExamForm({ title: '', exam_type: 'exam', week_number: '', duration_minutes: 45, opens_at: '', closes_at: '', max_attempts: 1, grading_method: 'highest', count_toward_grade: true }); setExamError(''); setExamSuccess(''); setShowNewExam(true) }}
                      className="mt-1 h-11 px-5 rounded-[10px] border-0 bg-[#0D47A1] text-white font-bold text-sm cursor-pointer inline-flex items-center gap-2 hover:bg-[#0a3880] transition"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M12 5v14 M5 12h14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      {t.newExam}
                    </button>
                  </section>
                )}

                {/* Exam editor */}
                {(selExamId || showNewExam) && (
                  <section aria-labelledby="ed-h" className="min-w-0 w-full bg-white border border-[#E6E6EA] rounded-[18px] p-5 sm:p-6 flex flex-col gap-4">
                    <h2 id="ed-h" className="m-0 text-[19px] font-extrabold">
                      {selExam ? selExam.title : t.newExam}
                    </h2>

                    {/* Publish readiness */}
                    {selExam && (
                      <div role="status" className={`px-3.5 py-3 rounded-[10px] text-sm leading-relaxed ${
                        isPublished || canPublish
                          ? 'bg-[#E6F4EA] text-[#1E6B3A]'
                          : 'bg-[#FCEFC9] text-[#4A3A12]'
                      }`}>
                        {isPublished
                          ? (lang === 'id' ? 'Sudah diterbitkan ke siswa.' : 'Published to students.')
                          : canPublish
                            ? t.cantPublishOk
                            : (<><strong>{t.cantPublish}</strong> {lang === 'id' ? 'Belum ada soal yang ditambahkan.' : 'No questions added yet.'}</>)}
                      </div>
                    )}

                    {/* Exam form fields */}
                    <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_130px_155px] gap-3">
                      <div className="flex flex-col gap-1.5 min-w-0">
                        <label className="text-[13px] font-bold" htmlFor="exam-title">{t.examTitleLbl}</label>
                        <input
                          id="exam-title"
                          value={examForm.title}
                          onChange={setEF('title')}
                          placeholder={t.examTitlePh}
                          className="w-full min-w-0 h-11 border border-[#C7C7CF] rounded-[10px] px-3 text-sm text-[#1F2937] focus:outline-none focus:border-[#0D47A1] transition"
                        />
                      </div>
                      <div className="flex flex-col gap-1.5 min-w-0">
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
                      {selExam && (
                        <button
                          type="button"
                          onClick={() => handleToggleReview(selExam)}
                          disabled={togglingReviewId === selExam.id}
                          className={`h-11 px-4 rounded-[10px] font-bold text-sm cursor-pointer flex items-center gap-2 transition disabled:opacity-60 border ${
                            selExam.allow_review
                              ? 'bg-[#E6F4EA] border-[#1E6B3A] text-[#1E6B3A] hover:bg-[#D1FAE5]'
                              : 'bg-white border-[#C7C7CF] text-[#374151] hover:border-[#0D47A1]'
                          }`}
                          title={lang === 'id' ? 'Persetujuan tutor untuk menampilkan review soal & jawaban di siswa' : 'Approve showing answer review to students'}
                        >
                          {selExam.allow_review
                            ? (lang === 'id' ? '✓ Review Siswa Diizinkan' : '✓ Student Review Allowed')
                            : (lang === 'id' ? 'Izinkan Review Siswa' : 'Allow Student Review')}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleSaveDraft}
                        disabled={examSaving || !examForm.title.trim()}
                        className="h-11 px-[18px] rounded-[10px] border border-[#1F2937] bg-white text-[#1F2937] font-bold text-sm cursor-pointer flex items-center gap-2 hover:bg-[#F3F6FA] transition disabled:opacity-60"
                      >
                        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="flex-none">
                          <path d="M5 3h11l5 5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z M7 3v5h8 M7 21v-7h10v7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                        {examSaving
                          ? t.saving
                          : isPublished
                            ? (lang === 'id' ? 'Simpan perubahan' : 'Save changes')
                            : t.saveDraft}
                      </button>
                      {!isPublished && (
                        <button
                          type="button"
                          onClick={handlePublishExam}
                          disabled={!canPublish || examSaving}
                          className="h-11 px-[18px] rounded-[10px] border-0 font-bold text-sm cursor-pointer transition disabled:opacity-50 disabled:cursor-not-allowed bg-[#0D47A1] text-white hover:bg-[#0a3880]"
                        >
                          {t.publishExamBtn}
                        </button>
                      )}
                    </div>

                    {/* Bank Soal / Question Editor */}
                    {(selExamId || showNewExam) && (
                      <div className="mt-2 pt-5 border-t border-[#E6E6EA] flex flex-col gap-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <h3 className="m-0 text-[16px] font-extrabold text-[#111827]">
                            {lang === 'id' ? `Daftar Soal (${questions.length})` : `Questions (${questions.length})`}
                          </h3>
                          {/* Option selector: Upload / Pilgan / Essay */}
                          <div className="inline-flex items-center gap-1 bg-[#F3F4F6] p-1 rounded-xl">
                            {[
                              ['upload', lang === 'id' ? 'Upload Word / Excel' : 'Upload File'],
                              ['pilgan', lang === 'id' ? 'Pilihan Ganda' : 'Multiple Choice'],
                              ['essay', 'Essay'],
                            ].map(([mode, label]) => (
                              <button
                                key={mode}
                                type="button"
                                onClick={() => { setQMode(mode); setQError(''); setImportMsg('') }}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold border-0 cursor-pointer transition ${
                                  qMode === mode
                                    ? 'bg-white text-[#0D47A1] shadow-sm'
                                    : 'bg-transparent text-[#6B7280] hover:text-[#111827]'
                                }`}
                              >
                                {label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Mode 1: Upload Word / Excel */}
                        {qMode === 'upload' && (
                          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 flex flex-col gap-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-[13px] font-extrabold text-[#111827]">
                                {lang === 'id' ? 'Import Soal Massal (Word .docx / Excel .xlsx / .csv)' : 'Bulk Import Questions (Word .docx / Excel .xlsx / .csv)'}
                              </span>
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  onClick={handleDownloadWordTemplate}
                                  className="text-xs font-bold text-[#0F766E] bg-[#CCFBF1] hover:opacity-90 px-3 py-1.5 rounded-lg border-0 cursor-pointer"
                                >
                                  {lang === 'id' ? 'Unduh Template Word (.docx)' : 'Download Word Template (.docx)'}
                                </button>
                                <button
                                  type="button"
                                  onClick={handleDownloadCsvTemplate}
                                  className="text-xs font-bold text-[#1565C0] bg-[#EEF4FF] hover:bg-[#DBEAFE] px-3 py-1.5 rounded-lg border-0 cursor-pointer"
                                >
                                  {lang === 'id' ? 'Unduh Template Excel/CSV' : 'Download Excel/CSV Template'}
                                </button>
                              </div>
                            </div>
                            <p className="m-0 text-[12px] text-[#64748B] leading-relaxed">
                              {lang === 'id'
                                ? 'Format Word (.docx): baris soal, lalu A. ..., B. ..., C. ..., D. ..., lalu "Jawaban: B". Format Excel/CSV: kolom Pertanyaan | Opsi A | Opsi B | Opsi C | Opsi D | Kunci.'
                                : 'Word (.docx): question line, A. ..., B. ..., C. ..., D. ..., then "Answer: B". Excel/CSV: Question | Option A | Option B | Option C | Option D | Key.'}
                            </p>
                            <div className="flex flex-wrap items-center gap-2.5">
                              <input
                                ref={importInputRef}
                                type="file"
                                accept=".docx,.xlsx,.csv,.txt"
                                onChange={(e) => { setImportFile(e.target.files?.[0] ?? null); setImportMsg(''); setQError('') }}
                                className="text-xs text-[#374151] file:mr-2.5 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-[#D1D5DB] file:text-xs file:font-bold file:bg-white file:text-[#111827] hover:file:bg-[#F3F4F6]"
                              />
                              <button
                                type="button"
                                onClick={handleImportQuestions}
                                disabled={!importFile || importing}
                                className="h-9 px-4 rounded-lg bg-[#0D47A1] text-white font-bold text-xs border-0 cursor-pointer hover:bg-[#0a3880] disabled:opacity-50"
                              >
                                {importing ? t.saving : (lang === 'id' ? 'Import Soal' : 'Import Questions')}
                              </button>
                            </div>
                            {importMsg && (
                              <p className="m-0 text-xs font-bold text-[#1E6B3A]">{importMsg}</p>
                            )}
                            {qError && (
                              <p className="m-0 text-xs font-semibold text-red-600">{qError}</p>
                            )}
                          </div>
                        )}

                        {/* Mode 2: Pilihan Ganda (Dinamis 2–8 opsi, 1 jawaban atau lebih dari 1) */}
                        {qMode === 'pilgan' && (
                          <div className="rounded-xl border border-[#DBEAFE] bg-[#F8FAFF] p-4 flex flex-col gap-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <h4 className="m-0 text-[14px] font-extrabold text-[#0D47A1]">
                                {lang === 'id' ? '+ Tambah Soal Pilihan Ganda' : '+ Add Multiple-Choice Question'}
                              </h4>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setQForm((f) => ({ ...f, answer_mode: 'single', correct_letters: [f.correct_letters[0] || 'A'] }))}
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                                    qForm.answer_mode === 'single'
                                      ? 'bg-[#0D47A1] border-[#0D47A1] text-white'
                                      : 'bg-white border-[#C7C7CF] text-[#4B5563]'
                                  }`}
                                >
                                  {lang === 'id' ? '1 Jawaban Benar' : 'Single Choice'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setQForm((f) => ({ ...f, answer_mode: 'multi' }))}
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                                    qForm.answer_mode === 'multi'
                                      ? 'bg-[#6D28D9] border-[#6D28D9] text-white'
                                      : 'bg-white border-[#C7C7CF] text-[#4B5563]'
                                  }`}
                                >
                                  {lang === 'id' ? 'Jawaban > 1 (Centang)' : 'Multiple Select'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setQForm((f) => ({
                                    ...f,
                                    answer_mode: 'single',
                                    options: [lang === 'id' ? 'Benar' : 'True', lang === 'id' ? 'Salah' : 'False'],
                                    correct_letters: ['A'],
                                  }))}
                                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold border border-[#C7C7CF] bg-white text-[#374151] cursor-pointer hover:border-[#0D47A1]"
                                >
                                  {lang === 'id' ? 'Preset Benar / Salah' : 'True / False'}
                                </button>
                              </div>
                            </div>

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

                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-semibold text-[#4B5563]">
                                {qForm.answer_mode === 'multi'
                                  ? (lang === 'id' ? 'Centang semua kunci jawaban yang benar (bisa lebih dari 1):' : 'Check all correct options:')
                                  : (lang === 'id' ? 'Pilih 1 kunci jawaban yang benar (2–8 opsi):' : 'Select the correct option (2–8 options):')}
                              </span>
                              {qForm.options.length < 8 && (
                                <button
                                  type="button"
                                  onClick={() => setQForm((f) => ({ ...f, options: [...f.options, ''] }))}
                                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold border border-[#0D47A1] text-[#0D47A1] bg-white cursor-pointer hover:bg-[#EEF4FF]"
                                >
                                  + {lang === 'id' ? 'Tambah Opsi' : 'Add Option'} ({OPTION_LETTERS[qForm.options.length]})
                                </button>
                              )}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              {qForm.options.map((optVal, idx) => {
                                const letter = OPTION_LETTERS[idx]
                                const isKey = (qForm.correct_letters ?? []).includes(letter)
                                const toggleKey = () => {
                                  if (qForm.answer_mode === 'single') {
                                    setQForm((f) => ({ ...f, correct_letters: [letter] }))
                                  } else {
                                    setQForm((f) => {
                                      const cur = f.correct_letters ?? []
                                      const next = cur.includes(letter) ? cur.filter((x) => x !== letter) : [...cur, letter]
                                      return { ...f, correct_letters: next }
                                    })
                                  }
                                }
                                return (
                                  <div key={letter} className="flex items-center gap-2">
                                    <input
                                      type={qForm.answer_mode === 'multi' ? 'checkbox' : 'radio'}
                                      name="q-correct"
                                      aria-label={`Correct ${letter}`}
                                      checked={isKey}
                                      onChange={toggleKey}
                                      className={`w-4 h-4 flex-none cursor-pointer ${qForm.answer_mode === 'multi' ? 'accent-[#6D28D9]' : 'accent-[#0D47A1]'}`}
                                    />
                                    <span className="font-mono text-xs font-bold w-4">{letter}.</span>
                                    <input
                                      type="text"
                                      value={optVal}
                                      onChange={(e) => {
                                        const val = e.target.value
                                        setQForm((f) => {
                                          const nextOpts = [...f.options]
                                          nextOpts[idx] = val
                                          return { ...f, options: nextOpts }
                                        })
                                      }}
                                      placeholder={lang === 'id' ? `Opsi ${letter}` : `Option ${letter}`}
                                      className="flex-1 min-w-0 h-9 border border-[#C7C7CF] rounded-lg px-2.5 text-sm bg-white focus:outline-none focus:border-[#0D47A1]"
                                    />
                                    {qForm.options.length > 2 && (
                                      <button
                                        type="button"
                                        title={lang === 'id' ? 'Hapus opsi' : 'Remove option'}
                                        onClick={() => setQForm((f) => {
                                          const nextOpts = f.options.filter((_, i) => i !== idx)
                                          const remainingKeys = OPTION_LETTERS.slice(0, nextOpts.length)
                                          const kept = (f.correct_letters ?? []).filter((l) => l !== letter && remainingKeys.includes(l))
                                          return {
                                            ...f,
                                            options: nextOpts,
                                            correct_letters: kept.length > 0 ? kept : ['A'],
                                          }
                                        })}
                                        className="w-7 h-7 rounded-lg border border-[#E5E7EB] bg-white text-[#6B7280] hover:text-red-600 hover:border-red-200 text-xs font-bold cursor-pointer flex-none"
                                      >
                                        ✕
                                      </button>
                                    )}
                                  </div>
                                )
                              })}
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
                                {qSaving ? t.saving : (lang === 'id' ? '+ Tambah Soal Pilgan' : '+ Add Question')}
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Mode 3: Essay */}
                        {qMode === 'essay' && (
                          <div className="rounded-xl border border-[#CCFBF1] bg-[#F0FDFA] p-4 flex flex-col gap-3">
                            <h4 className="m-0 text-[14px] font-extrabold text-[#0F766E]">
                              {lang === 'id' ? '+ Tambah Soal Essay' : '+ Add Essay Question'}
                            </h4>
                            <div className="flex flex-col gap-1">
                              <label className="text-[12px] font-bold text-[#374151]" htmlFor="q-essay-text">
                                {lang === 'id' ? 'Pertanyaan Essay' : 'Essay Question'}
                              </label>
                              <textarea
                                id="q-essay-text"
                                rows={3}
                                value={qForm.text}
                                onChange={(e) => setQForm((f) => ({ ...f, text: e.target.value }))}
                                placeholder={lang === 'id' ? 'Tulis pertanyaan essay…' : 'Enter essay question…'}
                                className="border border-[#C7C7CF] rounded-[10px] p-2.5 text-sm text-[#1F2937] bg-white focus:outline-none focus:border-[#0F766E]"
                              />
                            </div>
                            <div className="flex flex-col gap-1">
                              <label className="text-[12px] font-bold text-[#374151]" htmlFor="q-essay-key">
                                {lang === 'id' ? 'Kunci / Referensi Jawaban (opsional)' : 'Answer Key / Rubric (optional)'}
                              </label>
                              <textarea
                                id="q-essay-key"
                                rows={2}
                                value={essayKey}
                                onChange={(e) => setEssayKey(e.target.value)}
                                placeholder={lang === 'id' ? 'Kosongkan jika dinilai manual atau bebas…' : 'Leave blank for open-ended grading…'}
                                className="border border-[#C7C7CF] rounded-[10px] p-2.5 text-sm text-[#1F2937] bg-white focus:outline-none focus:border-[#0F766E]"
                              />
                            </div>
                            {qError && (
                              <p className="m-0 text-xs font-semibold text-red-600">{qError}</p>
                            )}
                            <div className="flex justify-end">
                              <button
                                type="button"
                                onClick={handleAddQuestion}
                                disabled={qSaving}
                                className="h-10 px-4 rounded-[10px] bg-[#0F766E] text-white font-bold text-xs border-0 cursor-pointer hover:opacity-90 disabled:opacity-60"
                              >
                                {qSaving ? t.saving : (lang === 'id' ? '+ Tambah Soal Essay' : '+ Add Essay')}
                              </button>
                            </div>
                          </div>
                        )}

                        {qLoading ? (
                          <Spinner label={t.loading} />
                        ) : questions.length > 0 && (
                          <div className="flex flex-col gap-2.5">
                            {questions.map((q, idx) => {
                              const isEssayQ = q.question_type === 'essay' || String(q.text || '').startsWith('[ESSAY] ')
                              const isMultiQ = q.question_type === 'multiple_select'
                              const displayQ = String(q.text || '').replace(/^\[ESSAY\]\s*/, '')
                              const essayRef = q.essay_answer_key || (isEssayQ ? q.options?.[0]?.text : '')
                              return (
                              <div key={q.id} className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFB] p-3.5 flex flex-col gap-2">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded ${
                                      isEssayQ
                                        ? 'bg-[#CCFBF1] text-[#0F766E]'
                                        : isMultiQ
                                          ? 'bg-[#EDE9FE] text-[#6D28D9]'
                                          : 'bg-[#DBEAFE] text-[#1D4ED8]'
                                    }`}>
                                      {isEssayQ ? 'Essay' : isMultiQ ? (lang === 'id' ? 'Pilgan (>1)' : 'Multi') : 'Pilgan'}
                                    </span>
                                    <p className="m-0 text-sm font-bold text-[#111827]">{idx + 1}. {displayQ}</p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteQuestion(q.id)}
                                    className="text-xs font-bold text-red-600 hover:underline bg-transparent border-0 cursor-pointer flex-none"
                                  >
                                    {lang === 'id' ? 'Hapus' : 'Delete'}
                                  </button>
                                </div>
                                {isEssayQ ? (
                                  essayRef && essayRef !== '(Jawaban Essay)' && (
                                    <p className="m-0 text-xs text-[#4B5563]">
                                      <strong>{lang === 'id' ? 'Kunci:' : 'Key:'}</strong> {essayRef}
                                    </p>
                                  )
                                ) : (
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
                                )}
                              </div>
                              )
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </section>
                )}
              </div>
            )}

            {/* ── Tab: Weekly Plan (Struktur Mingguan LMS) ─────────────── */}
            {tab === 'weeks' && (
              <section className="flex flex-col gap-4">
                <div className="bg-white border border-[#E6E6EA] rounded-[18px] p-5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="m-0 text-[19px] font-extrabold text-[#111827]">
                      {lang === 'id' ? 'Struktur Pembelajaran Per Minggu' : 'Weekly Course Structure'}
                    </h2>
                    <p className="m-0 text-[13px] text-[#5F6368] mt-0.5">
                      {lang === 'id'
                        ? 'Atur penempatan Materi, Quiz, dan Ujian pada masing-masing minggu.'
                        : 'Organize Materials, Quizzes, and Exams into weekly sections.'}
                    </p>
                  </div>
                </div>

                {(() => {
                  const weekMap = new Map()
                  for (let w = 1; w <= 16; w++) {
                    weekMap.set(w, { week: w, materials: [], quizzes: [], exams: [] })
                  }
                  weekMap.set(0, { week: 0, materials: [], quizzes: [], exams: [] })

                  for (const m of materials) {
                    const wk = m.week_number ? Number(m.week_number) : 0
                    if (!weekMap.has(wk)) weekMap.set(wk, { week: wk, materials: [], quizzes: [], exams: [] })
                    weekMap.get(wk).materials.push(m)
                  }
                  for (const e of exams) {
                    const wk = e.week_number ? Number(e.week_number) : 0
                    if (!weekMap.has(wk)) weekMap.set(wk, { week: wk, materials: [], quizzes: [], exams: [] })
                    if ((e.exam_type ?? 'exam') === 'quiz') weekMap.get(wk).quizzes.push(e)
                    else weekMap.get(wk).exams.push(e)
                  }

                  const nonEmptyWeeks = Array.from(weekMap.values()).filter(
                    (w) => w.week <= 4 || w.materials.length > 0 || w.quizzes.length > 0 || w.exams.length > 0
                  )

                  return nonEmptyWeeks.map(({ week, materials: wMats, quizzes: wQuizzes, exams: wExams }) => {
                    const label = week === 0
                      ? (lang === 'id' ? 'Umum (Belum Masuk Minggu)' : 'General (Unassigned)')
                      : (lang === 'id' ? `Minggu Ke-${String(week).padStart(2, '0')}` : `Week #${String(week).padStart(2, '0')}`)

                    return (
                      <div key={week} className="bg-white border border-[#E6E6EA] rounded-[18px] overflow-hidden">
                        <div className="px-6 py-4 bg-[#FFF8F6] border-b border-[#ECECF0] flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <span className="font-extrabold text-[16px] text-[#111827]">{label}</span>
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white border border-[#E5E7EB] text-[#4B5563]">
                              {wMats.length} Materi · {wQuizzes.length} Quiz · {wExams.length} Ujian
                            </span>
                          </div>
                          {week > 0 && (
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => { setMatWeek(String(week)); setTab('mat') }}
                                className="h-8 px-3 rounded-lg bg-white border border-[#D1D5DB] text-[#111827] text-xs font-bold cursor-pointer hover:border-[#0D47A1]"
                              >
                                + Materi
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelExamId(null)
                                  setShowNewExam(true)
                                  setExamForm({ title: '', exam_type: 'quiz', week_number: String(week), duration_minutes: 15, opens_at: '', closes_at: '', max_attempts: 2, grading_method: 'highest', count_toward_grade: true })
                                  setTab('exam')
                                }}
                                className="h-8 px-3 rounded-lg bg-[#CCFBF1] border-0 text-[#0F766E] text-xs font-bold cursor-pointer hover:opacity-90"
                              >
                                + Quiz
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelExamId(null)
                                  setShowNewExam(true)
                                  setExamForm({ title: '', exam_type: 'exam', week_number: String(week), duration_minutes: 60, opens_at: '', closes_at: '', max_attempts: 1, grading_method: 'highest', count_toward_grade: true })
                                  setTab('exam')
                                }}
                                className="h-8 px-3 rounded-lg bg-[#DBEAFE] border-0 text-[#1D4ED8] text-xs font-bold cursor-pointer hover:opacity-90"
                              >
                                + Ujian
                              </button>
                            </div>
                          )}
                        </div>

                        <div className="p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
                          {/* Column 1: Materi */}
                          <div className="rounded-xl border border-[#E5E7EB] p-3.5 bg-[#FAFAFB] flex flex-col gap-2">
                            <span className="text-xs font-extrabold uppercase tracking-wider text-[#6B7280]">
                              {lang === 'id' ? 'Materi' : 'Materials'} ({wMats.length})
                            </span>
                            {wMats.length === 0 ? (
                              <span className="text-xs text-[#9CA3AF]">—</span>
                            ) : wMats.map((m) => (
                              <div key={m.id} className="bg-white border border-[#E5E7EB] rounded-lg p-2.5 flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-[#111827] truncate">{m.title}</span>
                                <select
                                  value={m.week_number ?? ''}
                                  onChange={(e) => handleUpdateMaterialWeek(m.id, e.target.value)}
                                  className="h-7 border border-[#E5E7EB] rounded text-[11px] px-1 bg-white"
                                >
                                  <option value="">Umum</option>
                                  {Array.from({ length: 16 }, (_, i) => i + 1).map((n) => (
                                    <option key={n} value={n}>M{n}</option>
                                  ))}
                                </select>
                              </div>
                            ))}
                          </div>

                          {/* Column 2: Quiz */}
                          <div className="rounded-xl border border-[#CCFBF1] p-3.5 bg-[#F0FDFA] flex flex-col gap-2">
                            <span className="text-xs font-extrabold uppercase tracking-wider text-[#0F766E]">
                              Quiz ({wQuizzes.length})
                            </span>
                            {wQuizzes.length === 0 ? (
                              <span className="text-xs text-[#9CA3AF]">—</span>
                            ) : wQuizzes.map((q) => (
                              <div key={q.id} className="bg-white border border-[#99F6E4] rounded-lg p-2.5 flex items-center justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() => { setSelExamId(q.id); setShowNewExam(false); setTab('exam') }}
                                  className="text-xs font-bold text-[#111827] hover:text-[#0F766E] bg-transparent border-0 p-0 text-left cursor-pointer truncate"
                                >
                                  {q.title}
                                </button>
                                <select
                                  value={q.week_number ?? ''}
                                  onChange={(e) => handleUpdateExamWeek(q, e.target.value)}
                                  className="h-7 border border-[#E5E7EB] rounded text-[11px] px-1 bg-white"
                                >
                                  <option value="">Umum</option>
                                  {Array.from({ length: 16 }, (_, i) => i + 1).map((n) => (
                                    <option key={n} value={n}>M{n}</option>
                                  ))}
                                </select>
                              </div>
                            ))}
                          </div>

                          {/* Column 3: Ujian */}
                          <div className="rounded-xl border border-[#DBEAFE] p-3.5 bg-[#EFF6FF] flex flex-col gap-2">
                            <span className="text-xs font-extrabold uppercase tracking-wider text-[#1D4ED8]">
                              {lang === 'id' ? 'Ujian' : 'Exams'} ({wExams.length})
                            </span>
                            {wExams.length === 0 ? (
                              <span className="text-xs text-[#9CA3AF]">—</span>
                            ) : wExams.map((ex) => (
                              <div key={ex.id} className="bg-white border border-[#BFDBFE] rounded-lg p-2.5 flex items-center justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() => { setSelExamId(ex.id); setShowNewExam(false); setTab('exam') }}
                                  className="text-xs font-bold text-[#111827] hover:text-[#1D4ED8] bg-transparent border-0 p-0 text-left cursor-pointer truncate"
                                >
                                  {ex.title}
                                </button>
                                <select
                                  value={ex.week_number ?? ''}
                                  onChange={(e) => handleUpdateExamWeek(ex, e.target.value)}
                                  className="h-7 border border-[#E5E7EB] rounded text-[11px] px-1 bg-white"
                                >
                                  <option value="">Umum</option>
                                  {Array.from({ length: 16 }, (_, i) => i + 1).map((n) => (
                                    <option key={n} value={n}>M{n}</option>
                                  ))}
                                </select>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )
                  })
                })()}
              </section>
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
                  {(() => {
                    const filteredExamObj = filterExamId ? exams.find((x) => String(x.id) === String(filterExamId)) : null
                    if (!filteredExamObj) return null
                    return (
                      <button
                        type="button"
                        onClick={() => handleToggleReview(filteredExamObj)}
                        disabled={togglingReviewId === filteredExamObj.id}
                        className={`h-11 px-4 rounded-[10px] font-bold text-sm cursor-pointer flex items-center gap-1.5 transition disabled:opacity-60 border ${
                          filteredExamObj.allow_review
                            ? 'bg-[#E6F4EA] border-[#1E6B3A] text-[#1E6B3A] hover:bg-[#D1FAE5]'
                            : 'bg-white border-[#C7C7CF] text-[#374151] hover:border-[#0D47A1]'
                        }`}
                      >
                        {filteredExamObj.allow_review
                          ? (lang === 'id' ? '✓ Review Siswa Aktif' : '✓ Review Allowed')
                          : (lang === 'id' ? 'Izinkan Review Siswa' : 'Allow Student Review')}
                      </button>
                    )
                  })()}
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
                          <th className="px-6 py-3 font-bold text-right">{lang === 'id' ? 'Aksi' : 'Action'}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {results.map((r) => {
                          const needsGrading = r.status === 'needs_grading'
                          const submitted = r.status === 'submitted'
                          return (
                            <tr key={r.result_id ? `res-${r.result_id}` : `stu-${r.id}`} className="border-t border-[#F2F2F5]">
                              <td className="px-6 py-3.5">
                                <div className="font-semibold text-[#111827]">{r.name}</div>
                                {r.exam_title && <div className="text-xs text-[#6B7280]">{r.exam_title}</div>}
                              </td>
                              <td className="px-3 py-3.5">
                                <span className={`text-[12px] font-bold px-2.5 py-1 rounded-full ${
                                  needsGrading
                                    ? 'bg-[#FEF3C7] text-[#92400E]'
                                    : submitted
                                      ? 'bg-[#E6F4EA] text-[#1E6B3A]'
                                      : 'bg-[#FDE7E5] text-[#8A1C12]'
                                }`}>
                                  {needsGrading
                                    ? (lang === 'id' ? 'Perlu Koreksi Essay' : 'Needs Essay Grading')
                                    : submitted ? t.sSubmitted : t.sNotTaken}
                                </span>
                              </td>
                              <td className="px-6 py-3.5 font-mono font-semibold">
                                {needsGrading
                                  ? (lang === 'id' ? 'Menunggu' : 'Pending')
                                  : (r.score != null ? r.score : '—')}
                              </td>
                              <td className="px-6 py-3.5 text-right">
                                {r.result_id && (
                                  <div className="inline-flex items-center gap-2 justify-end">
                                    <button
                                      type="button"
                                      onClick={() => openGradeModal(r.result_id)}
                                      disabled={gradeLoading}
                                      className={`h-8 px-3 rounded-lg text-xs font-bold border-0 cursor-pointer transition ${
                                        needsGrading
                                          ? 'bg-[#0D47A1] text-white hover:bg-[#0a3880]'
                                          : 'bg-[#F3F4F6] text-[#374151] hover:bg-[#E5E7EB]'
                                      }`}
                                    >
                                      {needsGrading
                                        ? (lang === 'id' ? 'Koreksi Essay' : 'Grade Essay')
                                        : (lang === 'id' ? 'Lihat Jawaban' : 'View Answers')}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleResetStudentResult(r)}
                                      className="h-8 px-3 rounded-lg text-xs font-bold border border-[#FCA5A5] bg-[#FEF2F2] text-[#B91C1C] cursor-pointer hover:bg-[#FEE2E2] transition"
                                      title={lang === 'id' ? 'Hapus nilai siswa ini agar bisa mengerjakan ulang' : 'Reset score so student can retake'}
                                    >
                                      {lang === 'id' ? 'Reset Nilai' : 'Reset Score'}
                                    </button>
                                  </div>
                                )}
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

            {/* Modal Koreksi Essay */}
            {gradeModal && (
              <div className="fixed inset-0 bg-[#1D1D1F]/55 flex items-center justify-center p-4 z-50">
                <div className="w-full max-w-[640px] max-h-[85vh] overflow-y-auto bg-white rounded-2xl p-6 flex flex-col gap-4 shadow-2xl">
                  <div className="flex items-start justify-between gap-3 border-b border-[#E5E7EB] pb-3">
                    <div>
                      <h3 className="m-0 text-lg font-extrabold text-[#111827]">
                        {gradeModal.essay_questions.length === 0
                          ? (lang === 'id' ? 'Riwayat Jawaban Siswa' : 'Student Answer Review')
                          : (lang === 'id' ? 'Koreksi Jawaban Essay' : 'Grade Essay Answers')}
                      </h3>
                      <p className="m-0 text-xs text-[#6B7280] mt-0.5">
                        {gradeModal.student_name} · {gradeModal.exam_title} ·{' '}
                        {gradeModal.is_graded
                          ? `${lang === 'id' ? 'Nilai' : 'Score'}: ${gradeModal.score}`
                          : (lang === 'id' ? 'Menunggu Koreksi' : 'Pending')}{' '}
                        · PG Benar: {gradeModal.mcq_correct}/{gradeModal.total_questions}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setGradeModal(null)}
                      className="text-sm font-bold text-[#6B7280] hover:text-[#111827] bg-transparent border-0 cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>

                  {/* Riwayat jawaban PG (tampil untuk semua ujian yang punya PG, terutama PG-only) */}
                  {(gradeModal.all_questions ?? []).filter((q) => q.question_type !== 'essay').length > 0 && (
                    <div className="flex flex-col gap-3">
                      {(gradeModal.all_questions ?? [])
                        .filter((q) => q.question_type !== 'essay')
                        .map((q) => {
                          const selIds = Array.isArray(q.selected_option_ids)
                            ? q.selected_option_ids.map(Number)
                            : (q.selected_option_id != null ? [Number(q.selected_option_id)] : [])
                          const answered = selIds.length > 0
                          const badgeCls = !answered
                            ? 'bg-[#F3F4F6] text-[#4B5563]'
                            : q.is_correct
                              ? 'bg-[#E6F4EA] text-[#1E6B3A]'
                              : 'bg-[#FDE7E5] text-[#B42318]'
                          const badgeTxt = !answered
                            ? (lang === 'id' ? 'Kosong' : 'Blank')
                            : q.is_correct
                              ? (lang === 'id' ? '✓ Benar' : '✓ Correct')
                              : (lang === 'id' ? '✕ Salah' : '✕ Wrong')

                          return (
                            <div key={q.question_id} className="rounded-xl border border-[#E5E7EB] p-4 bg-[#F8FAFC] flex flex-col gap-2.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-extrabold uppercase tracking-wider text-[#4B5563]">
                                  {lang === 'id' ? `Soal ${q.number}` : `Question ${q.number}`}
                                </span>
                                <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${badgeCls}`}>
                                  {badgeTxt}
                                </span>
                              </div>
                              <p className="m-0 text-sm font-bold text-[#111827]">{q.text}</p>
                              <div className="flex flex-col gap-1.5">
                                {(q.options ?? []).map((opt) => {
                                  const isChosen = selIds.includes(Number(opt.id))
                                  const isKey = Boolean(opt.is_correct)
                                  let rowCls = 'bg-white border-[#E5E7EB] text-[#374151]'
                                  if (isChosen && isKey) rowCls = 'bg-[#E6F4EA] border-[#1E6B3A] text-[#1E6B3A] font-semibold'
                                  else if (isChosen && !isKey) rowCls = 'bg-[#FDE7E5] border-[#B42318] text-[#B42318] font-semibold'
                                  else if (isKey) rowCls = 'bg-[#F0FDF4] border-[#86EFAC] text-[#166534]'

                                  return (
                                    <div key={opt.id} className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs ${rowCls}`}>
                                      <div className="flex items-center gap-2">
                                        <span className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center flex-none ${
                                          isChosen ? 'border-current bg-current' : 'border-[#9CA3AF]'
                                        }`}>
                                          {isChosen && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                                        </span>
                                        <span className="font-mono font-bold">{opt.letter}.</span>
                                        <span>{opt.text}</span>
                                      </div>
                                      <span className="text-[11px] font-bold flex-none">
                                        {isChosen && isKey ? (lang === 'id' ? 'Jawaban Siswa ✓' : 'Student ✓')
                                          : isChosen && !isKey ? (lang === 'id' ? 'Jawaban Siswa ✕' : 'Student ✕')
                                          : isKey ? (lang === 'id' ? 'Kunci ✓' : 'Key ✓')
                                          : ''}
                                      </span>
                                    </div>
                                  )
                                })}
                              </div>
                            </div>
                          )
                        })}
                    </div>
                  )}

                  {/* Bagian koreksi essay — hanya tampil jika ujian memang memiliki soal essay */}
                  {gradeModal.essay_questions.length > 0 && (
                    <div className="flex flex-col gap-3">
                      {gradeModal.essay_questions.map((eq, idx) => (
                        <div key={eq.question_id} className="rounded-xl border border-[#E5E7EB] p-4 bg-[#FAFAFB] flex flex-col gap-2">
                          <p className="m-0 text-sm font-bold text-[#111827]">Essay {idx + 1}: {eq.text}</p>
                          {eq.essay_answer_key && (
                            <p className="m-0 text-xs text-[#4B5563]">
                              <strong>{lang === 'id' ? 'Kunci / Referensi:' : 'Reference:'}</strong> {eq.essay_answer_key}
                            </p>
                          )}
                          <div className="p-3 rounded-lg bg-white border border-[#D1D5DB] text-sm text-[#111827] whitespace-pre-wrap">
                            {eq.student_answer || <span className="text-[#9CA3AF] italic">(Kosong)</span>}
                          </div>
                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => toggleEssayCorrect(eq.question_id, true)}
                              className={`h-8 px-3 rounded-lg text-xs font-bold border cursor-pointer ${
                                eq.is_correct
                                  ? 'bg-[#E6F4EA] border-[#1E6B3A] text-[#1E6B3A]'
                                  : 'bg-white border-[#D1D5DB] text-[#4B5563]'
                              }`}
                            >
                              ✓ {lang === 'id' ? 'Benar' : 'Correct'}
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleEssayCorrect(eq.question_id, false)}
                              className={`h-8 px-3 rounded-lg text-xs font-bold border cursor-pointer ${
                                !eq.is_correct
                                  ? 'bg-[#FDE7E5] border-[#B42318] text-[#B42318]'
                                  : 'bg-white border-[#D1D5DB] text-[#4B5563]'
                              }`}
                            >
                              ✕ {lang === 'id' ? 'Salah' : 'Wrong'}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {gradeModal.essay_questions.length > 0 ? (
                    <div className="border-t border-[#E5E7EB] pt-3 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#374151]">
                          {lang === 'id' ? 'Nilai Akhir:' : 'Final Score:'}
                        </span>
                        <span className="px-3 py-1.5 rounded-lg bg-[#EEF4FF] text-[#0D47A1] text-sm font-mono font-bold">
                          {Math.round(((gradeModal.mcq_correct + gradeModal.essay_questions.filter((e) => e.is_correct).length) / Math.max(1, gradeModal.total_questions)) * 100)}
                        </span>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setGradeModal(null)}
                          className="h-10 px-4 rounded-xl border border-[#D1D5DB] bg-white text-[#374151] font-bold text-xs cursor-pointer"
                        >
                          {lang === 'id' ? 'Batal' : 'Cancel'}
                        </button>
                        <button
                          type="button"
                          onClick={handleSaveEssayGrade}
                          disabled={gradeSaving}
                          className="h-10 px-5 rounded-xl bg-[#0D47A1] text-white font-bold text-xs border-0 cursor-pointer hover:bg-[#0a3880] disabled:opacity-60"
                        >
                          {gradeSaving ? t.saving : (lang === 'id' ? 'Simpan & Terbitkan Nilai' : 'Save & Publish Grade')}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="border-t border-[#E5E7EB] pt-3 flex justify-end">
                      <button
                        type="button"
                        onClick={() => setGradeModal(null)}
                        className="h-10 px-5 rounded-xl bg-[#0D47A1] text-white font-bold text-xs border-0 cursor-pointer hover:bg-[#0a3880]"
                      >
                        {lang === 'id' ? 'Tutup' : 'Close'}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </TutorLayout>
  )
}
