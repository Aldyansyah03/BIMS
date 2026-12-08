import { useState, useEffect, useRef, useCallback } from 'react'
import { startExam, saveAnswers, submitExam } from '../services/examService'
import api from '../services/api'

const AUTO_SAVE_INTERVAL_MS = 8_000 // auto-save tiap 8 detik

/**
 * Hook untuk mengelola seluruh state Exam Engine.
 *
 * Flow backend:
 *   1. POST /student/exams/:examId/start  → { attempt: { id, deadline_at, … } }
 *   2. GET  /student/exams/:examId/questions → { questions, exam_title, … }
 *   3. POST /student/exams/:examId/answer   → { question_id, option_id }
 *   4. POST /student/exams/:examId/submit   → { result_id, score, … }
 *
 * @param {string|number} examId - ID ujian dari URL params
 */
export function useExam(examId) {
  // ── Session & soal ──────────────────────────────────────────────────────────
  // examId dipakai sebagai "session ID" – semua endpoint pakai examId
  const [sessionId, setSessionId] = useState(null)   // = examId setelah start
  const [examMeta, setExamMeta]   = useState(null)
  const [questions, setQuestions] = useState([])
  const [totalQ, setTotalQ]       = useState(0)

  // ── Jawaban & flag ──────────────────────────────────────────────────────────
  const [answers, setAnswers]     = useState({})     // { [question_id]: option_id }
  const [flags, setFlags]         = useState({})

  // ── Navigasi ────────────────────────────────────────────────────────────────
  const [curIndex, setCurIndex]   = useState(0)

  // ── Timer ───────────────────────────────────────────────────────────────────
  const [secondsLeft, setSecondsLeft]     = useState(null)
  const [timerStarted, setTimerStarted]   = useState(false)
  const deadlineRef                       = useRef(null)
  const timerRef                          = useRef(null)

  // ── Status UI ───────────────────────────────────────────────────────────────
  const [loading, setLoading]         = useState(Boolean(examId))
  const [error, setError]             = useState(examId ? null : 'Exam ID tidak ditemukan.')
  const [saveStatus, setSaveStatus]   = useState('idle')
  const [submitting, setSubmitting]   = useState(false)

  // ── Refs ─────────────────────────────────────────────────────────────────────
  const answersRef        = useRef({})
  const questionsRef      = useRef([])
  const examIdRef         = useRef(null)
  const autoSaveTimerRef  = useRef(null)
  const essayDebounceRef  = useRef(null)
  const isDirtyRef        = useRef(false)
  const submittingRef     = useRef(false)
  const autoSubmitRef     = useRef(null)

  useEffect(() => { answersRef.current = answers }, [answers])
  useEffect(() => { questionsRef.current = questions }, [questions])
  useEffect(() => { submittingRef.current = submitting }, [submitting])

  // ── 1. Start exam → ambil soal ───────────────────────────────────────────────
  useEffect(() => {
    if (!examId) return
    let cancelled = false

    const init = async () => {
      setLoading(true)
      setError(null)
      try {
        // Langkah 1: mulai sesi (buat attempt)
        const startRes = await startExam(examId)
        if (cancelled) return

        const startData = startRes.data.data ?? startRes.data
        const deadlineAt = startData.deadline_at

        // Langkah 2: ambil soal
        const qRes = await api.get(`/student/exams/${examId}/questions`)
        if (cancelled) return

        const qData = qRes.data.data ?? qRes.data
        const qs = qData.questions ?? []

        // Normalisasi soal ke format yang diharapkan Exam.jsx
        // Backend mengirim options sebagai array { id, letter, text }
        // Exam.jsx mengharapkan options sebagai array { key, text }
        const normalizedQs = qs.map((q, idx) => {
          const isEssay = q.question_type === 'essay' || String(q.text || '').startsWith('[ESSAY] ')
          const isMulti = q.question_type === 'multiple_select'
          return {
            id:            q.id,
            number:        idx + 1,
            text:          String(q.text || '').replace(/^\[ESSAY\]\s*/, ''),
            question_type: isEssay ? 'essay' : isMulti ? 'multiple_select' : 'multiple_choice',
            options:       (q.options ?? []).map((opt) => ({
              key:  opt.letter ?? opt.key,
              text: opt.text,
              id:   opt.id,
            })),
          }
        })

        // Existing answers: { [question_id]: key | key[] | essay text }
        const savedAnswers = qData.saved_answers ?? {}
        const savedMultiAnswers = qData.saved_multi_answers ?? {}
        const savedEssay = qData.saved_essay_answers ?? {}
        const existingAnswers = {}
        for (const [qId, optId] of Object.entries(savedAnswers)) {
          const q = normalizedQs.find((item) => String(item.id) === String(qId))
          const opt = q?.options?.find((o) => String(o.id) === String(optId))
          if (opt) existingAnswers[qId] = opt.key
        }
        for (const [qId, optIds] of Object.entries(savedMultiAnswers)) {
          const q = normalizedQs.find((item) => String(item.id) === String(qId))
          if (q && Array.isArray(optIds)) {
            const keys = optIds
              .map((oid) => q.options?.find((o) => String(o.id) === String(oid))?.key)
              .filter(Boolean)
            if (keys.length > 0) existingAnswers[qId] = keys
          }
        }
        for (const [qId, text] of Object.entries(savedEssay)) {
          if (text) existingAnswers[qId] = text
        }

        examIdRef.current = examId
        setSessionId(examId) // session = examId
        setExamMeta({
          title:   qData.exam_title ?? '',
          subject: qData.subject ?? '',
          class:   qData.class_name ?? '',
        })
        setQuestions(normalizedQs)
        setTotalQ(normalizedQs.length)
        setAnswers(existingAnswers)

        // Set deadline
        if (deadlineAt) {
          const deadline = new Date(deadlineAt)
          deadlineRef.current = deadline
          const diff = Math.max(0, Math.floor((deadline - new Date()) / 1000))
          setSecondsLeft(diff)
          setTimerStarted(true)
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.response?.data?.message ?? err.message ?? 'Gagal memuat ujian.')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    init()
    return () => { cancelled = true }
  }, [examId])

  // ── 2. Countdown timer ───────────────────────────────────────────────────────
  useEffect(() => {
    if (!timerStarted) return

    timerRef.current = setInterval(() => {
      if (!deadlineRef.current) return
      const diff = Math.max(0, Math.floor((deadlineRef.current - new Date()) / 1000))
      setSecondsLeft(diff)

      if (diff === 0) {
        clearInterval(timerRef.current)
        autoSubmitRef.current?.()
      }
    }, 1000)

    return () => clearInterval(timerRef.current)
  }, [timerStarted])

  const saveEssayQuestion = useCallback(async (eId, qId, text) => {
    const qObj = questionsRef.current.find((item) => String(item.id) === String(qId))
    const optA = qObj?.options?.find((o) => o.key === 'A')
    const optB = qObj?.options?.find((o) => o.key === 'B')
    let fallbackOptId = null
    if (optA && optB) {
      const expected = String(optA.text || '').trim().toLowerCase()
      const typed = String(text || '').trim().toLowerCase()
      if (typed !== '') {
        fallbackOptId = (expected === '(jawaban essay)' || typed === expected) ? optA.id : optB.id
      }
    }
    return saveAnswers(eId, {
      question_id: Number(qId),
      ...(fallbackOptId != null ? { option_id: fallbackOptId } : {}),
      essay_answer: String(text || ''),
    })
  }, [])

  // ── 3. Auto-save tiap N detik ────────────────────────────────────────────────
  const doSave = useCallback(async () => {
    const eId = examIdRef.current
    if (!eId || !isDirtyRef.current) return
    setSaveStatus('saving')
    try {
      const ans = answersRef.current
      for (const [qId, key] of Object.entries(ans)) {
        const qObj = questionsRef.current.find((item) => String(item.id) === String(qId))
        const isEssay = qObj?.question_type === 'essay'
        if (isEssay) {
          if (typeof key === 'string') {
            await saveEssayQuestion(eId, qId, key)
          }
        } else if (qObj?.question_type === 'multiple_select' && Array.isArray(key)) {
          const optIds = key
            .map((k) => qObj?.options?.find((o) => o.key === k)?.id)
            .filter((v) => v !== undefined)
          await saveAnswers(eId, { question_id: Number(qId), option_ids: optIds })
        } else {
          const optId =
            qObj?.options?.find((o) => o.key === key)?.id ??
            window.__bimsExamOptionMap?.[qId]?.[key]
          if (optId !== undefined) {
            await saveAnswers(eId, { question_id: Number(qId), option_id: optId })
          }
        }
      }
      isDirtyRef.current = false
      setSaveStatus('saved')
    } catch {
      setSaveStatus('error')
    }
  }, [saveEssayQuestion])

  useEffect(() => {
    if (!sessionId) return
    autoSaveTimerRef.current = setInterval(doSave, AUTO_SAVE_INTERVAL_MS)
    return () => clearInterval(autoSaveTimerRef.current)
  }, [sessionId, doSave])

  // ── 4. Submit handler ────────────────────────────────────────────────────────
  const handleSubmit = useCallback(async () => {
    const eId = examIdRef.current
    if (!eId || submittingRef.current) return null
    submittingRef.current = true
    setSubmitting(true)
    clearInterval(autoSaveTimerRef.current)
    clearTimeout(essayDebounceRef.current)
    clearInterval(timerRef.current)
    try {
      if (isDirtyRef.current) {
        await doSave()
      }
      const res = await submitExam(eId)
      const data = res.data.data ?? res.data
      return data.result_id ?? data.id ?? null
    } catch (err) {
      setError(err.response?.data?.message ?? err.message ?? 'Gagal mengumpulkan ujian.')
      submittingRef.current = false
      setSubmitting(false)
      return null
    }
  }, [doSave])

  autoSubmitRef.current = handleSubmit

  // ── Action helpers ────────────────────────────────────────────────────────────
  /**
   * Simpan jawaban satu soal.
   * @param {number} questionId
   * @param {string} key - huruf pilihan (A/B/C/D/E)
   * @param {number} optionId - id opsi di database
   */
  const setAnswer = useCallback((questionId, key, optionId) => {
    const qObj = questionsRef.current.find((item) => String(item.id) === String(questionId))
    const eId = examIdRef.current

    if (qObj?.question_type === 'multiple_select') {
      const prevKeys = Array.isArray(answersRef.current[questionId]) ? answersRef.current[questionId] : []
      const nextKeys = prevKeys.includes(key)
        ? prevKeys.filter((k) => k !== key)
        : [...prevKeys, key]

      setAnswers((prev) => ({ ...prev, [questionId]: nextKeys }))
      isDirtyRef.current = true
      if (!eId) return

      const nextOptIds = nextKeys
        .map((k) => qObj?.options?.find((o) => o.key === k)?.id)
        .filter((v) => v !== undefined)
      setSaveStatus('saving')
      saveAnswers(eId, { question_id: Number(questionId), option_ids: nextOptIds })
        .then(() => { setSaveStatus('saved') })
        .catch(() => { setSaveStatus('error') })
      return
    }

    setAnswers((prev) => ({ ...prev, [questionId]: key }))
    isDirtyRef.current = true

    // Langsung kirim ke backend (auto-save per jawaban)
    if (!eId) return

    if (optionId !== undefined) {
      setSaveStatus('saving')
      saveAnswers(eId, { question_id: Number(questionId), option_id: optionId })
        .then(() => { setSaveStatus('saved') })
        .catch(() => { setSaveStatus('error') })
    } else if (typeof key === 'string') {
      clearTimeout(essayDebounceRef.current)
      setSaveStatus('saving')
      essayDebounceRef.current = setTimeout(() => {
        saveEssayQuestion(eId, questionId, key)
          .then(() => { setSaveStatus('saved') })
          .catch(() => { setSaveStatus('error') })
      }, 500)
    }
  }, [saveEssayQuestion])

  const toggleFlag = useCallback((questionId) => {
    setFlags((prev) => ({ ...prev, [questionId]: !prev[questionId] }))
  }, [])

  const goTo = useCallback((index) => {
    setCurIndex((_prev) => {
      const max = totalQ - 1
      return Math.max(0, Math.min(index, max < 0 ? 0 : max))
    })
  }, [totalQ])

  // ── Derived ───────────────────────────────────────────────────────────────────
  const formattedTime = secondsLeft === null
    ? '--:--'
    : `${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(secondsLeft % 60).padStart(2, '0')}`

  const isWarning = secondsLeft !== null && secondsLeft <= 300

  return {
    sessionId,
    examMeta,
    questions,
    totalQ,
    answers,
    flags,
    curIndex,
    currentQuestion: questions[curIndex] ?? null,
    answeredCount: Object.values(answers).filter((v) => (
      Array.isArray(v) ? v.length > 0 : (v !== undefined && v !== null && String(v).trim() !== '')
    )).length,
    secondsLeft,
    formattedTime,
    isWarning,
    loading,
    error,
    saveStatus,
    submitting,
    setAnswer,
    toggleFlag,
    goTo,
    goNext: () => goTo(curIndex + 1),
    goPrev: () => goTo(curIndex - 1),
    handleSubmit,
  }
}
