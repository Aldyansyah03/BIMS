import { useState, useEffect, useCallback } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { useLang } from '../hooks/useLang'
import { extractApiError } from '../utils/i18n'
import { openProtectedMaterial } from '../utils/openMaterial'
import StudentLayout from '../components/layout/StudentLayout'
import TutorLayout from '../components/layout/TutorLayout'
import {
  getLiveClasses,
  createLiveClass,
  updateLiveClass,
  joinLiveClass,
  endLiveClass,
  deleteLiveClass,
  uploadLiveRecording,
} from '../services/liveClassService'

const TEXT = {
  en: {
    title: 'Online Classroom (Zoom)',
    subtitleTutor: 'Create a Zoom meeting and paste the link here so students in your class can join in one click.',
    subtitleStudent: 'Join live sessions hosted by your tutor via Zoom.',
    createTitle: 'Share Zoom Class Link',
    editTitle: 'Edit Zoom Session',
    sessionTitle: 'Session topic *',
    sessionPlaceholder: 'e.g. Session 1: Linear Algebra',
    targetClass: 'Class / Subject *',
    selectClassPh: 'Select class / subject…',
    weekLabel: 'Week # (for materials)',
    noWeek: 'Not specified',
    weekPrefix: 'Week',
    weekUsedSuffix: '(Already used)',
    zoomLink: 'Zoom Meeting Link *',
    zoomLinkPh: 'https://us05web.zoom.us/j/1234567890?pwd=...',
    meetingId: 'Meeting ID (optional)',
    meetingIdPh: 'Auto-detected from link or type manually',
    passcode: 'Passcode (optional)',
    passcodePh: 'e.g. 123456',
    scheduledAt: 'Start Time (optional)',
    description: 'Notes / Agenda (optional)',
    descriptionPh: 'e.g. Prepare chapter 3 worksheet before joining.',
    submitCreate: 'Publish Zoom Class',
    submitSave: 'Save Changes',
    cancelEdit: 'Cancel',
    saving: 'Saving…',
    refresh: 'Refresh',
    activeTitle: 'Active Zoom Classes',
    endedTitle: 'Completed Zoom Sessions',
    noActiveTutor: 'No active Zoom classes yet. Create and share one above.',
    noActiveStudent: 'No live Zoom classes are running for your classes right now.',
    joinZoom: 'Join Zoom',
    openZoom: 'Open Zoom',
    openZoomHost: 'Open Zoom (Host)',
    waitScheduleBtn: 'Not Started Yet',
    scheduledTitle: 'Scheduled Zoom Classes',
    scheduledBadge: 'Scheduled',
    lockedStudentHint: 'Zoom link & passcode will unlock automatically at the scheduled time.',
    startsInPrefix: 'Starts in',
    copyLink: 'Copy Link',
    copyPasscode: 'Copy Passcode',
    copied: 'Copied!',
    editBtn: 'Edit',
    endBtn: 'End Session',
    deleteBtn: 'Delete',
    recBtn: 'Save Recording',
    watchRec: 'Watch Recording',
    recSaved: 'Recording saved to weekly materials',
    recModalTitle: 'Save Recording to Weekly Materials',
    recUrlLabel: 'Zoom / Drive / YouTube Recording Link',
    recUrlPh: 'https://us05web.zoom.us/rec/share/...',
    recFileLabel: 'Or upload video file (MP4 / WebM)',
    recSaveBtn: 'Save to Materials',
    recSaving: 'Saving…',
    tutorLabel: 'Tutor',
    scheduleLabel: 'Schedule',
    startedLabel: 'Published',
    liveBadge: 'LIVE · Zoom',
    endedBadge: 'Ended',
    participantsLabel: 'join clicks',
    needClassFirst: 'Please create or assign a class first.',
    confirmEnd: 'End this Zoom session? It will be moved to completed history.',
    confirmDelete: 'Delete this Zoom session permanently?',
    loading: 'Loading Zoom sessions…',
  },
  id: {
    title: 'Kelas Online (Zoom)',
    subtitleTutor: 'Buat meeting di Zoom lalu tempel tautannya di sini agar siswa kelas Anda bisa bergabung dengan satu klik.',
    subtitleStudent: 'Ikuti kelas tatap muka bersama tutor melalui Zoom.',
    createTitle: 'Bagikan Link Kelas Zoom',
    editTitle: 'Edit Sesi Zoom',
    sessionTitle: 'Judul pertemuan *',
    sessionPlaceholder: 'Contoh: Pertemuan 1: Aljabar Linear',
    targetClass: 'Kelas / Mata Pelajaran *',
    selectClassPh: 'Pilih kelas / mata pelajaran…',
    weekLabel: 'Minggu ke- (untuk materi)',
    noWeek: 'Tidak ditentukan',
    weekPrefix: 'Minggu ke-',
    weekUsedSuffix: '(Sudah ada)',
    zoomLink: 'Link Meeting Zoom *',
    zoomLinkPh: 'https://us05web.zoom.us/j/1234567890?pwd=...',
    meetingId: 'Meeting ID (opsional)',
    meetingIdPh: 'Otomatis terisi dari link atau ketik manual',
    passcode: 'Passcode (opsional)',
    passcodePh: 'Contoh: 123456',
    scheduledAt: 'Jadwal Mulai (opsional)',
    description: 'Catatan / Agenda (opsional)',
    descriptionPh: 'Contoh: Siapkan modul bab 3 sebelum masuk Zoom.',
    submitCreate: 'Bagikan Kelas Zoom',
    submitSave: 'Simpan Perubahan',
    cancelEdit: 'Batal',
    saving: 'Menyimpan…',
    refresh: 'Muat ulang',
    activeTitle: 'Kelas Zoom Sedang Berlangsung',
    endedTitle: 'Riwayat Kelas Zoom Selesai',
    noActiveTutor: 'Belum ada kelas Zoom aktif. Buat dan bagikan link Zoom di atas.',
    noActiveStudent: 'Belum ada kelas Zoom yang sedang berlangsung untuk kelas Anda saat ini.',
    joinZoom: 'Gabung Zoom',
    openZoom: 'Buka Zoom',
    openZoomHost: 'Buka Zoom (Host)',
    waitScheduleBtn: 'Menunggu Jadwal',
    scheduledTitle: 'Kelas Zoom Terjadwal',
    scheduledBadge: 'Terjadwal',
    lockedStudentHint: 'Link Zoom & passcode terbuka otomatis sesuai jadwal.',
    startsInPrefix: 'Mulai dalam',
    copyLink: 'Salin Link',
    copyPasscode: 'Salin Passcode',
    copied: 'Tersalin!',
    editBtn: 'Edit',
    endBtn: 'Akhiri Sesi',
    deleteBtn: 'Hapus',
    recBtn: 'Simpan Rekaman',
    watchRec: 'Tonton Rekaman',
    recSaved: 'Rekaman tersimpan ke materi mingguan',
    recModalTitle: 'Simpan Rekaman ke Materi Mingguan',
    recUrlLabel: 'Tautan Rekaman (Zoom Cloud / Drive / YouTube)',
    recUrlPh: 'https://us05web.zoom.us/rec/share/...',
    recFileLabel: 'Atau unggah file video rekaman (MP4 / WebM)',
    recSaveBtn: 'Simpan ke Materi',
    recSaving: 'Menyimpan…',
    tutorLabel: 'Tutor',
    scheduleLabel: 'Jadwal',
    startedLabel: 'Dibagikan',
    liveBadge: 'LIVE · Zoom',
    endedBadge: 'Selesai',
    participantsLabel: 'klik gabung',
    needClassFirst: 'Belum ada kelas/mapel yang tersedia.',
    confirmEnd: 'Akhiri sesi Zoom ini? Sesi akan dipindahkan ke riwayat selesai.',
    confirmDelete: 'Hapus riwayat sesi Zoom ini?',
    loading: 'Memuat daftar kelas Zoom…',
  },
}

function extractMeetingIdFromUrl(url) {
  if (!url) return ''
  const m = String(url).match(/\/(?:j|wc\/join|w)\/(\d{6,15})/i)
  return m ? m[1] : ''
}

function formatDateTime(iso, lang) {
  if (!iso) return ''
  try {
    return new Date(iso).toLocaleString(lang === 'id' ? 'id-ID' : 'en-US', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return iso
  }
}

function toDatetimeLocalValue(iso) {
  if (!iso) return ''
  try {
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return ''
    const pad = (n) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
  } catch {
    return ''
  }
}

function isFutureSchedule(session, nowMs) {
  if (!session?.scheduled_at) return false
  const ms = new Date(session.scheduled_at).getTime()
  return !Number.isNaN(ms) && ms > nowMs
}

function formatRemainingTime(iso, nowMs, lang) {
  if (!iso) return ''
  const diffSec = Math.max(0, Math.floor((new Date(iso).getTime() - nowMs) / 1000))
  const days = Math.floor(diffSec / 86400)
  const hrs = Math.floor((diffSec % 86400) / 3600)
  const mins = Math.max(1, Math.floor((diffSec % 3600) / 60))
  if (lang === 'id') {
    if (days > 0) return `${days} hari ${hrs} jam`
    if (hrs > 0) return `${hrs} jam ${mins} menit`
    return `${mins} menit`
  }
  if (days > 0) return `${days}d ${hrs}h`
  if (hrs > 0) return `${hrs}h ${mins}m`
  return `${mins}m`
}

const EMPTY_FORM = {
  title: '',
  targetKey: '',
  week_number: '1',
  zoom_link: '',
  zoom_meeting_id: '',
  zoom_passcode: '',
  scheduled_at: '',
  description: '',
}

export default function LiveClassroom() {
  const { id: routeId } = useParams()
  const { user } = useAuth()
  const { lang, setLang } = useLang()
  const t = TEXT[lang] || TEXT.id

  const isTutorOrAdmin = user && ['tutor', 'admin_bimbel', 'super_admin'].includes(user.role)
  const Layout = isTutorOrAdmin ? TutorLayout : StudentLayout

  const [sessions, setSessions] = useState([])
  const [endedSessions, setEndedSessions] = useState([])
  const [classes, setClasses] = useState([])
  const [usedWeeksMap, setUsedWeeksMap] = useState({})
  const [loading, setLoading] = useState(true)
  const [nowMs, setNowMs] = useState(() => Date.now())

  const [form, setForm] = useState(EMPTY_FORM)
  const [editingId, setEditingId] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [notice, setNotice] = useState('')
  const [errMsg, setErrMsg] = useState('')
  const [copiedKey, setCopiedKey] = useState('')

  // Recording modal state
  const [recSession, setRecSession] = useState(null)
  const [recUrl, setRecUrl] = useState('')
  const [recFile, setRecFile] = useState(null)
  const [recSaving, setRecSaving] = useState(false)
  const [recError, setRecError] = useState('')

  const makeTargetKey = (cls) =>
    cls.classroom_subject_id ? `cs:${cls.classroom_subject_id}` : `c:${cls.classroom_id}`

  const computeUsedWeeksSet = useCallback((targetKey, usedMap, activeList, endedList, excludeId = null) => {
    const set = new Set()
    if (!targetKey) return set
    if (!excludeId && Array.isArray(usedMap?.[targetKey])) {
      usedMap[targetKey].forEach((wk) => set.add(Number(wk)))
    } else {
      ;[...(activeList || []), ...(endedList || [])].forEach((s) => {
        if (excludeId && Number(s.id) === Number(excludeId)) return
        const sKey = s.classroom_subject_id ? `cs:${s.classroom_subject_id}` : (s.classroom_id ? `c:${s.classroom_id}` : '')
        if (sKey === targetKey && s.week_number) {
          set.add(Number(s.week_number))
        }
      })
    }
    return set
  }, [])

  const pickNextFreeWeek = useCallback((usedSet) => {
    for (let wk = 1; wk <= 16; wk++) {
      if (!usedSet.has(wk)) return String(wk)
    }
    return ''
  }, [])

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const res = await getLiveClasses()
      const list = res.data?.sessions ?? []
      const ended = res.data?.ended_sessions ?? []
      const clsList = res.data?.classes ?? []
      const usedMap = res.data?.used_weeks ?? {}
      setSessions(list)
      setEndedSessions(ended)
      setClasses(clsList)
      setUsedWeeksMap(usedMap)
      setForm((prev) => {
        const nextKey = prev.targetKey || (clsList.length > 0 ? makeTargetKey(clsList[0]) : '')
        const usedSet = computeUsedWeeksSet(nextKey, usedMap, list, ended, null)
        const currentWk = prev.week_number ? Number(prev.week_number) : null
        const nextWk = (!currentWk || usedSet.has(currentWk)) ? pickNextFreeWeek(usedSet) : prev.week_number
        return { ...prev, targetKey: nextKey, week_number: nextWk }
      })
    } catch (err) {
      setErrMsg(extractApiError(err, 'Gagal memuat kelas Zoom.'))
    } finally {
      setLoading(false)
    }
  }, [computeUsedWeeksSet, pickNextFreeWeek])

  useEffect(() => {
    loadData()
  }, [loadData])

  // Refresh jam lokal tiap 15 detik & otomatis muat ulang saat jadwal sesi dimulai
  useEffect(() => {
    const timer = setInterval(() => {
      const nextNow = Date.now()
      setNowMs((prevNow) => {
        const crossedStart = sessions.some((s) => {
          if (!s.scheduled_at) return false
          const ms = new Date(s.scheduled_at).getTime()
          return ms > prevNow && ms <= nextNow
        })
        if (crossedStart) {
          loadData()
        }
        return nextNow
      })
    }, 15_000)
    return () => clearInterval(timer)
  }, [sessions, loadData])

  const handleCopy = async (text, key) => {
    if (!text) return
    try {
      await navigator.clipboard.writeText(text)
      setCopiedKey(key)
      setTimeout(() => setCopiedKey((prev) => (prev === key ? '' : prev)), 2000)
    } catch {
      // ignore clipboard failures
    }
  }

  const handleZoomLinkChange = (val) => {
    const detected = extractMeetingIdFromUrl(val)
    setForm((f) => ({
      ...f,
      zoom_link: val,
      zoom_meeting_id: f.zoom_meeting_id || detected,
    }))
  }

  const resetForm = () => {
    setEditingId(null)
    const defaultKey = classes.length > 0 ? makeTargetKey(classes[0]) : ''
    const usedSet = computeUsedWeeksSet(defaultKey, usedWeeksMap, sessions, endedSessions, null)
    setForm({
      ...EMPTY_FORM,
      targetKey: defaultKey,
      week_number: pickNextFreeWeek(usedSet),
    })
  }

  const startEdit = (s) => {
    setErrMsg('')
    setNotice('')
    setEditingId(s.id)
    const matchedKey = s.classroom_subject_id
      ? `cs:${s.classroom_subject_id}`
      : (s.classroom_id ? `c:${s.classroom_id}` : '')
    setForm({
      title: s.title || '',
      targetKey: matchedKey || (classes[0] ? makeTargetKey(classes[0]) : ''),
      week_number: s.week_number ? String(s.week_number) : '',
      zoom_link: s.zoom_link || '',
      zoom_meeting_id: s.zoom_meeting_id || '',
      zoom_passcode: s.zoom_passcode || '',
      scheduled_at: toDatetimeLocalValue(s.scheduled_at),
      description: s.description || '',
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrMsg('')
    setNotice('')

    if (!form.title.trim()) {
      setErrMsg(lang === 'id' ? 'Judul pertemuan wajib diisi.' : 'Session topic is required.')
      return
    }
    if (!form.zoom_link.trim()) {
      setErrMsg(lang === 'id' ? 'Link meeting Zoom wajib diisi.' : 'Zoom meeting link is required.')
      return
    }
    if (!editingId && !form.targetKey) {
      setErrMsg(t.needClassFirst)
      return
    }

    const payload = {
      title: form.title.trim(),
      zoom_link: form.zoom_link.trim(),
      zoom_meeting_id: form.zoom_meeting_id.trim() || null,
      zoom_passcode: form.zoom_passcode.trim() || null,
      scheduled_at: form.scheduled_at ? new Date(form.scheduled_at).toISOString() : null,
      description: form.description.trim() || null,
      week_number: form.week_number ? Number(form.week_number) : null,
    }

    if (!editingId && form.targetKey) {
      if (form.targetKey.startsWith('cs:')) {
        payload.classroom_subject_id = Number(form.targetKey.slice(3))
      } else if (form.targetKey.startsWith('c:')) {
        payload.classroom_id = Number(form.targetKey.slice(2))
      }
    }

    setSubmitting(true)
    try {
      if (editingId) {
        const res = await updateLiveClass(editingId, payload)
        setNotice(res.data?.message || 'Sesi Zoom diperbarui.')
      } else {
        const res = await createLiveClass(payload)
        setNotice(res.data?.message || 'Kelas Zoom berhasil dibagikan.')
      }
      resetForm()
      await loadData()
    } catch (err) {
      setErrMsg(extractApiError(err, 'Gagal menyimpan sesi Zoom.'))
    } finally {
      setSubmitting(false)
    }
  }

  const handleJoinOrOpenZoom = (session) => {
    if (!session?.zoom_link) return
    joinLiveClass(session.id).catch(() => {})
    window.open(session.zoom_link, '_blank', 'noopener,noreferrer')
  }

  const handleEndSession = async (session) => {
    if (!window.confirm(t.confirmEnd)) return
    setErrMsg('')
    setNotice('')
    try {
      const res = await endLiveClass(session.id)
      setNotice(res.data?.message || 'Sesi Zoom diakhiri.')
      if (editingId === session.id) resetForm()
      await loadData()
    } catch (err) {
      setErrMsg(extractApiError(err, 'Gagal mengakhiri sesi Zoom.'))
    }
  }

  const handleDeleteSession = async (session) => {
    if (!window.confirm(t.confirmDelete)) return
    setErrMsg('')
    setNotice('')
    try {
      const res = await deleteLiveClass(session.id)
      setNotice(res.data?.message || 'Sesi Zoom dihapus.')
      await loadData()
    } catch (err) {
      setErrMsg(extractApiError(err, 'Gagal menghapus sesi Zoom.'))
    }
  }

  const openRecModal = (session) => {
    setRecSession(session)
    setRecUrl('')
    setRecFile(null)
    setRecError('')
  }

  const handleOpenRecording = async (session) => {
    setErrMsg('')
    const recPath = session?.recording_path || ''
    if (recPath && /^https?:\/\//i.test(recPath)) {
      window.open(recPath, '_blank', 'noopener,noreferrer')
      return
    }
    if (session?.material_id) {
      try {
        await openProtectedMaterial({ id: session.material_id, type: 'video' })
      } catch (err) {
        setErrMsg(err?.message || 'Gagal membuka rekaman.')
      }
    }
  }

  const handleSaveRecording = async (e) => {
    e.preventDefault()
    if (!recSession) return
    setRecError('')
    if (!recFile && !recUrl.trim()) {
      setRecError(lang === 'id' ? 'Masukkan tautan rekaman atau pilih file video.' : 'Provide a recording URL or choose a video file.')
      return
    }
    setRecSaving(true)
    try {
      let payload
      if (recFile) {
        payload = new FormData()
        payload.append('video', recFile)
      } else {
        payload = { recording_url: recUrl.trim() }
      }
      const res = await uploadLiveRecording(recSession.id, payload)
      setNotice(res.data?.message || t.recSaved)
      setRecSession(null)
      await loadData()
    } catch (err) {
      setRecError(extractApiError(err, 'Gagal menyimpan rekaman.'))
    } finally {
      setRecSaving(false)
    }
  }

  const inputCls = 'h-11 px-3.5 rounded-[10px] border border-[#C7C7CF] bg-white text-sm text-[#1F2937] focus:outline-none focus:border-[#0D47A1] transition w-full'

  const timeAsc = (a, b) => {
    const aHasSched = Boolean(a.scheduled_at)
    const bHasSched = Boolean(b.scheduled_at)
    if (aHasSched !== bHasSched) return aHasSched ? -1 : 1
    const ta = new Date(a.scheduled_at || a.started_at || 0).getTime()
    const tb = new Date(b.scheduled_at || b.started_at || 0).getTime()
    return ta - tb
  }

  const scheduledSessions = sessions
    .filter((s) => isFutureSchedule(s, nowMs))
    .sort(timeAsc)
  const liveSessions = sessions
    .filter((s) => !isFutureSchedule(s, nowMs))
    .sort(timeAsc)

  const renderSessionCard = (s, isScheduled) => {
    const isSelected = routeId && String(s.id) === String(routeId)
    const canJoinOrOpen = !isScheduled || isTutorOrAdmin

    return (
      <div
        key={s.id}
        className={`bg-white border rounded-[18px] p-5 flex flex-col gap-4 transition ${
          isSelected ? 'border-[#0D47A1] ring-2 ring-[#0D47A1]/20' : 'border-[#E6E6EA]'
        }`}
      >
        <div className={`flex flex-wrap items-start justify-between gap-3 ${isTutorOrAdmin ? "admin-banner" : ""}`}>
          <div className="flex flex-col gap-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              {isScheduled ? (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#FCEFC9] text-[#6B4A00]">
                  <span className="w-2 h-2 rounded-full bg-[#B7791F]" />
                  {t.scheduledBadge} · {t.startsInPrefix} {formatRemainingTime(s.scheduled_at, nowMs, lang)}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#E6F4EA] text-[#1E6B3A]">
                  <span className="w-2 h-2 rounded-full bg-[#1E8E3E] animate-pulse" />
                  {t.liveBadge}
                </span>
              )}
              {(s.classroom_name || s.subject_name) && (
                <span className="text-[12px] font-semibold px-2.5 py-1 rounded-full bg-[#EEF4FF] text-[#0D47A1]">
                  {[s.classroom_name, s.subject_name].filter(Boolean).join(' · ')}
                </span>
              )}
              {s.week_number && (
                <span className="text-[12px] font-semibold px-2.5 py-1 rounded-full bg-[#F3F6FA] text-[#4A4A55]">
                  {t.weekPrefix} {s.week_number}
                </span>
              )}
            </div>

            <h3 className="m-0 text-[18px] font-extrabold text-[#1F2937]">{s.title}</h3>
            {s.description && (
              <p className="m-0 text-sm text-[#4A4A55]">{s.description}</p>
            )}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5F6368] mt-0.5">
              <span>{t.tutorLabel}: <strong className="text-[#1F2937]">{s.tutor_name}</strong></span>
              {s.scheduled_at && (
                <span>{t.scheduleLabel}: <strong className="text-[#1F2937]">{formatDateTime(s.scheduled_at, lang)}</strong></span>
              )}
              {!s.scheduled_at && s.started_at && (
                <span>{t.startedLabel}: {formatDateTime(s.started_at, lang)}</span>
              )}
              {isTutorOrAdmin && !isScheduled && (
                <span>{s.participant_count ?? 0} {t.participantsLabel}</span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 flex-none">
            {canJoinOrOpen ? (
              <button
                type="button"
                onClick={() => handleJoinOrOpenZoom(s)}
                className={`h-11 px-5 rounded-xl font-bold text-sm cursor-pointer transition inline-flex items-center gap-2 ${
                  isScheduled
                    ? 'border border-[#0D47A1] bg-white text-[#0D47A1] hover:bg-[#EEF4FF]'
                    : 'border-0 bg-[#0D47A1] text-white hover:bg-[#0a3880]'
                }`}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M15 10l4.553-2.276A1 1 0 0 1 21 8.618v6.764a1 1 0 0 1-1.447.894L15 14v-4z M3 6h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                {isScheduled ? t.openZoomHost : (isTutorOrAdmin ? t.openZoom : t.joinZoom)}
              </button>
            ) : (
              <button
                type="button"
                disabled
                className="h-11 px-5 rounded-xl border border-[#E6E6EA] bg-[#F3F6FA] text-[#5F6368] font-bold text-sm cursor-not-allowed inline-flex items-center gap-2"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="2" />
                  <path d="M12 6v6l4 2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
                {t.waitScheduleBtn}
              </button>
            )}
          </div>
        </div>

        {/* Zoom Link, Meeting ID, Passcode Strip */}
        <div className="bg-[#F8FAFC] border border-[#E6E6EA] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          {isScheduled && !isTutorOrAdmin ? (
            <span className="text-xs font-medium text-[#5F6368]">{t.lockedStudentHint}</span>
          ) : (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs min-w-0">
              {s.zoom_link && (
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-[#5F6368] font-semibold">Zoom:</span>
                  <a
                    href={s.zoom_link}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => joinLiveClass(s.id).catch(() => {})}
                    className="font-mono text-[#0D47A1] font-semibold break-all sm:truncate max-w-full sm:max-w-[320px] hover:underline"
                  >
                    {s.zoom_link}
                  </a>
                  <button
                    type="button"
                    onClick={() => handleCopy(s.zoom_link, `link-${s.id}`)}
                    className="h-7 px-2.5 rounded-lg border border-[#C7C7CF] bg-white text-[#1F2937] font-semibold text-[11px] cursor-pointer hover:bg-[#F3F6FA]"
                  >
                    {copiedKey === `link-${s.id}` ? t.copied : t.copyLink}
                  </button>
                </div>
              )}

              {s.zoom_meeting_id && (
                <div className="flex items-center gap-1.5">
                  <span className="text-[#5F6368] font-semibold">ID:</span>
                  <span className="font-mono font-bold text-[#1F2937]">{s.zoom_meeting_id}</span>
                </div>
              )}

              {s.zoom_passcode && (
                <div className="flex items-center gap-1.5">
                  <span className="text-[#5F6368] font-semibold">Passcode:</span>
                  <span className="font-mono font-bold text-[#1F2937]">{s.zoom_passcode}</span>
                  <button
                    type="button"
                    onClick={() => handleCopy(s.zoom_passcode, `pw-${s.id}`)}
                    className="h-7 px-2.5 rounded-lg border border-[#C7C7CF] bg-white text-[#1F2937] font-semibold text-[11px] cursor-pointer hover:bg-[#F3F6FA]"
                  >
                    {copiedKey === `pw-${s.id}` ? t.copied : t.copyPasscode}
                  </button>
                </div>
              )}
            </div>
          )}

          {isTutorOrAdmin && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => startEdit(s)}
                className="h-8 px-3 rounded-lg border border-[#C7C7CF] bg-white text-[#1F2937] font-semibold text-xs cursor-pointer hover:bg-[#F3F6FA]"
              >
                {t.editBtn}
              </button>
              {!isScheduled && (
                <button
                  type="button"
                  onClick={() => openRecModal(s)}
                  className="h-8 px-3 rounded-lg border border-[#C7C7CF] bg-white text-[#0D47A1] font-semibold text-xs cursor-pointer hover:bg-[#EEF4FF]"
                >
                  {t.recBtn}
                </button>
              )}
              <button
                type="button"
                onClick={() => handleEndSession(s)}
                className="h-8 px-3 rounded-lg border border-[#F5C2C7] bg-[#FDE7E5] text-[#8A1C12] font-bold text-xs cursor-pointer hover:bg-[#FAD2CF]"
              >
                {t.endBtn}
              </button>
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <Layout lang={lang} setLang={setLang}>
      <div data-menu={isTutorOrAdmin ? "live" : undefined} className="p-4 sm:p-6 max-w-[1100px] mx-auto flex flex-col gap-6">
        {user?.role === 'tutor' && (
          <Link to="/tutor" className="self-start text-sm font-semibold text-[#27559a] hover:underline">
            &larr; {lang === 'id' ? 'Kelas Saya' : 'My Classes'}
          </Link>
        )}
        {/* Page Header */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="w-10 h-10 rounded-xl bg-[#EEF4FF] text-[#0D47A1] flex items-center justify-center flex-none">
                <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M15 10l4.553-2.276A1 1 0 0 1 21 8.618v6.764a1 1 0 0 1-1.447.894L15 14v-4z M3 6h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              <div>
                <h1 className="m-0 text-[26px] font-extrabold tracking-[-0.02em] text-[#1F2937]">{t.title}</h1>
                <p className="m-0 text-sm text-[#5F6368] mt-0.5">
                  {isTutorOrAdmin ? t.subtitleTutor : t.subtitleStudent}
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="h-10 px-4 rounded-xl border border-[#C7C7CF] bg-white text-[#1F2937] font-bold text-sm cursor-pointer hover:bg-[#F3F6FA] transition inline-flex items-center gap-2 disabled:opacity-60"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true" className={loading ? 'animate-spin' : ''}>
              <path d="M21 12a9 9 0 1 1-2.6-6.4L21 8 M21 3v5h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {t.refresh}
          </button>
        </div>

        {/* Alerts */}
        {errMsg && (
          <div role="alert" className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-semibold flex items-center justify-between gap-2">
            <span>{errMsg}</span>
            <button type="button" onClick={() => setErrMsg('')} className="bg-transparent border-0 text-red-700 font-bold cursor-pointer">✕</button>
          </div>
        )}
        {notice && (
          <div role="status" className="px-4 py-3 rounded-xl bg-[#E6F4EA] border border-[#CEEAD6] text-[#1E6B3A] text-sm font-bold flex items-center justify-between gap-2">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice('')} className="bg-transparent border-0 text-[#1E6B3A] font-bold cursor-pointer">✕</button>
          </div>
        )}

        {/* Tutor Create / Edit Zoom Form */}
        {isTutorOrAdmin && (
          <section className="bg-white border border-[#E6E6EA] rounded-[18px] p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="m-0 text-[18px] font-extrabold text-[#1F2937]">
                {editingId ? t.editTitle : t.createTitle}
              </h2>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="h-9 px-3 rounded-lg border border-[#C7C7CF] bg-white text-[#4A4A55] font-semibold text-xs cursor-pointer hover:bg-[#F3F6FA]"
                >
                  {t.cancelEdit}
                </button>
              )}
            </div>

            <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-bold text-[#1F2937]">{t.sessionTitle}</label>
                <input
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder={t.sessionPlaceholder}
                  className={inputCls}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_150px] gap-3">
                <div className="flex flex-col gap-1.5 min-w-0">
                  <label className="text-[13px] font-bold text-[#1F2937]">{t.targetClass}</label>
                  <select
                    value={form.targetKey}
                    onChange={(e) => {
                      const nextKey = e.target.value
                      const usedSet = computeUsedWeeksSet(nextKey, usedWeeksMap, sessions, endedSessions, null)
                      setForm((f) => ({ ...f, targetKey: nextKey, week_number: pickNextFreeWeek(usedSet) }))
                    }}
                    disabled={!!editingId || classes.length === 0}
                    className={`${inputCls} disabled:bg-[#F3F6FA] disabled:text-[#5F6368]`}
                  >
                    {classes.length === 0 ? (
                      <option value="">{t.selectClassPh}</option>
                    ) : (
                      classes.map((cls) => {
                        const key = makeTargetKey(cls)
                        return (
                          <option key={key} value={key}>
                            {cls.classroom_name} · {cls.subject_name}
                          </option>
                        )
                      })
                    )}
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[13px] font-bold text-[#1F2937]">{t.weekLabel}</label>
                  <select
                    value={form.week_number}
                    onChange={(e) => setForm((f) => ({ ...f, week_number: e.target.value }))}
                    className={inputCls}
                  >
                    <option value="">{t.noWeek}</option>
                    {Array.from({ length: 16 }, (_, i) => i + 1).map((wk) => {
                      const usedSet = computeUsedWeeksSet(form.targetKey, usedWeeksMap, sessions, endedSessions, editingId)
                      const isUsed = usedSet.has(wk)
                      return (
                        <option key={wk} value={wk} disabled={isUsed}>
                          {t.weekPrefix} {wk}{isUsed ? ` ${t.weekUsedSuffix}` : ''}
                        </option>
                      )
                    })}
                  </select>
                </div>
              </div>

              <div className="flex flex-col gap-1.5 md:col-span-2">
                <label className="text-[13px] font-bold text-[#1F2937]">{t.zoomLink}</label>
                <input
                  type="text"
                  value={form.zoom_link}
                  onChange={(e) => handleZoomLinkChange(e.target.value)}
                  placeholder={t.zoomLinkPh}
                  className={`${inputCls} font-mono`}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-bold text-[#1F2937]">{t.meetingId}</label>
                <input
                  value={form.zoom_meeting_id}
                  onChange={(e) => setForm((f) => ({ ...f, zoom_meeting_id: e.target.value }))}
                  placeholder={t.meetingIdPh}
                  className={`${inputCls} font-mono`}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label className="text-[13px] font-bold text-[#1F2937]">{t.passcode}</label>
                  <input
                    value={form.zoom_passcode}
                    onChange={(e) => setForm((f) => ({ ...f, zoom_passcode: e.target.value }))}
                    placeholder={t.passcodePh}
                    className={`${inputCls} font-mono`}
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[13px] font-bold text-[#1F2937]">{t.scheduledAt}</label>
                  <input
                    type="datetime-local"
                    value={form.scheduled_at}
                    onChange={(e) => setForm((f) => ({ ...f, scheduled_at: e.target.value }))}
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5 md:col-span-2">
                <label className="text-[13px] font-bold text-[#1F2937]">{t.description}</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  placeholder={t.descriptionPh}
                  className="px-3.5 py-2.5 rounded-[10px] border border-[#C7C7CF] bg-white text-sm text-[#1F2937] focus:outline-none focus:border-[#0D47A1] transition w-full resize-none"
                />
              </div>

              <div className="md:col-span-2 flex justify-end">
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-11 px-6 rounded-xl border-0 bg-[#0D47A1] text-white font-bold text-sm cursor-pointer hover:bg-[#0a3880] transition disabled:opacity-60 inline-flex items-center gap-2"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M15 10l4.553-2.276A1 1 0 0 1 21 8.618v6.764a1 1 0 0 1-1.447.894L15 14v-4z M3 6h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  {submitting ? t.saving : (editingId ? t.submitSave : t.submitCreate)}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* Scheduled Zoom Sessions (berdasarkan jadwal terdekat duluan) */}
        {!loading && scheduledSessions.length > 0 && (
          <section className="flex flex-col gap-3">
            <h2 className="m-0 text-[18px] font-extrabold text-[#1F2937]">{t.scheduledTitle}</h2>
            <div className="grid grid-cols-1 gap-4">
              {scheduledSessions.map((s) => renderSessionCard(s, true))}
            </div>
          </section>
        )}

        {/* Live Zoom Sessions */}
        <section className="flex flex-col gap-3">
          <h2 className="m-0 text-[18px] font-extrabold text-[#1F2937]">{t.activeTitle}</h2>

          {loading ? (
            <div className="bg-white border border-[#E6E6EA] rounded-[18px] p-6 flex items-center gap-3 text-sm text-[#5F6368]">
              <div className="w-4 h-4 border-2 border-[#0D47A1] border-t-transparent rounded-full animate-spin" />
              {t.loading}
            </div>
          ) : liveSessions.length === 0 ? (
            <div className="bg-white border border-[#E6E6EA] rounded-[18px] p-6 text-sm text-[#5F6368]">
              {isTutorOrAdmin ? t.noActiveTutor : t.noActiveStudent}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {liveSessions.map((s) => renderSessionCard(s, false))}
            </div>
          )}
        </section>

        {/* Ended / History Zoom Sessions */}
        {endedSessions.length > 0 && (
          <section className="flex flex-col gap-3">
            <h2 className="m-0 text-[16px] font-extrabold text-[#1F2937]">{t.endedTitle}</h2>
            <div className="bg-white border border-[#E6E6EA] rounded-[18px] overflow-hidden">
              {endedSessions.map((s) => {
                const hasRecording = Boolean(s.recording_path || s.material_id)
                const isExternalUrl = Boolean(s.recording_path && /^https?:\/\//i.test(s.recording_path))
                return (
                  <div
                    key={s.id}
                    className="px-5 py-4 border-b border-[#F2F2F5] last:border-0 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="flex flex-col gap-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#F2F2F5] text-[#4A4A55]">
                          {t.endedBadge}
                        </span>
                        {(s.classroom_name || s.subject_name) && (
                          <span className="text-xs font-semibold text-[#5F6368]">
                            {[s.classroom_name, s.subject_name].filter(Boolean).join(' · ')}
                          </span>
                        )}
                        {s.week_number && (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#EEF4FF] text-[#0D47A1]">
                            {t.weekPrefix} {s.week_number}
                          </span>
                        )}
                        {s.material_id && (
                          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#E6F4EA] text-[#1E6B3A]">
                            {t.recSaved}
                          </span>
                        )}
                      </div>
                      <span className="font-bold text-sm text-[#1F2937]">{s.title}</span>
                      <span className="text-xs text-[#5F6368]">
                        {t.tutorLabel}: {s.tutor_name} · {formatDateTime(s.scheduled_at || s.ended_at || s.started_at, lang)}
                      </span>
                      {isExternalUrl && (
                        <a
                          href={s.recording_path}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-mono text-[#0D47A1] hover:underline break-all sm:truncate max-w-full sm:max-w-[460px]"
                        >
                          {s.recording_path}
                        </a>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 flex-none">
                      {hasRecording && (
                        <button
                          type="button"
                          onClick={() => handleOpenRecording(s)}
                          className="h-9 px-3.5 rounded-lg border-0 bg-[#0D47A1] text-white font-bold text-xs cursor-pointer hover:bg-[#0a3880] inline-flex items-center gap-1.5"
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
                            <polygon points="5 3 19 12 5 21 5 3" fill="currentColor" />
                          </svg>
                          {t.watchRec}
                        </button>
                      )}
                      {isTutorOrAdmin && !s.material_id && (
                        <button
                          type="button"
                          onClick={() => openRecModal(s)}
                          className="h-9 px-3 rounded-lg border border-[#C7C7CF] bg-white text-[#0D47A1] font-semibold text-xs cursor-pointer hover:bg-[#EEF4FF]"
                        >
                          {t.recBtn}
                        </button>
                      )}
                      {isTutorOrAdmin && (
                        <button
                          type="button"
                          onClick={() => handleDeleteSession(s)}
                          className="h-9 px-3 rounded-lg border border-[#E6E6EA] bg-white text-[#8A1C12] font-semibold text-xs cursor-pointer hover:bg-[#FDE7E5]"
                        >
                          {t.deleteBtn}
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        )}
      </div>

      {/* Modal Upload / Save Recording Link */}
      {recSession && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
          onClick={() => setRecSession(null)}
        >
          <div
            className="bg-white rounded-2xl border border-[#E6E6EA] max-w-[480px] w-full p-6 flex flex-col gap-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="m-0 text-lg font-extrabold text-[#1F2937]">{t.recModalTitle}</h3>
                <p className="m-0 text-xs text-[#5F6368] mt-0.5">{recSession.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setRecSession(null)}
                className="w-8 h-8 rounded-lg border-0 bg-[#F3F6FA] text-[#4A4A55] font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            {recError && (
              <div role="alert" className="px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                {recError}
              </div>
            )}

            <form onSubmit={handleSaveRecording} className="flex flex-col gap-3.5">
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-bold text-[#1F2937]">{t.recUrlLabel}</label>
                <input
                  type="url"
                  value={recUrl}
                  onChange={(e) => {
                    setRecUrl(e.target.value)
                    if (e.target.value) setRecFile(null)
                  }}
                  placeholder={t.recUrlPh}
                  className={`${inputCls} font-mono`}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-bold text-[#1F2937]">{t.recFileLabel}</label>
                <input
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
                  onChange={(e) => {
                    const f = e.target.files?.[0] ?? null
                    setRecFile(f)
                    if (f) setRecUrl('')
                  }}
                  className="text-xs text-[#5F6368]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRecSession(null)}
                  className="h-10 px-4 rounded-xl border border-[#C7C7CF] bg-white text-[#1F2937] font-semibold text-sm cursor-pointer"
                >
                  {t.cancelEdit}
                </button>
                <button
                  type="submit"
                  disabled={recSaving}
                  className="h-10 px-5 rounded-xl border-0 bg-[#0D47A1] text-white font-bold text-sm cursor-pointer hover:bg-[#0a3880] disabled:opacity-60"
                >
                  {recSaving ? t.recSaving : t.recSaveBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  )
}
