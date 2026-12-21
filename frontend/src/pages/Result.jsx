import { useState, useEffect } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { getExamResult } from '../services/examService'
import { useLang } from '../hooks/useLang'
import { translateNotif } from '../utils/i18n'

// ── Shared style constants ────────────────────────────────────────────────────
const BTN_LANG_ON = 'h-7 sm:h-8 min-w-[34px] sm:min-w-[40px] px-2.5 sm:px-3 rounded-full bg-[#0D47A1] text-white text-xs sm:text-sm font-bold border-0 cursor-pointer'
const BTN_LANG_OFF = 'h-7 sm:h-8 min-w-[34px] sm:min-w-[40px] px-2.5 sm:px-3 rounded-full bg-transparent text-[#1F2937] text-xs sm:text-sm font-bold border-0 cursor-pointer'

// ── ResultHeader component (declared outside Result to avoid re-creation) ─────
function ResultHeader({ lang, onLangChange }) {
  const homeLabel = lang === 'id' ? 'Kembali ke beranda' : 'Back to home'
  const shortHomeLabel = lang === 'id' ? 'Beranda' : 'Home'
  return (
    <header className="bg-white border-b border-[#E6E6EA] sticky top-0 z-40">
      <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-2.5 sm:py-3 flex flex-wrap items-center gap-2 sm:gap-3">
        <Link to="/" className="flex items-center no-underline flex-none">
          <img src="/logo.png" alt="BIMS" className="h-8 sm:h-10 w-auto object-contain" />
        </Link>
        <div className="flex-1" />
        <div className="flex gap-0.5 p-[3px] border border-[#E6E6EA] rounded-full items-center bg-[#F3F6FA]">
          <button type="button" onClick={() => onLangChange('en')} aria-pressed={lang === 'en'} className={lang === 'en' ? BTN_LANG_ON : BTN_LANG_OFF}>EN</button>
          <button type="button" onClick={() => onLangChange('id')} aria-pressed={lang === 'id'} className={lang === 'id' ? BTN_LANG_ON : BTN_LANG_OFF}>ID</button>
        </div>
        <Link
          to="/student"
          className="inline-flex items-center gap-1.5 sm:gap-2 h-9 sm:h-11 px-3 sm:px-4 rounded-xl border border-[#1F2937] text-[#1F2937] no-underline font-bold text-xs sm:text-sm hover:bg-[#F3F6FA] transition whitespace-nowrap"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" className="flex-none sm:w-[18px] sm:h-[18px]">
            <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="sm:hidden">{shortHomeLabel}</span>
          <span className="hidden sm:inline">{homeLabel}</span>
        </Link>
      </div>
    </header>
  )
}

// ── Text strings ──────────────────────────────────────────────────────────────
const TEXT = {
  en: {
    loading: 'Loading result…',
    errorTitle: 'Failed to load result',
    retry: 'Try again',
    finalized: 'Submitted · final score',
    sCorrect: 'Correct', sWrong: 'Wrong', sBlank: 'Unanswered',
    perQ: 'Question by question',
    correct: 'Correct', wrong: 'Wrong', blank: 'Unanswered', q: 'Question',
    keyNote: 'Answer keys stay with your tutor. Ask them in class to go through the questions you missed.',
    history: 'Your recent scores',
    minUsed: 'min used of', submitted: 'Submitted',
    scoreFormula: (c, t, s) => `Score = ${c} correct ÷ ${t} questions × 100 = ${s}`,
  },
  id: {
    loading: 'Memuat hasil ujian…',
    errorTitle: 'Gagal memuat hasil',
    retry: 'Coba lagi',
    finalized: 'Sudah dikumpulkan · skor final',
    sCorrect: 'Benar', sWrong: 'Salah', sBlank: 'Kosong',
    perQ: 'Per soal',
    correct: 'Benar', wrong: 'Salah', blank: 'Kosong', q: 'Soal',
    keyNote: 'Kunci jawaban tetap dipegang tutor. Tanyakan di kelas untuk membahas soal yang terlewat.',
    history: 'Nilai ujian terbaru',
    minUsed: 'menit terpakai dari', submitted: 'Dikumpulkan',
    scoreFormula: (c, t, s) => `Skor = ${c} benar ÷ ${t} soal × 100 = ${s}`,
  },
}

function formatSubmittedAt(iso, lang) {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleString(lang === 'id' ? 'id-ID' : 'en-US', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit', timeZoneName: 'short',
    })
  } catch {
    return iso
  }
}

// ── Main component ────────────────────────────────────────────────────────────
export default function Result() {
  const [searchParams] = useSearchParams()
  const resultId = searchParams.get('id')

  const { lang, setLang } = useLang()
  const t = TEXT[lang]

  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!resultId) {
      setError('Result ID tidak ditemukan.')
      setLoading(false)
      return
    }
    let cancelled = false
    setLoading(true)
    setError(null)
    getExamResult(resultId)
      .then((res) => { if (!cancelled) setResult(res.data.data ?? res.data) })
      .catch((err) => { if (!cancelled) setError(err.response?.data?.message ?? err.message ?? 'Gagal memuat hasil.') })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [resultId])

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F3F6FA] font-['Plus_Jakarta_Sans',system-ui,sans-serif]">
        <ResultHeader lang={lang} onLangChange={setLang} />
        <div className="flex items-center justify-center min-h-[60vh] flex-col gap-4">
          <div className="w-10 h-10 border-4 border-[#0D47A1] border-t-transparent rounded-full animate-spin" />
          <span className="text-[#4A4A55] font-semibold">{t.loading}</span>
        </div>
      </div>
    )
  }

  if (error || !result) {
    return (
      <div className="min-h-screen bg-[#F3F6FA] font-['Plus_Jakarta_Sans',system-ui,sans-serif]">
        <ResultHeader lang={lang} onLangChange={setLang} />
        <div className="flex items-center justify-center min-h-[60vh] flex-col gap-4 px-6 text-center">
          <svg width="48" height="48" viewBox="0 0 24 24" aria-hidden="true" className="text-[#C8102E]">
            <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="2" />
            <path d="M12 8v4 M12 16h.01" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        <p className="font-bold text-[18px]">{t.errorTitle}</p>
        <p className="text-[#5F6368] text-[15px] max-w-[360px]">{translateNotif(error, lang)}</p>
        <div className="flex flex-wrap gap-3 justify-center">
          <Link
            to="/student"
            className="inline-flex items-center h-11 px-5 rounded-[10px] border border-[#1F2937] bg-white text-[#1F2937] no-underline font-bold hover:bg-[#F3F6FA] transition"
          >
            {lang === 'id' ? 'Kembali ke beranda' : 'Back to home'}
          </Link>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="h-11 px-5 rounded-[10px] bg-[#0D47A1] text-white font-bold cursor-pointer border-0 hover:bg-[#0a3880] transition"
          >
            {t.retry}
          </button>
        </div>
        </div>
      </div>
    )
  }

  const {
    exam_title,
    subject,
    submitted_at,
    duration_used_seconds = 0,
    duration_seconds = 3600,
    score,
    correct,
    wrong,
    blank,
    total,
    question_results = [],
    history = [],
  } = result

  const isGraded = result.is_graded !== false
  const minutesUsed = Math.round(duration_used_seconds / 60)
  const minutesTotal = Math.round(duration_seconds / 60)
  const scoreDisplay = isGraded && score != null ? Math.round(score) : null

  const stats = [
    { n: correct, label: t.sCorrect, style: 'flex flex-col gap-0.5 p-2.5 sm:p-3.5 rounded-xl bg-[#E6F4EA] text-[#14532D] text-left min-w-0' },
    { n: wrong, label: t.sWrong, style: 'flex flex-col gap-0.5 p-2.5 sm:p-3.5 rounded-xl bg-[#FDE7E5] text-[#8A1C12] text-left min-w-0' },
    { n: blank, label: t.sBlank, style: 'flex flex-col gap-0.5 p-2.5 sm:p-3.5 rounded-xl bg-[#F2F2F5] text-[#4A4A55] text-left min-w-0' },
  ]

  return (
    <div className="min-h-screen bg-[#F3F6FA] font-['Plus_Jakarta_Sans',system-ui,sans-serif] text-[#1F2937]">
      <ResultHeader lang={lang} onLangChange={setLang} />

      <main className="max-w-[1100px] mx-auto px-4 sm:px-6 py-5 sm:py-8 pb-14 flex flex-col gap-5 sm:gap-6">
        {/* Score card */}
        <section
          aria-labelledby="res-h"
          className="bg-white border border-[#E6E6EA] rounded-[22px] p-4 sm:p-6 md:p-8 flex flex-col sm:flex-row gap-5 sm:gap-6 md:gap-8 items-center"
        >
          {isGraded ? (
            <div
              role="img"
              aria-label={lang === 'id' ? `Skor ${scoreDisplay} dari 100` : `Score ${scoreDisplay} out of 100`}
              className="flex-none w-[152px] h-[152px] sm:w-[176px] sm:h-[176px] md:w-[200px] md:h-[200px] rounded-full flex items-center justify-center"
              style={{
                background: `conic-gradient(#0D47A1 0 ${scoreDisplay}%, #DBEAFE ${scoreDisplay}% 100%)`,
              }}
            >
              <div className="w-[120px] h-[120px] sm:w-[140px] sm:h-[140px] md:w-40 md:h-40 rounded-full bg-white flex flex-col items-center justify-center">
                <span className="font-mono text-[44px] sm:text-[52px] md:text-[60px] font-semibold leading-none">{scoreDisplay}</span>
                <span className="text-xs sm:text-sm text-[#5F6368]">/ 100</span>
              </div>
            </div>
          ) : (
            <div className="flex-none w-[152px] h-[152px] sm:w-[176px] sm:h-[176px] md:w-[200px] md:h-[200px] rounded-full bg-[#FEF3C7] border-4 border-[#F59E0B]/30 flex flex-col items-center justify-center text-center p-4">
              <span className="text-2xl sm:text-3xl mb-1">⏳</span>
              <span className="text-xs sm:text-sm font-extrabold text-[#92400E]">
                {lang === 'id' ? 'Menunggu Koreksi' : 'Pending Grading'}
              </span>
            </div>
          )}

          <div className="w-full sm:flex-1 min-w-0 flex flex-col gap-2.5 sm:gap-3 items-center sm:items-start text-center sm:text-left">
            <span className={`self-center sm:self-start text-[12px] sm:text-[13px] font-bold px-2.5 py-1.5 rounded-full ${
              isGraded ? 'bg-[#E6F4EA] text-[#1E6B3A]' : 'bg-[#FEF3C7] text-[#92400E]'
            }`}>
              {isGraded
                ? t.finalized
                : (lang === 'id' ? 'Sudah dikumpulkan · menunggu koreksi essay oleh tutor' : 'Submitted · pending tutor essay grading')}
            </span>
            <h1 id="res-h" className="m-0 text-[24px] sm:text-[28px] md:text-[32px] font-extrabold tracking-[-0.02em] break-words w-full">
              {exam_title ?? subject ?? '—'}
            </h1>
            <span className="text-[13px] sm:text-[15px] text-[#4A4A55]">
              {t.submitted} {formatSubmittedAt(submitted_at, lang)} · {minutesUsed} {t.minUsed} {minutesTotal}
            </span>
            {isGraded ? (
              <>
                <div className="w-full grid grid-cols-3 gap-2 sm:gap-3 mt-1 sm:mt-2">
                  {stats.map((s) => (
                    <div key={s.label} className={s.style}>
                      <span className="font-mono text-[22px] sm:text-[28px] font-semibold leading-tight">{s.n}</span>
                      <span className="text-[11px] sm:text-[13px] font-semibold truncate">{s.label}</span>
                    </div>
                  ))}
                </div>
                <span className="font-mono text-[12px] sm:text-[13px] text-[#5F6368] break-words">
                  {t.scoreFormula(correct, total, scoreDisplay)}
                </span>
              </>
            ) : (
              <div className="w-full mt-2 p-4 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-sm text-[#92400E] font-semibold text-left">
                {lang === 'id'
                  ? 'Ujian/Quiz ini memiliki soal essay yang perlu diperiksa oleh tutor. Nilai akhir akan otomatis tampil setelah tutor selesai mengoreksi.'
                  : 'This exam/quiz includes essay questions that require tutor grading. Your final score will appear once graded.'}
              </div>
            )}
          </div>
        </section>

        {isGraded && (
        <div className="grid grid-cols-1 lg:grid-cols-[2fr_1fr] gap-6 items-start">
          {/* Per-question grid */}
          <section aria-labelledby="ov-h" className="min-w-0 bg-white border border-[#E6E6EA] rounded-[18px] p-5 sm:p-6 flex flex-col gap-4">
            <h2 id="ov-h" className="m-0 text-[19px] font-extrabold">{t.perQ}</h2>
            {question_results.length > 0 ? (
              <>
                <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
                  {question_results.map((qr, i) => {
                    const isWrong = qr.status === 'wrong'
                    const isBlank = qr.status === 'blank'
                    let cls = 'h-10 rounded-lg flex items-center justify-center font-mono font-semibold text-[13px] '
                    let label
                    if (isWrong) { cls += 'bg-white text-[#8A1C12] border-2 border-[#B42318]'; label = t.wrong }
                    else if (isBlank) { cls += 'bg-[#ECECF0] text-[#4A4A55]'; label = t.blank }
                    else { cls += 'bg-[#1E8E3E] text-white'; label = t.correct }
                    return (
                      <div key={qr.number ?? i} role="img" aria-label={`${t.q} ${qr.number ?? i + 1}: ${label}`} className={cls}>
                        {qr.number ?? i + 1}
                      </div>
                    )
                  })}
                </div>
                <div className="flex flex-wrap gap-4 text-[13px] text-[#4A4A55]">
                  <span className="flex items-center gap-2"><span className="w-3.5 h-3.5 rounded bg-[#1E8E3E]" />{t.correct}</span>
                  <span className="flex items-center gap-2"><span className="w-3.5 h-3.5 rounded bg-white border-2 border-[#B42318]" />{t.wrong}</span>
                  <span className="flex items-center gap-2"><span className="w-3.5 h-3.5 rounded bg-[#ECECF0]" />{t.blank}</span>
                </div>
              </>
            ) : (
              <p className="text-[14px] text-[#5F6368]">—</p>
            )}
            <p className="m-0 text-[13px] leading-relaxed text-[#5F6368]">{t.keyNote}</p>
          </section>

          {/* Score history */}
          {history.length > 0 && (
            <section aria-labelledby="hist-h" className="min-w-0 bg-white border border-[#E6E6EA] rounded-[18px] p-5 sm:p-6 flex flex-col gap-3.5">
              <h2 id="hist-h" className="m-0 text-[19px] font-extrabold">{t.history}</h2>
              {history.map((h, i) => (
                <div key={i} className="flex flex-col gap-1.5">
                  <div className="flex justify-between gap-2 text-sm">
                    <span className="font-semibold">
                      {typeof h.name === 'object' ? (h.name[lang] ?? h.name.id ?? h.name.en) : h.name}
                    </span>
                    <span className="font-mono font-semibold">{Math.round(h.score)}</span>
                  </div>
                  <div className="h-2 bg-[#F2F2F5] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${Math.min(100, h.score)}%`, background: i === 0 ? '#0D47A1' : '#93C5FD' }}
                    />
                  </div>
                </div>
              ))}
            </section>
          )}
        </div>
        )}

        {/* Review Jawaban Detail — tampil hanya jika tutor sudah menyetujui (allow_review) */}
        {isGraded && (
          result.allow_review && Array.isArray(result.review_questions) && result.review_questions.length > 0 ? (
            <section className="bg-white border border-[#E6E6EA] rounded-[18px] p-5 sm:p-6 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="m-0 text-[19px] font-extrabold">
                  {lang === 'id' ? 'Review Jawaban' : 'Answer Review'}
                </h2>
                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[#E6F4EA] text-[#1E6B3A]">
                  {lang === 'id' ? '✓ Disetujui Tutor' : '✓ Approved by Tutor'}
                </span>
              </div>
              <div className="flex flex-col gap-3">
                {result.review_questions.map((q) => {
                  const isEssay = q.question_type === 'essay'
                  const selIds = Array.isArray(q.selected_option_ids)
                    ? q.selected_option_ids.map(Number)
                    : (q.selected_option_id != null ? [Number(q.selected_option_id)] : [])
                  const answered = isEssay ? Boolean(q.student_answer?.trim()) : selIds.length > 0
                  const badgeCls = !answered
                    ? 'bg-[#F3F4F6] text-[#4B5563]'
                    : q.is_correct
                      ? 'bg-[#E6F4EA] text-[#1E6B3A]'
                      : 'bg-[#FDE7E5] text-[#B42318]'
                  const badgeTxt = !answered
                    ? t.blank
                    : q.is_correct ? `✓ ${t.correct}` : `✕ ${t.wrong}`

                  return (
                    <div key={q.question_id} className="rounded-xl border border-[#E5E7EB] p-4 bg-[#F8FAFC] flex flex-col gap-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold uppercase tracking-wider text-[#4B5563]">
                          {t.q} {q.number}
                        </span>
                        <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${badgeCls}`}>
                          {badgeTxt}
                        </span>
                      </div>
                      <p className="m-0 text-sm font-bold text-[#111827]">{q.text}</p>
                      {isEssay ? (
                        <div className="flex flex-col gap-2">
                          <div className="p-3 rounded-lg bg-white border border-[#D1D5DB] text-sm text-[#111827] whitespace-pre-wrap">
                            {q.student_answer || <span className="text-[#9CA3AF] italic">({t.blank})</span>}
                          </div>
                          {q.essay_answer_key && (
                            <p className="m-0 text-xs text-[#1E6B3A] font-semibold">
                              {lang === 'id' ? 'Kunci / Referensi:' : 'Key / Reference:'} {q.essay_answer_key}
                            </p>
                          )}
                        </div>
                      ) : (
                        <div className="flex flex-col gap-1.5">
                          {(q.options ?? []).map((opt) => {
                            const isChosen = selIds.includes(Number(opt.id))
                            const isKey = Boolean(opt.is_correct)
                            let rowCls = 'bg-white border-[#E5E7EB] text-[#374151]'
                            if (isChosen && isKey) rowCls = 'bg-[#E6F4EA] border-[#1E6B3A] text-[#1E6B3A] font-semibold'
                            else if (isChosen && !isKey) rowCls = 'bg-[#FDE7E5] border-[#B42318] text-[#B42318] font-semibold'
                            else if (isKey) rowCls = 'bg-[#F0FDF4] border-[#86EFAC] text-[#166534]'

                            return (
                              <div key={opt.id} className={`flex flex-wrap sm:flex-nowrap items-start sm:items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs ${rowCls}`}>
                                <div className="flex items-start gap-2 min-w-0">
                                  <span className="font-mono font-bold flex-none">{opt.letter}.</span>
                                  <span className="min-w-0 break-words">{opt.text}</span>
                                </div>
                                <span className="text-[11px] font-bold flex-none">
                                  {isChosen && isKey ? (lang === 'id' ? 'Jawaban Kamu ✓' : 'Your Answer ✓')
                                    : isChosen && !isKey ? (lang === 'id' ? 'Jawaban Kamu ✕' : 'Your Answer ✕')
                                    : isKey ? (lang === 'id' ? 'Kunci ✓' : 'Key ✓')
                                    : ''}
                                </span>
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </section>
          ) : (
            <div className="bg-white border border-[#E6E6EA] rounded-[18px] px-6 py-4 text-sm text-[#5F6368]">
              {lang === 'id'
                ? 'Review detail soal dan jawaban belum diizinkan oleh tutor untuk ujian ini.'
                : 'Detailed question & answer review has not been enabled by your tutor yet.'}
            </div>
          )
        )}
      </main>
    </div>
  )
}
