export default function StartExamConfirmModal({ exam, lang = 'id', onConfirm, onCancel }) {
  if (!exam) return null

  const isQuiz = (exam.exam_type ?? 'exam') === 'quiz'
  const maxAttempts = Number(exam.max_attempts ?? 1)
  const usedAttempts = Number(exam.attempts_used ?? 0)
  const remainingAttempts = Math.max(0, maxAttempts - usedAttempts)
  const duration = Number(exam.duration_minutes ?? exam.duration ?? 0)
  const isEn = lang === 'en'

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      onClick={onCancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="start-exam-title"
        className="bg-white rounded-2xl border border-[#E5E7EB] max-w-[460px] w-full p-6 flex flex-col gap-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#FEF3C7] text-[#B45309] flex items-center justify-center flex-none">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
          </div>
          <div className="flex-1 min-w-0">
            <span className={`inline-block font-mono text-[11px] font-bold px-2 py-0.5 rounded-md mb-1 ${
              isQuiz ? 'bg-[#CCFBF1] text-[#0F766E]' : 'bg-[#DBEAFE] text-[#1D4ED8]'
            }`}>
              {isQuiz ? 'Quiz' : (isEn ? 'Exam' : 'Ujian')}
            </span>
            <h3 id="start-exam-title" className="m-0 text-lg font-extrabold text-[#111827]">
              {isEn
                ? `Start ${isQuiz ? 'Quiz' : 'Exam'} Now?`
                : `Mulai ${isQuiz ? 'Quiz' : 'Ujian'} Sekarang?`}
            </h3>
            <p className="m-0 text-sm font-semibold text-[#4B5563] mt-0.5 truncate">{exam.title}</p>
          </div>
        </div>

        <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-4 flex flex-col gap-2 text-sm text-[#78350F]">
          <div className="flex items-center justify-between gap-2">
            <span>{isEn ? 'Time limit:' : 'Waktu pengerjaan:'}</span>
            <strong className="font-mono text-[#92400E]">
              {duration} {isEn ? 'minutes' : 'menit'}
            </strong>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span>{isEn ? 'Attempts allowed:' : 'Batas percobaan:'}</span>
            <strong className="font-mono text-[#92400E]">
              {usedAttempts} / {maxAttempts} {isEn ? 'used' : 'terpakai'} ({remainingAttempts} {isEn ? 'left' : 'sisa'})
            </strong>
          </div>
          <p className="m-0 pt-2 border-t border-[#FDE68A] text-xs leading-relaxed text-[#92400E]">
            {isEn
              ? 'Once started, the timer runs immediately on the server and cannot be paused. Make sure your connection is stable and you are ready.'
              : 'Setelah dimulai, timer langsung berjalan di server dan tidak dapat dijeda. Pastikan koneksi stabil dan Anda sudah siap.'}
          </p>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="h-10 px-4 rounded-xl border border-[#D1D5DB] bg-white text-[#374151] font-bold text-sm cursor-pointer hover:bg-[#F9FAFB] transition"
          >
            {isEn ? 'Cancel' : 'Batal'}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="h-10 px-5 rounded-xl border-0 bg-[#1565C0] text-white font-bold text-sm cursor-pointer hover:bg-[#0D47A1] transition"
          >
            {isEn ? 'Yes, Start Now' : 'Ya, Mulai Sekarang'}
          </button>
        </div>
      </div>
    </div>
  )
}
