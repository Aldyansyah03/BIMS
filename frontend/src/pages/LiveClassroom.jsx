import { useState, useEffect, useRef, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { useLang } from '../hooks/useLang'
import StudentLayout from '../components/layout/StudentLayout'
import TutorLayout from '../components/layout/TutorLayout'
import {
  getLiveClasses,
  createLiveClass,
  joinLiveClass,
  heartbeatLiveClass,
  sendLiveSignal,
  sendLiveChat,
  leaveLiveClass,
  endLiveClass,
  uploadLiveRecording,
} from '../services/liveClassService'

const DEFAULT_ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
]

const SOFT_VIDEO_CONSTRAINTS = {
  facingMode: 'user',
  width: { ideal: 480 },
  height: { ideal: 360 },
  frameRate: { ideal: 20 },
}

const AUDIO_CONSTRAINTS = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
}

const ICE_SERVERS = {
  iceServers: (() => {
    try {
      const envIce = import.meta.env.VITE_ICE_SERVERS
      if (envIce) return JSON.parse(envIce)
    } catch { /* fallback */ }
    return DEFAULT_ICE_SERVERS
  })(),
}

const TEXT = {
  en: {
    title: 'Online Classroom',
    subtitle: 'Live video, audio, screen sharing, and class chat directly inside BIMS — no external app needed.',
    startCard: 'Open Online Classroom',
    sessionTitle: 'Session topic',
    sessionPlaceholder: 'e.g. Live Session: Linear Algebra',
    targetClass: 'Class / Subject',
    allBimbel: 'All Students in Bimbel',
    startBtn: 'Start Live Class',
    starting: 'Starting…',
    activeRooms: 'Active Online Classrooms',
    noRoomsTutor: 'No active online classrooms right now. Start one above.',
    noRoomsStudent: 'No live classes are running for your classes right now.',
    joinBtn: 'Join Classroom',
    endBtn: 'End Class',
    refresh: 'Refresh',
    participants: 'Participants',
    chat: 'Class Chat',
    send: 'Send',
    chatPlaceholder: 'Write a message to the class…',
    noChat: 'No messages yet. Say hello!',
    leave: 'Leave',
    micOn: 'Mic On',
    micOff: 'Muted',
    camOn: 'Cam On',
    camOff: 'Cam Off',
    shareScreen: 'Share Screen',
    stopShare: 'Stop Sharing',
    raiseHand: 'Raise Hand',
    lowerHand: 'Lower Hand',
    you: 'You',
    tutor: 'Tutor',
    student: 'Student',
    endedTitle: 'Online Class Ended',
    endedDesc: 'This live session has been ended by the tutor.',
    backLobby: 'Back to Lobby',
    mediaFallback: 'Camera/mic not detected or permission denied — joined in viewer & chat mode.',
  },
  id: {
    title: 'Ruang Kelas Online',
    subtitle: 'Kelas tatap muka video, audio, share screen, dan live chat langsung di website BIMS tanpa aplikasi tambahan.',
    startCard: 'Buka Kelas Online Baru',
    sessionTitle: 'Judul pertemuan',
    sessionPlaceholder: 'Contoh: Pertemuan Live Aljabar Linear',
    targetClass: 'Kelas / Mata Pelajaran',
    allBimbel: 'Semua Siswa Bimbel',
    startBtn: 'Mulai Kelas Online',
    starting: 'Membuka ruangan…',
    activeRooms: 'Ruangan Kelas Online Aktif',
    noRoomsTutor: 'Belum ada kelas online yang sedang berlangsung. Buka kelas baru di atas.',
    noRoomsStudent: 'Belum ada kelas online yang sedang berlangsung untuk kelas kamu saat ini.',
    joinBtn: 'Masuk Kelas Online',
    endBtn: 'Akhiri Kelas',
    refresh: 'Muat ulang',
    participants: 'Peserta',
    chat: 'Chat Kelas',
    send: 'Kirim',
    chatPlaceholder: 'Tulis pesan untuk kelas…',
    noChat: 'Belum ada pesan. Sapa teman atau tutor di sini!',
    leave: 'Keluar',
    micOn: 'Mic Aktif',
    micOff: 'Mic Mati',
    camOn: 'Kamera Aktif',
    camOff: 'Kamera Mati',
    shareScreen: 'Share Screen',
    stopShare: 'Stop Share',
    raiseHand: 'Angkat Tangan',
    lowerHand: 'Turunkan Tangan',
    you: 'Kamu',
    tutor: 'Tutor',
    student: 'Siswa',
    endedTitle: 'Kelas Online Telah Berakhir',
    endedDesc: 'Sesi tatap muka ini telah diakhiri oleh tutor.',
    backLobby: 'Kembali ke Daftar Kelas Online',
    mediaFallback: 'Kamera/mikrofon tidak terdeteksi atau izin ditolak — masuk dalam mode penonton & chat.',
  },
}

function VideoTile({ stream, name, role, isLocal, isMicOn, isCamOn, isHandRaised, isSharing, connState, forceUnmuteTick, onAudioBlocked, t }) {
  const videoRef = useRef(null)
  const onAudioBlockedRef = useRef(onAudioBlocked)
  const [, setTrackRev] = useState(0)
  const [hasFrame, setHasFrame] = useState(false)

  useEffect(() => {
    onAudioBlockedRef.current = onAudioBlocked
  }, [onAudioBlocked])

  useEffect(() => {
    const el = videoRef.current
    if (!el) return
    if (stream && el.srcObject !== stream) {
      el.srcObject = stream
    }
    if (!stream) {
      setHasFrame(false)
      return
    }

    const bump = () => {
      if (!stream.getVideoTracks().some((tr) => tr.readyState === 'live' && !tr.muted && tr.enabled)) {
        if (!videoRef.current || videoRef.current.videoWidth === 0) setHasFrame(false)
      }
      setTrackRev((n) => n + 1)
    }
    const cleanups = []
    stream.getTracks().forEach((tr) => {
      tr.addEventListener('unmute', bump)
      tr.addEventListener('mute', bump)
      tr.addEventListener('ended', bump)
      cleanups.push(() => {
        tr.removeEventListener('unmute', bump)
        tr.removeEventListener('mute', bump)
        tr.removeEventListener('ended', bump)
      })
    })
    stream.addEventListener('addtrack', bump)
    stream.addEventListener('removetrack', bump)
    return () => {
      stream.removeEventListener('addtrack', bump)
      stream.removeEventListener('removetrack', bump)
      cleanups.forEach((fn) => fn())
    }
  }, [stream])

  const videoTracks = stream ? stream.getVideoTracks().filter((tr) => tr.readyState !== 'ended') : []
  const hasVideoTrack = videoTracks.some((tr) => tr.enabled)
  const hasReceivingVideo = !isLocal && videoTracks.some((tr) => tr.readyState === 'live' && !tr.muted)
  const showVideo = isLocal
    ? (hasVideoTrack && (isCamOn || isSharing))
    : (hasVideoTrack && (isCamOn || isSharing || hasReceivingVideo) && (hasFrame || hasReceivingVideo))
  const initials = (name || '?').split(' ').slice(0, 2).map((w) => w[0]?.toUpperCase()).join('')

  const remoteStatusLabel = (() => {
    if (isLocal) return t.camOff
    if (!isCamOn && !isSharing && !hasReceivingVideo) return t.camOff
    if (connState === 'failed' || connState === 'disconnected') {
      return 'Jaringan terblokir NAT (butuh TURN / coba WiFi sama)'
    }
    if (connState === 'connected' || connState === 'completed') return 'Memuat video…'
    return 'Menghubungkan video…'
  })()

  useEffect(() => {
    const el = videoRef.current
    if (!el || !stream) return
    if (!isLocal) el.muted = false
    el.play().catch((err) => {
      if (!isLocal && err?.name === 'NotAllowedError') {
        el.muted = true
        el.play().catch(() => {})
        onAudioBlockedRef.current?.()
      }
    })
  }, [stream, showVideo, isLocal, forceUnmuteTick])

  return (
    <div className="relative bg-[#1E293B] rounded-2xl overflow-hidden border border-white/10 aspect-video flex items-center justify-center shadow-lg">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        webkit-playsinline="true"
        muted={isLocal}
        onLoadedMetadata={() => {
          const el = videoRef.current
          if (!el) return
          if (el.videoWidth > 0) setHasFrame(true)
          el.play().catch(() => {
            if (!isLocal) {
              el.muted = true
              el.play().catch(() => {})
              onAudioBlockedRef.current?.()
            }
          })
        }}
        onPlaying={() => {
          if (videoRef.current?.videoWidth > 0) setHasFrame(true)
        }}
        onResize={() => {
          if (videoRef.current?.videoWidth > 0) setHasFrame(true)
        }}
        className={`w-full h-full object-cover transition-opacity duration-150 ${isLocal && !isSharing ? 'scale-x-[-1]' : ''} ${showVideo ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
      />

      {!showVideo && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-4 text-center">
          <div className="w-16 h-16 rounded-full bg-[#1565C0] text-white font-extrabold text-[22px] flex items-center justify-center select-none">
            {initials}
          </div>
          <span className="text-[12px] text-slate-400">
            {remoteStatusLabel}
          </span>
        </div>
      )}

      {/* Hand raised badge */}
      {isHandRaised && (
        <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-amber-400 text-slate-900 text-[11px] font-bold flex items-center gap-1 shadow">
          <span aria-hidden="true">✋</span>
          <span>{t.raiseHand}</span>
        </div>
      )}

      {/* Role badge */}
      <div className="absolute top-3 right-3 px-2 py-0.5 rounded-md bg-black/50 backdrop-blur-sm text-[10px] font-bold uppercase tracking-wide text-slate-200">
        {role === 'tutor' ? t.tutor : t.student}
      </div>

      {/* Bottom name + mic indicator */}
      <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2">
        <span className="px-2.5 py-1 rounded-lg bg-black/60 backdrop-blur-sm text-[12px] font-semibold text-white truncate">
          {name}{isLocal ? ` (${t.you})` : ''}
        </span>
        <span className={`w-7 h-7 rounded-lg flex items-center justify-center flex-none ${
          isMicOn ? 'bg-black/60 text-emerald-400' : 'bg-red-600/90 text-white'
        }`}>
          {isMicOn ? (
            <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z M19 10v2a7 7 0 0 1-14 0v-2 M12 19v4 M8 23h8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          ) : (
            <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M1 1l22 22 M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V4a3 3 0 0 0-5.94-.6 M17 16.95A7 7 0 0 1 5 12v-2m14 0v2a7 7 0 0 1-.11 1.23 M12 19v4 M8 23h8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </span>
      </div>
    </div>
  )
}

function LiveRoom({ sessionId, basePath }) {
  const { user } = useAuth()
  const { lang } = useLang()
  const navigate = useNavigate()
  const t = TEXT[lang]

  const isTutorOrAdmin = ['tutor', 'admin_bimbel', 'super_admin'].includes(user?.role)

  const [session, setSession]           = useState(null)
  const [participants, setParticipants] = useState([])
  const [messages, setMessages]         = useState([])
  const [remoteStreams, setRemoteStreams] = useState({}) // { [userId]: MediaStream }
  const [peerStates, setPeerStates]     = useState({}) // { [userId]: string }
  const [audioBlocked, setAudioBlocked] = useState(false)
  const [unmuteTick, setUnmuteTick]     = useState(0)
  const [localStream, setLocalStream]   = useState(null)
  const [micOn, setMicOn]               = useState(true)
  const [camOn, setCamOn]               = useState(true)
  const [handRaised, setHandRaised]     = useState(false)
  const [isSharing, setIsSharing]       = useState(false)
  const [sideTab, setSideTab]           = useState(() => (typeof window !== 'undefined' && window.innerWidth < 768 ? null : 'chat')) // 'chat' | 'participants' | null
  const [chatInput, setChatInput]       = useState('')
  const [sendingChat, setSendingChat]   = useState(false)
  const [chatError, setChatError]       = useState('')
  const [isRecording, setIsRecording]   = useState(false)
  const [recordSeconds, setRecordSeconds] = useState(0)
  const [uploadingRec, setUploadingRec] = useState(false)
  const [ending, setEnding]             = useState(false)
  const [recMsg, setRecMsg]             = useState('')
  const [mediaWarning, setMediaWarning] = useState('')
  const [ended, setEnded]               = useState(false)
  const [error, setError]               = useState('')
  const [loading, setLoading]           = useState(true)

  const localStreamRef      = useRef(null)
  const placeholderStreamRef = useRef(null)
  const screenStreamRef     = useRef(null)
  const recorderRef      = useRef(null)
  const recStreamRef     = useRef(null)
  const recChunksRef     = useRef([])
  const recTimerRef      = useRef(null)
  const serverIceRef        = useRef(null)
  const peersRef            = useRef({}) // { [peerId]: RTCPeerConnection }
  const remoteMediaRef      = useRef({}) // { [peerId]: MediaStream }
  const pendingIceRef       = useRef({}) // { [peerId]: RTCIceCandidateInit[] }
  const outIceQueueRef      = useRef({}) // { [peerId]: RTCIceCandidateInit[] }
  const outIceTimerRef      = useRef({}) // { [peerId]: number }
  const failTimerRef        = useRef({}) // { [peerId]: number }
  const afterSignalRef   = useRef(0)
  const afterMsgRef      = useRef(0)
  const participantsKeyRef = useRef('')
  const tickInFlightRef  = useRef(false)
  const stateRef         = useRef({ micOn: true, camOn: true, isSharing: false, handRaised: false })
  const chatEndRef       = useRef(null)

  useEffect(() => {
    stateRef.current = { micOn, camOn, isSharing, handRaised }
  }, [micOn, camOn, isSharing, handRaised])

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const closePeer = useCallback((peerId) => {
    if (outIceTimerRef.current[peerId]) {
      clearTimeout(outIceTimerRef.current[peerId])
      delete outIceTimerRef.current[peerId]
    }
    if (failTimerRef.current[peerId]) {
      clearTimeout(failTimerRef.current[peerId])
      delete failTimerRef.current[peerId]
    }
    delete outIceQueueRef.current[peerId]
    const pc = peersRef.current[peerId]
    if (pc) {
      try { pc.close() } catch { /* ignore */ }
      delete peersRef.current[peerId]
    }
    delete pendingIceRef.current[peerId]
    delete remoteMediaRef.current[peerId]
    setPeerStates((prev) => {
      if (!prev[peerId]) return prev
      const next = { ...prev }
      delete next[peerId]
      return next
    })
    setRemoteStreams((prev) => {
      if (!prev[peerId]) return prev
      const next = { ...prev }
      delete next[peerId]
      return next
    })
  }, [])

  const createPeerConnection = useCallback((peerId, isInitiator = false) => {
    if (peersRef.current[peerId]) return peersRef.current[peerId]

    const iceConfig = serverIceRef.current ? { iceServers: serverIceRef.current } : ICE_SERVERS
    const pc = new RTCPeerConnection({ ...iceConfig, iceCandidatePoolSize: 2 })
    peersRef.current[peerId] = pc

    const activeScreenTrack = screenStreamRef.current?.getVideoTracks()[0] ?? null
    const localHasVideo = Boolean(localStreamRef.current?.getVideoTracks().length)
    const localHasAudio = Boolean(localStreamRef.current?.getAudioTracks().length)

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        if (track.kind === 'video' && activeScreenTrack) return
        if (track.kind === 'video') track.contentHint = 'motion'
        const sender = pc.addTrack(track, localStreamRef.current)
        if (track.kind === 'video' && sender.getParameters) {
          try {
            const params = sender.getParameters()
            if (!params.encodings || params.encodings.length === 0) params.encodings = [{}]
            params.encodings[0].maxBitrate = 320_000
            params.encodings[0].maxFramerate = 20
            params.degradationPreference = 'maintain-framerate'
            sender.setParameters(params).catch(() => {})
          } catch { /* ignore */ }
        }
      })
    }

    const ensureStream = () => {
      if (localStreamRef.current) return localStreamRef.current
      if (!placeholderStreamRef.current) placeholderStreamRef.current = new MediaStream()
      return placeholderStreamRef.current
    }

    if (activeScreenTrack) {
      activeScreenTrack.contentHint = 'detail'
      pc.addTrack(activeScreenTrack, screenStreamRef.current)
    } else if (isInitiator && !localHasVideo) {
      pc.addTransceiver('video', { direction: 'sendrecv', streams: [ensureStream()] })
    }

    if (isInitiator && !localHasAudio) {
      pc.addTransceiver('audio', { direction: 'recvonly' })
    }

    pc.ontrack = (event) => {
      let ms = remoteMediaRef.current[peerId]
      if (!ms) {
        ms = new MediaStream()
        remoteMediaRef.current[peerId] = ms
      }
      const incomingTrack = event.track
      ms.getTracks()
        .filter((tr) => tr.kind === incomingTrack.kind && tr.id !== incomingTrack.id)
        .forEach((oldTr) => ms.removeTrack(oldTr))
      if (!ms.getTracks().some((tr) => tr.id === incomingTrack.id)) {
        ms.addTrack(incomingTrack)
      }

      const publish = () => {
        setRemoteStreams((prev) => ({ ...prev, [peerId]: new MediaStream(ms.getTracks()) }))
      }
      incomingTrack.onunmute = publish
      publish()
    }

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        const cand = event.candidate.toJSON()
        outIceQueueRef.current[peerId] = [...(outIceQueueRef.current[peerId] ?? []), cand]
        if (!outIceTimerRef.current[peerId]) {
          outIceTimerRef.current[peerId] = setTimeout(() => {
            delete outIceTimerRef.current[peerId]
            const batch = outIceQueueRef.current[peerId] ?? []
            outIceQueueRef.current[peerId] = []
            if (batch.length > 0) {
              sendLiveSignal(sessionId, {
                to_user_id: peerId,
                type: 'ice_batch',
                payload: batch,
              }).catch(() => {})
            }
          }, 150)
        }
      }
    }

    const syncState = () => {
      const st = pc.connectionState || pc.iceConnectionState
      setPeerStates((prev) => (prev[peerId] === st ? prev : { ...prev, [peerId]: st }))
      if (st === 'connected' || st === 'completed') {
        if (failTimerRef.current[peerId]) {
          clearTimeout(failTimerRef.current[peerId])
          delete failTimerRef.current[peerId]
        }
      } else if (st === 'closed') {
        closePeer(peerId)
      } else if (st === 'failed') {
        if (!failTimerRef.current[peerId]) {
          failTimerRef.current[peerId] = setTimeout(() => {
            delete failTimerRef.current[peerId]
            if (peersRef.current[peerId]?.connectionState === 'failed') {
              closePeer(peerId)
            }
          }, 2500)
        }
      }
    }
    pc.onconnectionstatechange = syncState
    pc.oniceconnectionstatechange = syncState

    return pc
  }, [sessionId, closePeer])

  // Init media + join room
  useEffect(() => {
    let alive = true

    async function init() {
      let stream = null
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: SOFT_VIDEO_CONSTRAINTS, audio: AUDIO_CONSTRAINTS })
      } catch {
        try {
          // Retry tanpa constraint frameRate/ukuran jika kamera HP menolak soft constraints
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: AUDIO_CONSTRAINTS })
        } catch {
          try {
            stream = await navigator.mediaDevices.getUserMedia({ audio: AUDIO_CONSTRAINTS })
            setCamOn(false)
          } catch {
            setMicOn(false)
            setCamOn(false)
            setMediaWarning(t.mediaFallback)
          }
        }
      }

      if (!alive) {
        stream?.getTracks().forEach((tr) => tr.stop())
        return
      }

      if (stream) {
        localStreamRef.current = stream
        setLocalStream(stream)
      }

      try {
        const res = await joinLiveClass(sessionId, {
          is_mic_on: Boolean(stream?.getAudioTracks().length),
          is_cam_on: Boolean(stream?.getVideoTracks().length),
        })
        if (!alive) return
        const d = res.data
        if (Array.isArray(d.ice_servers) && d.ice_servers.length > 0) {
          serverIceRef.current = d.ice_servers
        }
        setSession(d.session)
        setParticipants(d.participants ?? [])
        const msgs = d.messages ?? []
        setMessages(msgs)
        if (msgs.length) afterMsgRef.current = msgs[msgs.length - 1].id
      } catch (err) {
        if (!alive) return
        if (err.response?.status === 410) {
          setEnded(true)
        } else {
          setError(err.response?.data?.message || 'Gagal bergabung ke ruangan.')
        }
      } finally {
        if (alive) setLoading(false)
      }
    }

    init()

    return () => {
      alive = false
      leaveLiveClass(sessionId).catch(() => {})
      Object.keys(peersRef.current).forEach((pid) => {
        try { peersRef.current[pid]?.close() } catch { /* ignore */ }
      })
      peersRef.current = {}
      localStreamRef.current?.getTracks().forEach((tr) => tr.stop())
      screenStreamRef.current?.getTracks().forEach((tr) => tr.stop())
    }
  }, [sessionId, t.mediaFallback])

  // Polling heartbeat + WebRTC signaling
  useEffect(() => {
    if (loading || ended || error) return
    const myId = Number(user?.id)
    if (!myId) return

    let cancelled = false

    async function tick() {
      if (cancelled || tickInFlightRef.current) return
      tickInFlightRef.current = true
      try {
        const res = await heartbeatLiveClass(sessionId, {
          is_mic_on: stateRef.current.micOn,
          is_cam_on: stateRef.current.camOn,
          is_sharing: stateRef.current.isSharing,
          is_hand_raised: stateRef.current.handRaised,
          after_signal_id: afterSignalRef.current,
          after_message_id: afterMsgRef.current,
        })
        if (cancelled) return

        const d = res.data
        if (d.status === 'ended') {
          setEnded(true)
          return
        }

        const activeList = d.participants ?? []
        const nextKey = JSON.stringify(activeList)
        if (nextKey !== participantsKeyRef.current) {
          participantsKeyRef.current = nextKey
          setParticipants(activeList)
        }

        const newMsgs = d.messages ?? []
        if (newMsgs.length > 0) {
          afterMsgRef.current = newMsgs[newMsgs.length - 1].id
          setMessages((prev) => {
            const existingIds = new Set(prev.map((m) => m.id))
            const merged = [...prev]
            newMsgs.forEach((m) => { if (!existingIds.has(m.id)) merged.push(m) })
            return merged
          })
        }

        // Bersihkan peer yang sudah keluar
        const activeIds = new Set(activeList.map((p) => Number(p.user_id)))
        Object.keys(peersRef.current).forEach((pid) => {
          if (!activeIds.has(Number(pid))) {
            closePeer(Number(pid))
          }
        })

        // Proses incoming signals lebih dulu (termasuk 'rejoin' agar langsung negosiasi ulang bersih)
        const signals = d.signals ?? []
        for (const sig of signals) {
          if (sig.id > afterSignalRef.current) afterSignalRef.current = sig.id
          const fromId = Number(sig.from_user_id)

          if (sig.type === 'rejoin') {
            closePeer(fromId)
            continue
          }

          const pc = createPeerConnection(fromId, false)

          try {
            const normalizeDesc = (desc) => {
              if (!desc?.sdp) return desc
              let safeSdp = desc.sdp
                .replace(/\r\n/g, '\n')
                .replace(/\r/g, '\n')
                .replace(/msid:- /g, 'msid:bimsstream ')
                .replace(/^a=msid:-$/gm, 'a=msid:bimsstream')
                .replace(/\n/g, '\r\n')
              if (!safeSdp.endsWith('\r\n')) safeSdp += '\r\n'
              return { type: desc.type, sdp: safeSdp }
            }

            if (sig.type === 'offer') {
              await pc.setRemoteDescription(new RTCSessionDescription(normalizeDesc(sig.payload)))
              const queued = pendingIceRef.current[fromId] ?? []
              for (const ice of queued) {
                await pc.addIceCandidate(new RTCIceCandidate(ice))
              }
              pendingIceRef.current[fromId] = []

              const answer = await pc.createAnswer()
              await pc.setLocalDescription(answer)
              await sendLiveSignal(sessionId, {
                to_user_id: fromId,
                type: 'answer',
                payload: pc.localDescription.toJSON(),
              })
            } else if (sig.type === 'answer') {
              if (pc.signalingState === 'have-local-offer') {
                await pc.setRemoteDescription(new RTCSessionDescription(normalizeDesc(sig.payload)))
                const queued = pendingIceRef.current[fromId] ?? []
                for (const ice of queued) {
                  await pc.addIceCandidate(new RTCIceCandidate(ice))
                }
                pendingIceRef.current[fromId] = []
              }
            } else if (sig.type === 'ice') {
              if (pc.remoteDescription) {
                await pc.addIceCandidate(new RTCIceCandidate(sig.payload))
              } else {
                pendingIceRef.current[fromId] = [...(pendingIceRef.current[fromId] ?? []), sig.payload]
              }
            } else if (sig.type === 'ice_batch' && Array.isArray(sig.payload)) {
              for (const cand of sig.payload) {
                if (pc.remoteDescription) {
                  await pc.addIceCandidate(new RTCIceCandidate(cand))
                } else {
                  pendingIceRef.current[fromId] = [...(pendingIceRef.current[fromId] ?? []), cand]
                }
              }
            }
          } catch (sigErr) {
            console.error('[LiveRTC] signal error', sig.type, sigErr)
          }
        }

        // Deterministic initiator: user_id lebih kecil membuat offer
        for (const p of activeList) {
          const peerId = Number(p.user_id)
          if (peerId === myId) continue
          if (!peersRef.current[peerId] && myId < peerId) {
            const pc = createPeerConnection(peerId, true)
            try {
              const offer = await pc.createOffer()
              await pc.setLocalDescription(offer)
              await sendLiveSignal(sessionId, {
                to_user_id: peerId,
                type: 'offer',
                payload: pc.localDescription.toJSON(),
              })
            } catch (offerErr) {
              console.error('[LiveRTC] offer error', offerErr)
            }
          }
        }
      } catch (pollErr) {
        console.error('[LiveRTC] poll error', pollErr)
      } finally {
        tickInFlightRef.current = false
      }
    }

    let nextTimer = null
    const scheduleNext = () => {
      if (cancelled) return
      const pcs = Object.values(peersRef.current)
      const allConnected = pcs.length > 0 && pcs.every((p) => p.connectionState === 'connected')
      const delay = allConnected ? 3500 : 1500
      nextTimer = setTimeout(async () => {
        await tick()
        scheduleNext()
      }, delay)
    }

    tick().then(scheduleNext)
    return () => {
      cancelled = true
      if (nextTimer) clearTimeout(nextTimer)
    }
  }, [loading, ended, error, sessionId, user?.id, createPeerConnection, closePeer])

  const toggleMic = () => {
    const next = !micOn
    localStreamRef.current?.getAudioTracks().forEach((tr) => { tr.enabled = next })
    setMicOn(next)
  }

  const toggleCam = async () => {
    const next = !camOn
    const existingTracks = localStreamRef.current?.getVideoTracks().filter((tr) => tr.readyState !== 'ended') ?? []
    if (next && existingTracks.length === 0) {
      try {
        let camStream
        try {
          camStream = await navigator.mediaDevices.getUserMedia({ video: SOFT_VIDEO_CONSTRAINTS })
        } catch {
          camStream = await navigator.mediaDevices.getUserMedia({ video: true })
        }
        const newTrack = camStream.getVideoTracks()[0]
        if (newTrack) {
          newTrack.contentHint = 'motion'
          if (!localStreamRef.current) {
            localStreamRef.current = new MediaStream([newTrack])
          } else {
            localStreamRef.current.addTrack(newTrack)
          }
          setLocalStream(new MediaStream(localStreamRef.current.getTracks()))
          if (!isSharing) {
            await replaceVideoTrackForPeers(newTrack)
          }
          setCamOn(true)
          return
        }
      } catch {
        setMediaWarning(t.mediaFallback)
        return
      }
    }
    localStreamRef.current?.getVideoTracks().forEach((tr) => { tr.enabled = next })
    setCamOn(next)
  }

  const replaceVideoTrackForPeers = async (newTrack) => {
    const entries = Object.entries(peersRef.current)
    for (const [peerId, pc] of entries) {
      const videoTransceiver = pc.getTransceivers().find((tr) => tr.receiver?.track?.kind === 'video')
      const sender = pc.getSenders().find((s) => s.track?.kind === 'video') || videoTransceiver?.sender

      if (sender) {
        const hadTrack = Boolean(sender.track)
        if (videoTransceiver && newTrack) {
          videoTransceiver.direction = 'sendrecv'
        }
        await sender.replaceTrack(newTrack).catch(() => {})
        if (!hadTrack && newTrack) {
          try {
            const offer = await pc.createOffer()
            await pc.setLocalDescription(offer)
            await sendLiveSignal(sessionId, {
              to_user_id: Number(peerId),
              type: 'offer',
              payload: pc.localDescription.toJSON(),
            })
          } catch { /* ignore */ }
        }
      } else if (newTrack) {
        const fallbackStream = screenStreamRef.current || localStreamRef.current || new MediaStream([newTrack])
        pc.addTrack(newTrack, fallbackStream)
        try {
          const offer = await pc.createOffer()
          await pc.setLocalDescription(offer)
          await sendLiveSignal(sessionId, {
            to_user_id: Number(peerId),
            type: 'offer',
            payload: pc.localDescription.toJSON(),
          })
        } catch { /* ignore */ }
      }
    }
  }

  const toggleShareScreen = async () => {
    if (isSharing) {
      screenStreamRef.current?.getTracks().forEach((tr) => tr.stop())
      screenStreamRef.current = null
      setIsSharing(false)
      const camTrack = localStreamRef.current?.getVideoTracks()[0] ?? null
      await replaceVideoTrackForPeers(camTrack)
      if (localStreamRef.current) setLocalStream(localStreamRef.current)
      return
    }

    try {
      const screen = await navigator.mediaDevices.getDisplayMedia({ video: true })
      const screenTrack = screen.getVideoTracks()[0]
      if (!screenTrack) return
      screenStreamRef.current = screen
      setIsSharing(true)
      await replaceVideoTrackForPeers(screenTrack)

      const previewStream = new MediaStream([screenTrack])
      setLocalStream(previewStream)

      screenTrack.onended = async () => {
        screenStreamRef.current = null
        setIsSharing(false)
        const camTrack = localStreamRef.current?.getVideoTracks()[0] ?? null
        await replaceVideoTrackForPeers(camTrack)
        if (localStreamRef.current) setLocalStream(localStreamRef.current)
      }
    } catch { /* user cancelled screen picker */ }
  }

  const handleSendChat = async (e) => {
    e.preventDefault()
    const msg = chatInput.trim()
    if (!msg || sendingChat) return
    setSendingChat(true)
    setChatError('')
    try {
      const res = await sendLiveChat(sessionId, msg)
      const created = res.data?.data
      setChatInput('')
      if (created) {
        if (created.id > afterMsgRef.current) afterMsgRef.current = created.id
        setMessages((prev) => (prev.some((m) => m.id === created.id) ? prev : [...prev, created]))
      }
    } catch (err) {
      setChatError(err.response?.data?.message || (lang === 'id' ? 'Gagal mengirim pesan.' : 'Failed to send message.'))
    } finally {
      setSendingChat(false)
    }
  }

  const uploadRecordedBlob = async (blob) => {
    if (!blob || blob.size === 0) return
    setUploadingRec(true)
    setRecMsg(lang === 'id' ? 'Menyimpan rekaman ke pertemuan mingguan…' : 'Saving recording to weekly materials…')
    try {
      const fd = new FormData()
      fd.append('video', blob, `rekaman-kelas-${sessionId}-${Date.now()}.webm`)
      const res = await uploadLiveRecording(sessionId, fd)
      setRecMsg(res.data?.message || (lang === 'id' ? 'Rekaman berhasil disimpan.' : 'Recording saved.'))
    } catch (err) {
      setRecMsg(err.response?.data?.message || (lang === 'id' ? 'Gagal mengunggah rekaman.' : 'Failed to upload recording.'))
    } finally {
      setUploadingRec(false)
    }
  }

  const stopRecording = () => new Promise((resolve) => {
    if (recTimerRef.current) {
      clearInterval(recTimerRef.current)
      recTimerRef.current = null
    }
    const mr = recorderRef.current
    if (!mr || mr.state === 'inactive') {
      setIsRecording(false)
      resolve()
      return
    }
    mr.onstop = async () => {
      setIsRecording(false)
      recStreamRef.current?.getTracks().forEach((tr) => tr.stop())
      recStreamRef.current = null
      const blob = new Blob(recChunksRef.current, { type: mr.mimeType || 'video/webm' })
      recChunksRef.current = []
      await uploadRecordedBlob(blob)
      resolve()
    }
    mr.stop()
  })

  const toggleRecording = async () => {
    if (isRecording) {
      await stopRecording()
      return
    }

    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true,
        preferCurrentTab: true,
      })

      const tracks = [...displayStream.getVideoTracks()]
      const audioTracks = [...displayStream.getAudioTracks()]
      const micTrack = localStreamRef.current?.getAudioTracks()[0]

      if (micTrack && audioTracks.length > 0) {
        const ctx = new AudioContext()
        const dest = ctx.createMediaStreamDestination()
        ctx.createMediaStreamSource(new MediaStream([audioTracks[0]])).connect(dest)
        ctx.createMediaStreamSource(new MediaStream([micTrack])).connect(dest)
        tracks.push(...dest.stream.getAudioTracks())
      } else if (audioTracks.length > 0) {
        tracks.push(audioTracks[0])
      } else if (micTrack) {
        tracks.push(micTrack)
      }

      const mixed = new MediaStream(tracks)
      recStreamRef.current = displayStream
      recChunksRef.current = []

      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
        ? 'video/webm;codecs=vp8,opus'
        : 'video/webm'
      const mr = new MediaRecorder(mixed, { mimeType })
      recorderRef.current = mr

      mr.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) recChunksRef.current.push(ev.data)
      }

      displayStream.getVideoTracks()[0].onended = () => {
        if (recorderRef.current && recorderRef.current.state !== 'inactive') {
          stopRecording()
        }
      }

      mr.start(1000)
      setRecordSeconds(0)
      setRecMsg('')
      setIsRecording(true)
      recTimerRef.current = setInterval(() => setRecordSeconds((s) => s + 1), 1000)
    } catch {
      /* user cancelled screen capture */
    }
  }

  const cleanupLocalMedia = () => {
    Object.keys(peersRef.current).forEach((pid) => {
      try { peersRef.current[pid]?.close() } catch { /* ignore */ }
    })
    peersRef.current = {}
    localStreamRef.current?.getTracks().forEach((tr) => tr.stop())
    screenStreamRef.current?.getTracks().forEach((tr) => tr.stop())
  }

  const handleLeave = async () => {
    if (isRecording) await stopRecording()
    cleanupLocalMedia()
    leaveLiveClass(sessionId).catch(() => {})
    navigate(basePath, { replace: true })
  }

  const handleEndClass = async () => {
    if (ending) return
    setEnding(true)
    setError('')
    try {
      if (isRecording) await stopRecording()
      await endLiveClass(sessionId)
      cleanupLocalMedia()
      navigate(basePath, { replace: true })
    } catch (err) {
      setError(err.response?.data?.message || (lang === 'id' ? 'Gagal mengakhiri kelas.' : 'Failed to end class.'))
      setEnding(false)
    }
  }

  if (ended) {
    return (
      <div className="min-h-screen bg-[#0F172A] text-white flex items-center justify-center p-6">
        <div className="bg-[#1E293B] border border-white/10 rounded-2xl p-8 max-w-md w-full text-center">
          <div className="w-14 h-14 rounded-2xl bg-[#1565C0]/20 text-[#60A5FA] flex items-center justify-center mx-auto mb-4">
            <svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M15 10l4.553-2.276A1 1 0 0 1 21 8.618v6.764a1 1 0 0 1-1.447.894L15 14v-4z M3 6h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <h2 className="m-0 text-[20px] font-extrabold">{t.endedTitle}</h2>
          <p className="text-[14px] text-slate-300 mt-2 mb-6">{t.endedDesc}</p>
          <button
            type="button"
            onClick={() => navigate(basePath)}
            className="w-full py-2.5 px-4 rounded-xl bg-[#1565C0] text-white font-semibold text-[14px] border-0 cursor-pointer hover:bg-[#0D47A1]"
          >
            {t.backLobby}
          </button>
        </div>
      </div>
    )
  }

  const remoteParticipants = participants.filter((p) => Number(p.user_id) !== Number(user?.id))
  const totalTiles = 1 + remoteParticipants.length
  const gridCols = totalTiles === 1 ? 'grid-cols-1 max-w-3xl mx-auto w-full' : totalTiles === 2 ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'

  return (
    <div className="h-screen bg-[#0F172A] text-white flex flex-col overflow-hidden font-['Plus_Jakarta_Sans',system-ui,sans-serif]">
      {/* Top Bar */}
      <header className="flex-none px-5 py-3 bg-[#1E293B] border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-500/20 text-red-400 text-[11px] font-extrabold uppercase tracking-wider">
            <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
            LIVE
          </span>
          <div className="min-w-0">
            <h1 className="m-0 text-[15px] font-bold truncate">{session?.title ?? t.title}</h1>
            <p className="m-0 text-[12px] text-slate-400 truncate">
              {[
                session?.classroom_name,
                session?.subject_name,
                session?.week_number ? `${lang === 'id' ? 'Minggu Ke-' : 'Week '}${session.week_number}` : null,
                session?.tutor_name,
              ].filter(Boolean).join(' · ')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {audioBlocked && (
            <button
              type="button"
              onClick={() => { setAudioBlocked(false); setUnmuteTick((n) => n + 1) }}
              className="px-3 py-1 rounded-full bg-amber-400 text-slate-900 text-[11px] font-bold border-0 cursor-pointer hover:bg-amber-300"
            >
              🔊 {lang === 'id' ? 'Aktifkan Suara' : 'Unmute Audio'}
            </button>
          )}
          {isRecording && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-600 text-white font-mono text-[11px] font-bold">
              <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
              REC {String(Math.floor(recordSeconds / 60)).padStart(2, '0')}:{String(recordSeconds % 60).padStart(2, '0')}
            </span>
          )}
          {session?.room_code && (
            <span className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 font-mono text-[12px] text-slate-300">
              {session.room_code}
            </span>
          )}
          <span className="px-2.5 py-1 rounded-lg bg-white/5 text-[12px] text-slate-300 font-semibold">
            {participants.length || 1} {t.participants}
          </span>
        </div>
      </header>

      {mediaWarning && (
        <div className="bg-amber-500/15 border-b border-amber-500/30 px-5 py-2 text-[12px] text-amber-200 text-center">
          {mediaWarning}
        </div>
      )}

      {recMsg && (
        <div className="bg-emerald-500/15 border-b border-emerald-500/30 px-5 py-2 text-[12px] text-emerald-200 text-center">
          {recMsg}
        </div>
      )}

      {error && (
        <div className="bg-red-500/20 border-b border-red-500/30 px-5 py-2.5 text-[13px] text-red-200 text-center">
          {error}
        </div>
      )}

      {/* Main Content: Video Grid + Side Panel */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <main className="flex-1 p-4 overflow-y-auto flex items-center justify-center">
          <div className={`grid ${gridCols} gap-4 w-full`}>
            <VideoTile
              stream={localStream}
              name={user?.name ?? t.you}
              role={user?.role}
              isLocal
              isMicOn={micOn}
              isCamOn={camOn}
              isHandRaised={handRaised}
              isSharing={isSharing}
              t={t}
            />
            {remoteParticipants.map((p) => (
              <VideoTile
                key={p.user_id}
                stream={remoteStreams[p.user_id] ?? null}
                name={p.name}
                role={p.role}
                isLocal={false}
                isMicOn={p.is_mic_on}
                isCamOn={p.is_cam_on}
                isHandRaised={p.is_hand_raised}
                isSharing={Boolean(p.is_sharing)}
                connState={peerStates[p.user_id]}
                forceUnmuteTick={unmuteTick}
                onAudioBlocked={() => setAudioBlocked(true)}
                t={t}
              />
            ))}
          </div>
        </main>

        {/* Side Panel (drawer full-screen di HP, sidebar 320px di desktop) */}
        {sideTab && (
          <aside className="fixed inset-x-0 top-14 bottom-16 z-30 md:static md:w-80 flex-none min-h-0 bg-[#1E293B] border-l border-white/10 flex flex-col">
            <div className="flex items-center border-b border-white/10">
              <button
                type="button"
                onClick={() => setSideTab('chat')}
                className={`flex-1 py-3 text-[13px] font-bold border-0 cursor-pointer bg-transparent ${
                  sideTab === 'chat' ? 'text-white border-b-2 border-[#60A5FA]' : 'text-slate-400'
                }`}
              >
                {t.chat}
              </button>
              <button
                type="button"
                onClick={() => setSideTab('participants')}
                className={`flex-1 py-3 text-[13px] font-bold border-0 cursor-pointer bg-transparent ${
                  sideTab === 'participants' ? 'text-white border-b-2 border-[#60A5FA]' : 'text-slate-400'
                }`}
              >
                {t.participants} ({participants.length})
              </button>
              <button
                type="button"
                onClick={() => setSideTab(null)}
                aria-label="Tutup panel"
                className="md:hidden px-3.5 py-3 text-[14px] font-bold text-slate-300 border-0 bg-transparent cursor-pointer"
              >
                ✕
              </button>
            </div>

            {sideTab === 'chat' ? (
              <>
                <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
                  {messages.length === 0 ? (
                    <p className="text-[12px] text-slate-400 text-center mt-8">{t.noChat}</p>
                  ) : messages.map((m) => {
                    const mine = Number(m.user_id) === Number(user?.id)
                    return (
                      <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                        <span className="text-[10px] text-slate-400 mb-0.5">
                          {mine ? t.you : m.user_name} {m.user_role === 'tutor' ? `(${t.tutor})` : ''}
                        </span>
                        <div className={`px-3 py-2 rounded-xl text-[13px] max-w-[90%] break-words ${
                          mine ? 'bg-[#1565C0] text-white' : 'bg-[#0F172A] text-slate-100'
                        }`}>
                          {m.message}
                        </div>
                      </div>
                    )
                  })}
                  <div ref={chatEndRef} />
                </div>
                {chatError && (
                  <div className="px-3 pt-2 text-[11px] text-red-300">{chatError}</div>
                )}
                <form onSubmit={handleSendChat} className="p-3 border-t border-white/10 flex gap-2">
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder={t.chatPlaceholder}
                    className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#0F172A] border border-white/10 text-[13px] text-white outline-none focus:border-[#60A5FA]"
                  />
                  <button
                    type="submit"
                    disabled={sendingChat}
                    className="px-3.5 py-2 rounded-xl bg-[#1565C0] text-white text-[12px] font-bold border-0 cursor-pointer hover:bg-[#0D47A1] disabled:opacity-60"
                  >
                    {sendingChat ? '…' : t.send}
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 overflow-y-auto p-3.5 space-y-2">
                {participants.map((p) => (
                  <div key={p.user_id} className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[#0F172A]">
                    <div className="min-w-0">
                      <p className="m-0 text-[13px] font-semibold truncate">
                        {p.name}{Number(p.user_id) === Number(user?.id) ? ` (${t.you})` : ''}
                      </p>
                      <p className="m-0 text-[11px] text-slate-400">
                        {p.role === 'tutor' ? t.tutor : t.student}
                        {p.is_hand_raised ? ' · ✋' : ''}
                      </p>
                    </div>
                    <span className={`text-[11px] font-semibold ${p.is_mic_on ? 'text-emerald-400' : 'text-red-400'}`}>
                      {p.is_mic_on ? 'Mic' : 'Mute'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Bottom Controls */}
      <footer className="flex-none px-4 py-3 bg-[#1E293B] border-t border-white/10 flex flex-wrap items-center justify-center gap-2.5">
        <button
          type="button"
          onClick={toggleMic}
          className={`px-4 py-2.5 rounded-xl text-[13px] font-semibold border-0 cursor-pointer transition-colors ${
            micOn ? 'bg-slate-700 text-white hover:bg-slate-600' : 'bg-red-600 text-white hover:bg-red-700'
          }`}
        >
          {micOn ? t.micOn : t.micOff}
        </button>

        <button
          type="button"
          onClick={toggleCam}
          className={`px-4 py-2.5 rounded-xl text-[13px] font-semibold border-0 cursor-pointer transition-colors ${
            camOn ? 'bg-slate-700 text-white hover:bg-slate-600' : 'bg-red-600 text-white hover:bg-red-700'
          }`}
        >
          {camOn ? t.camOn : t.camOff}
        </button>

        <button
          type="button"
          onClick={toggleShareScreen}
          className={`px-4 py-2.5 rounded-xl text-[13px] font-semibold border-0 cursor-pointer transition-colors ${
            isSharing ? 'bg-emerald-600 text-white hover:bg-emerald-700' : 'bg-slate-700 text-white hover:bg-slate-600'
          }`}
        >
          {isSharing ? t.stopShare : t.shareScreen}
        </button>

        {isTutorOrAdmin && (
          <button
            type="button"
            disabled={uploadingRec}
            onClick={toggleRecording}
            className={`px-4 py-2.5 rounded-xl text-[13px] font-semibold border-0 cursor-pointer transition-colors disabled:opacity-60 ${
              isRecording ? 'bg-red-600 text-white hover:bg-red-700' : 'bg-slate-700 text-white hover:bg-slate-600'
            }`}
          >
            {uploadingRec
              ? (lang === 'id' ? 'Menyimpan…' : 'Saving…')
              : isRecording
                ? (lang === 'id' ? '⏹ Stop & Simpan' : '⏹ Stop & Save')
                : (lang === 'id' ? '⏺ Rekam Kelas' : '⏺ Record')}
          </button>
        )}

        <button
          type="button"
          onClick={() => setHandRaised((v) => !v)}
          className={`px-4 py-2.5 rounded-xl text-[13px] font-semibold border-0 cursor-pointer transition-colors ${
            handRaised ? 'bg-amber-400 text-slate-900' : 'bg-slate-700 text-white hover:bg-slate-600'
          }`}
        >
          ✋ {handRaised ? t.lowerHand : t.raiseHand}
        </button>

        <button
          type="button"
          onClick={() => setSideTab((tab) => (tab === 'chat' ? null : 'chat'))}
          className={`px-4 py-2.5 rounded-xl text-[13px] font-semibold border-0 cursor-pointer transition-colors ${
            sideTab === 'chat' ? 'bg-[#1565C0] text-white' : 'bg-slate-700 text-white hover:bg-slate-600'
          }`}
        >
          {t.chat}
        </button>

        <button
          type="button"
          onClick={() => setSideTab((tab) => (tab === 'participants' ? null : 'participants'))}
          className={`px-4 py-2.5 rounded-xl text-[13px] font-semibold border-0 cursor-pointer transition-colors ${
            sideTab === 'participants' ? 'bg-[#1565C0] text-white' : 'bg-slate-700 text-white hover:bg-slate-600'
          }`}
        >
          {t.participants} ({participants.length})
        </button>

        <button
          type="button"
          onClick={handleLeave}
          className="px-4 py-2.5 rounded-xl bg-slate-600 text-white text-[13px] font-semibold border-0 cursor-pointer hover:bg-slate-500"
        >
          {t.leave}
        </button>

        {isTutorOrAdmin && (
          <button
            type="button"
            disabled={ending}
            onClick={handleEndClass}
            className="px-4 py-2.5 rounded-xl bg-red-600 text-white text-[13px] font-bold border-0 cursor-pointer hover:bg-red-700 disabled:opacity-60"
          >
            {ending ? (lang === 'id' ? 'Mengakhiri…' : 'Ending…') : t.endBtn}
          </button>
        )}
      </footer>
    </div>
  )
}

export default function LiveClassroom() {
  const { id } = useParams()
  const { user } = useAuth()
  const { lang, setLang } = useLang()
  const navigate = useNavigate()
  const t = TEXT[lang]

  const isTutorOrAdmin = ['tutor', 'admin_bimbel', 'super_admin'].includes(user?.role)
  const basePath = isTutorOrAdmin ? '/tutor/live' : '/student/live'

  const [sessions, setSessions]   = useState([])
  const [classes, setClasses]     = useState([])
  const [loading, setLoading]     = useState(true)
  const [title, setTitle]         = useState('')
  const [selectedCs, setSelectedCs] = useState('')
  const [weekNumber, setWeekNumber] = useState('1')
  const [creating, setCreating]   = useState(false)
  const [errMsg, setErrMsg]       = useState('')

  const loadLobby = useCallback(() => {
    getLiveClasses()
      .then((res) => {
        const list = res.data?.classes ?? []
        setSessions(res.data?.sessions ?? [])
        setClasses(list)
        if (list.length > 0) {
          const firstVal = list[0].classroom_subject_id
            ? `cs:${list[0].classroom_subject_id}`
            : `cls:${list[0].classroom_id}`
          setSelectedCs((prev) => prev || firstVal)
        }
      })
      .catch(() => setSessions([]))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    if (id) return
    loadLobby()
    const timer = setInterval(loadLobby, 8000)
    return () => clearInterval(timer)
  }, [id, loadLobby])

  if (id) {
    return <LiveRoom sessionId={id} basePath={basePath} />
  }

  const handleCreate = async (e) => {
    e.preventDefault()
    if (!title.trim() || !selectedCs) return
    setCreating(true)
    setErrMsg('')
    try {
      const payload = {
        title: title.trim(),
        week_number: weekNumber ? Number(weekNumber) : null,
      }
      if (selectedCs.startsWith('cs:')) {
        payload.classroom_subject_id = Number(selectedCs.slice(3))
      } else if (selectedCs.startsWith('cls:')) {
        payload.classroom_id = Number(selectedCs.slice(4))
      }
      const res = await createLiveClass(payload)
      const created = res.data?.data
      if (created?.id) {
        navigate(`${basePath}/${created.id}`)
      }
    } catch (err) {
      setErrMsg(err.response?.data?.message || 'Gagal membuka kelas online.')
    } finally {
      setCreating(false)
    }
  }

  const handleEndFromLobby = async (sessionId) => {
    await endLiveClass(sessionId).catch(() => {})
    loadLobby()
  }

  const Layout = isTutorOrAdmin ? TutorLayout : StudentLayout

  return (
    <Layout lang={lang} setLang={setLang}>
      <div className="max-w-[1100px] mx-auto px-6 py-7 pb-16 overflow-y-auto">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
          <div>
            <p className="text-[13px] text-[#9CA3AF] m-0 mb-0.5">{user?.tenant?.name ?? 'BIMS'}</p>
            <h1 className="m-0 text-[24px] font-extrabold text-[#111827]">{t.title}</h1>
            <p className="m-0 text-[14px] text-[#6B7280] mt-1">{t.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={loadLobby}
            className="px-3.5 py-2 rounded-xl border border-[#E5E7EB] bg-white text-[13px] font-semibold text-[#374151] cursor-pointer hover:bg-[#F9FAFB]"
          >
            {t.refresh}
          </button>
        </div>

        {/* Form buka kelas online (khusus Tutor / Admin) */}
        {isTutorOrAdmin && (
          <form onSubmit={handleCreate} className="bg-white rounded-2xl border border-[#E5E7EB] p-5 mb-6">
            <h2 className="m-0 text-[16px] font-bold text-[#111827] mb-3.5">{t.startCard}</h2>
            {errMsg && (
              <div className="mb-3 px-3.5 py-2 rounded-xl bg-red-50 text-red-700 text-[13px]">{errMsg}</div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-5 min-w-0">
                <label className="block text-[12px] font-semibold text-[#4B5563] mb-1">{t.sessionTitle}</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t.sessionPlaceholder}
                  className="w-full box-border px-3.5 py-2.5 rounded-xl border border-[#D1D5DB] text-[14px] outline-none focus:border-[#1565C0]"
                />
              </div>
              <div className="md:col-span-3 min-w-0">
                <label className="block text-[12px] font-semibold text-[#4B5563] mb-1">{t.targetClass}</label>
                <select
                  required
                  value={selectedCs}
                  onChange={(e) => setSelectedCs(e.target.value)}
                  className="w-full box-border px-3.5 py-2.5 rounded-xl border border-[#D1D5DB] bg-white text-[14px] outline-none focus:border-[#1565C0]"
                >
                  {classes.length === 0 ? (
                    <option value="">{lang === 'id' ? 'Belum ada mata pelajaran' : 'No subjects assigned'}</option>
                  ) : classes.map((c) => {
                    const val = c.classroom_subject_id ? `cs:${c.classroom_subject_id}` : `cls:${c.classroom_id}`
                    return (
                      <option key={val} value={val}>
                        {c.classroom_name} — {c.subject_name}
                      </option>
                    )
                  })}
                </select>
              </div>
              <div className="md:col-span-2 min-w-0">
                <label className="block text-[12px] font-semibold text-[#4B5563] mb-1">
                  {lang === 'id' ? 'Minggu Ke-' : 'Week'}
                </label>
                <select
                  value={weekNumber}
                  onChange={(e) => setWeekNumber(e.target.value)}
                  className="w-full box-border px-3.5 py-2.5 rounded-xl border border-[#D1D5DB] bg-white text-[14px] outline-none focus:border-[#1565C0]"
                >
                  <option value="">{lang === 'id' ? 'Umum' : 'General'}</option>
                  {Array.from({ length: 16 }, (_, i) => i + 1).map((w) => (
                    <option key={w} value={String(w)}>
                      {lang === 'id' ? `Minggu Ke-${w}` : `Week ${w}`}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <button
                  type="submit"
                  disabled={creating || classes.length === 0}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#1565C0] text-white font-bold text-[14px] border-0 cursor-pointer hover:bg-[#0D47A1] disabled:opacity-60 whitespace-nowrap"
                >
                  {creating ? t.starting : t.startBtn}
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Daftar Ruangan Aktif */}
        <div className="bg-white rounded-2xl border border-[#E5E7EB] overflow-hidden">
          <div className="px-5 py-3.5 bg-[#F9FAFB] border-b border-[#F3F4F6] flex items-center justify-between">
            <span className="text-[13px] font-bold text-[#111827]">{t.activeRooms}</span>
            <span className="text-[12px] text-[#6B7280]">{sessions.length} aktif</span>
          </div>

          {loading ? (
            <div className="p-10 text-center text-[14px] text-[#9CA3AF]">Memuat…</div>
          ) : sessions.length === 0 ? (
            <div className="p-10 text-center text-[14px] text-[#9CA3AF]">
              {isTutorOrAdmin ? t.noRoomsTutor : t.noRoomsStudent}
            </div>
          ) : (
            <div className="divide-y divide-[#F3F4F6]">
              {sessions.map((s) => (
                <div key={s.id} className="px-5 py-4 flex flex-wrap items-center justify-between gap-4 hover:bg-[#F9FAFB]">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[10px] font-extrabold uppercase">
                        <span className="w-1.5 h-1.5 rounded-full bg-red-600 animate-pulse" />
                        LIVE
                      </span>
                      <span className="font-mono text-[11px] text-[#6B7280] bg-[#F3F4F6] px-2 py-0.5 rounded">
                        {s.room_code}
                      </span>
                      <span className="text-[12px] text-[#6B7280]">
                        {s.participant_count} {t.participants.toLowerCase()}
                      </span>
                    </div>
                    <p className="m-0 text-[15px] font-bold text-[#111827]">{s.title}</p>
                    <p className="m-0 text-[13px] text-[#6B7280] mt-0.5">
                      {[
                        s.classroom_name,
                        s.subject_name,
                        s.week_number ? `${lang === 'id' ? 'Minggu Ke-' : 'Week '}${s.week_number}` : null,
                        `Tutor: ${s.tutor_name}`,
                      ].filter(Boolean).join(' · ')}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => navigate(`${basePath}/${s.id}`)}
                      className="px-4 py-2 rounded-xl bg-[#1565C0] text-white text-[13px] font-bold border-0 cursor-pointer hover:bg-[#0D47A1]"
                    >
                      {t.joinBtn}
                    </button>
                    {isTutorOrAdmin && (
                      <button
                        type="button"
                        onClick={() => handleEndFromLobby(s.id)}
                        className="px-3.5 py-2 rounded-xl bg-red-50 text-red-700 text-[13px] font-semibold border border-red-200 cursor-pointer hover:bg-red-100"
                      >
                        {t.endBtn}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Layout>
  )
}
