<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Exam;
use App\Models\ExamAttempt;
use App\Models\ExamResult;
use App\Models\Question;
use App\Models\StudentAnswer;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class StudentExamController extends Controller
{
    /**
     * Daftar ujian yang tersedia untuk siswa di kelas-kelas yang diikutinya.
     */
    public function index(Request $request)
    {
        $user = auth()->user();

        // Ambil ID kelas yang diikuti oleh siswa (baik lewat classroom_members maupun classroom_subject_students)
        $memberClassIds = $user->classrooms()->wherePivot('role_in_class', 'siswa')->pluck('classrooms.id');
        $subjectClassIds = DB::table('classroom_subject_students')
            ->join('classroom_subjects', 'classroom_subject_students.classroom_subject_id', '=', 'classroom_subjects.id')
            ->where('classroom_subject_students.user_id', $user->id)
            ->pluck('classroom_subjects.classroom_id');
        $classroomIds = $memberClassIds->merge($subjectClassIds)->unique()->values();

        $exams = Exam::with(['classroom:id,name', 'tutor:id,name', 'classroomSubject.subject:id,name'])
            ->whereIn('classroom_id', $classroomIds)
            ->where('is_published', true)
            ->withCount('questions')
            ->orderBy('start_time', 'asc')
            ->get();

        // Lengkapi dengan informasi status pengerjaan siswa & tipe (exam / quiz)
        $now = now();
        $exams->transform(function ($exam) use ($user, $now) {
            $attempts = ExamAttempt::where('exam_id', $exam->id)
                ->where('user_id', $user->id)
                ->with('result')
                ->orderByDesc('id')
                ->get();

            $examType = $exam->exam_type ?: 'exam';
            $maxAttempts = $examType === 'quiz' ? max(1, (int) ($exam->max_attempts ?? 1)) : 1;
            $countTowardGrade = $exam->count_toward_grade ?? true;
            $attemptsUsed = $attempts->count();
            $latestAttempt = $attempts->first();
            $latestCompleted = $attempts->firstWhere('status', 'completed');
            $latestResult = $latestCompleted?->result;

            if ($latestAttempt && $latestAttempt->status === 'in_progress' && $now->lte($latestAttempt->deadline_at)) {
                $status = 'open';
            } elseif ($attemptsUsed >= $maxAttempts) {
                $status = 'done';
            } elseif ($exam->start_time && $now->lt($exam->start_time)) {
                $status = 'soon';
            } elseif ($exam->end_time && $now->gt($exam->end_time)) {
                $status = ($attemptsUsed > 0 && $latestResult) ? 'done' : 'closed';
            } else {
                $status = 'open';
            }

            $gradingMethod = $exam->grading_method ?: 'highest';
            $finalGrade = $this->computeFinalGrade($attempts, $gradingMethod);

            $exam->exam_type          = $examType;
            $exam->week_number        = $exam->week_number;
            $exam->max_attempts       = $maxAttempts;
            $exam->grading_method     = $gradingMethod;
            $exam->count_toward_grade = (bool) $countTowardGrade;
            $exam->attempts_used      = $attemptsUsed;
            $exam->remaining_attempts = max(0, $maxAttempts - $attemptsUsed);
            $exam->status             = $status;
            $exam->opens_at           = $exam->start_time?->toIso8601String();
            $exam->closes_at          = $exam->end_time?->toIso8601String();
            $exam->duration_seconds   = ($exam->duration_minutes ?? 0) * 60;
            $exam->total_questions      = $exam->questions_count ?? 0;
            $exam->classroom_subject_id = $exam->classroom_subject_id;
            $exam->classroom_name       = $exam->classroom?->name;
            $exam->subject              = $exam->classroomSubject?->subject?->name ?? $exam->classroom?->name;
            $exam->tutor_name           = $exam->tutor?->name;
            $exam->result_id          = $latestResult?->id;
            $exam->attempt_status     = $latestAttempt ? $latestAttempt->status : 'not_started';
            $exam->started_at         = $latestAttempt?->started_at;
            $exam->deadline_at        = $latestAttempt?->deadline_at;
            $exam->score              = $finalGrade ?? $latestResult?->score;
            $exam->final_grade        = $finalGrade;

            return $exam;
        });

        return response()->json([
            'success' => true,
            'data'    => $exams,
        ], 200);
    }

    /**
     * Hitung nilai akhir berdasarkan grading_method (highest, average, first, last).
     */
    private function computeFinalGrade($attempts, string $method): ?float
    {
        $completed = $attempts
            ->filter(fn ($a) => $a->status === 'completed' && $a->result !== null && ($a->result->is_graded ?? true))
            ->sortBy('id')
            ->values();

        if ($completed->isEmpty()) {
            return null;
        }

        $scores = $completed->map(fn ($a) => (float) $a->result->score);

        return match ($method) {
            'average' => round($scores->avg(), 2),
            'first'   => round($scores->first(), 2),
            'last'    => round($scores->last(), 2),
            default   => round($scores->max(), 2),
        };
    }

    /**
     * GET /api/student/exams/{id}
     * Detail ringkasan Quiz/Ujian bergaya LMS (Opened, Closed, Attempts allowed, Grading method, riwayat attempts).
     */
    public function show($id)
    {
        $user = auth()->user();
        $exam = Exam::with(['classroom:id,name', 'tutor:id,name', 'classroomSubject.subject:id,name'])
            ->withCount('questions')
            ->find($id);

        if (!$exam || !$exam->is_published) {
            return response()->json([
                'success' => false,
                'message' => 'Ujian atau quiz tidak ditemukan.',
            ], 404);
        }

        $isMember = $exam->classroom->students()->where('users.id', $user->id)->exists()
            || DB::table('classroom_subject_students')
                ->join('classroom_subjects', 'classroom_subject_students.classroom_subject_id', '=', 'classroom_subjects.id')
                ->where('classroom_subjects.classroom_id', $exam->classroom_id)
                ->where('classroom_subject_students.user_id', $user->id)
                ->exists();

        if (!$isMember) {
            return response()->json([
                'success' => false,
                'message' => 'Anda tidak terdaftar sebagai siswa di kelas ini.',
            ], 403);
        }

        $now = now();
        $examType = $exam->exam_type ?: 'exam';
        $maxAttempts = $examType === 'quiz' ? max(1, (int) ($exam->max_attempts ?? 1)) : 1;
        $gradingMethod = $exam->grading_method ?: 'highest';

        $attempts = ExamAttempt::where('exam_id', $exam->id)
            ->where('user_id', $user->id)
            ->with('result')
            ->orderBy('id', 'asc')
            ->get();

        $attemptsUsed = $attempts->count();
        $latestAttempt = $attempts->last();

        $inProgress = $latestAttempt && $latestAttempt->status === 'in_progress' && $now->lte($latestAttempt->deadline_at);
        $inWindow = (!$exam->start_time || $now->gte($exam->start_time)) && (!$exam->end_time || $now->lte($exam->end_time));
        $canAttempt = $inProgress || ($inWindow && $attemptsUsed < $maxAttempts);

        if ($inProgress) {
            $status = 'open';
        } elseif ($attemptsUsed >= $maxAttempts) {
            $status = 'done';
        } elseif ($exam->start_time && $now->lt($exam->start_time)) {
            $status = 'soon';
        } elseif ($exam->end_time && $now->gt($exam->end_time)) {
            $status = $attempts->where('status', 'completed')->isNotEmpty() ? 'done' : 'closed';
        } else {
            $status = 'open';
        }

        $finalGrade = $this->computeFinalGrade($attempts, $gradingMethod);

        $attemptRows = $attempts->values()->map(function ($a, $idx) {
            $durSec = null;
            if ($a->started_at && $a->finished_at) {
                $durSec = max(0, $a->finished_at->diffInSeconds($a->started_at));
            }
            return [
                'attempt_number'   => $idx + 1,
                'id'               => $a->id,
                'status'           => $a->status,
                'started_at'       => $a->started_at?->toIso8601String(),
                'finished_at'      => $a->finished_at?->toIso8601String(),
                'duration_seconds' => $durSec,
                'is_graded'        => $a->result ? (bool) ($a->result->is_graded ?? true) : null,
                'grade'            => ($a->result && ($a->result->is_graded ?? true)) ? (float) $a->result->score : null,
                'result_id'        => $a->result?->id,
            ];
        })->reverse()->values();

        return response()->json([
            'success' => true,
            'data'    => [
                'id'                   => $exam->id,
                'classroom_id'         => $exam->classroom_id,
                'classroom_subject_id' => $exam->classroom_subject_id,
                'classroom_name'       => $exam->classroom?->name ?? '—',
                'subject'              => $exam->classroomSubject?->subject?->name ?? $exam->classroom?->name ?? '—',
                'tutor_name'         => $exam->tutor?->name ?? '—',
                'title'              => $exam->title,
                'exam_type'          => $examType,
                'week_number'        => $exam->week_number,
                'opens_at'           => $exam->start_time?->toIso8601String(),
                'closes_at'          => $exam->end_time?->toIso8601String(),
                'duration_minutes'   => $exam->duration_minutes,
                'max_attempts'       => $maxAttempts,
                'grading_method'     => $gradingMethod,
                'count_toward_grade' => (bool) ($exam->count_toward_grade ?? true),
                'total_questions'    => $exam->questions_count ?? 0,
                'status'             => $status,
                'attempts_used'      => $attemptsUsed,
                'remaining_attempts' => max(0, $maxAttempts - $attemptsUsed),
                'can_attempt'        => $canAttempt,
                'in_progress'        => $inProgress,
                'final_grade'        => $finalGrade,
                'attempts'           => $attemptRows,
            ],
        ], 200);
    }

    /**
     * Memulai ujian CBT (Maksimal 1 attempt per siswa - ER-5.2 & ER-5.3).
     */
    public function start(Request $request, $id)
    {
        $user = auth()->user();
        $exam = Exam::with('classroom')->find($id);

        if (!$exam) {
            return response()->json([
                'success' => false,
                'message' => 'Ujian tidak ditemukan.',
            ], 404);
        }

        if (!$exam->is_published) {
            return response()->json([
                'success' => false,
                'message' => 'Ujian ini belum dipublikasikan.',
            ], 403);
        }

        // Validasi: Siswa harus terdaftar di kelas ujian tersebut (via classroom_members atau classroom_subject_students)
        $isMember = $exam->classroom->students()->where('users.id', $user->id)->exists()
            || DB::table('classroom_subject_students')
                ->join('classroom_subjects', 'classroom_subject_students.classroom_subject_id', '=', 'classroom_subjects.id')
                ->where('classroom_subjects.classroom_id', $exam->classroom_id)
                ->where('classroom_subject_students.user_id', $user->id)
                ->exists();
        if (!$isMember) {
            return response()->json([
                'success' => false,
                'message' => 'Anda tidak terdaftar sebagai siswa di kelas ujian ini.',
            ], 403);
        }

        $now = now();

        // Validasi waktu pembukaan ujian
        if ($now->lt($exam->start_time)) {
            return response()->json([
                'success' => false,
                'message' => 'Ujian belum dibuka. Waktu mulai: ' . $exam->start_time->toDateTimeString(),
            ], 422);
        }

        if ($now->gt($exam->end_time)) {
            return response()->json([
                'success' => false,
                'message' => 'Ujian telah berakhir pada ' . $exam->end_time->toDateTimeString(),
            ], 422);
        }

        $examType = $exam->exam_type ?: 'exam';
        $maxAttempts = $examType === 'quiz' ? max(1, (int) ($exam->max_attempts ?? 1)) : 1;

        // Cek riwayat percobaan siswa (exam max 1x, quiz sesuai max_attempts)
        $attempts = ExamAttempt::where('exam_id', $exam->id)
            ->where('user_id', $user->id)
            ->orderByDesc('id')
            ->get();

        $existingAttempt = $attempts->first();

        if ($existingAttempt && $existingAttempt->status === 'in_progress') {
            if ($now->gt($existingAttempt->deadline_at)) {
                $existingAttempt->update(['status' => 'timed_out']);
                if ($attempts->count() >= $maxAttempts) {
                    return response()->json([
                        'success' => false,
                        'message' => 'Batas waktu pengerjaan ujian Anda telah berakhir.',
                    ], 422);
                }
            } else {
                // Jika status masih in_progress dan waktu masih ada, lanjutkan sesi
                return response()->json([
                    'success' => true,
                    'message' => 'Melanjutkan sesi ujian yang sedang berjalan.',
                    'data'    => $existingAttempt,
                ], 200);
            }
        }

        if ($attempts->count() >= $maxAttempts) {
            return response()->json([
                'success' => false,
                'message' => $examType === 'quiz'
                    ? "Anda telah mencapai batas maksimal percobaan quiz ini ({$maxAttempts} kali)."
                    : 'Anda telah menyelesaikan ujian ini sebelumnya (maksimal 1 kali pengerjaan).',
            ], 422);
        }

        // Hitung deadline_at = min(now + duration, exam.end_time) (ER-5.3)
        $durationDeadline = $now->copy()->addMinutes($exam->duration_minutes);
        $deadline = $durationDeadline->lt($exam->end_time) ? $durationDeadline : $exam->end_time;

        $attempt = ExamAttempt::create([
            'exam_id'     => $exam->id,
            'user_id'     => $user->id,
            'started_at'  => $now,
            'deadline_at' => $deadline,
            'status'      => 'in_progress',
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Sesi ujian berhasil dimulai.',
            'data'    => $attempt,
        ], 201);
    }

    /**
     * Mengambil daftar soal ujian untuk siswa.
     * ER-5.1: Kunci jawaban (is_correct) DILARANG DIKIRIM ke frontend!
     */
    public function getQuestions(Request $request, $id)
    {
        $user = auth()->user();
        $exam = Exam::with('classroom:id,name')->find($id);

        if (!$exam) {
            return response()->json([
                'success' => false,
                'message' => 'Ujian tidak ditemukan.',
            ], 404);
        }

        $attempt = ExamAttempt::where('exam_id', $exam->id)
            ->where('user_id', $user->id)
            ->latest('id')
            ->first();

        if (!$attempt) {
            return response()->json([
                'success' => false,
                'message' => 'Anda belum memulai sesi ujian ini. Silakan mulai ujian terlebih dahulu.',
            ], 403);
        }

        // Ambil soal dengan opsi, DENGAN MENGECUALIKAN is_correct (ER-5.1)
        $questions = Question::where('exam_id', $exam->id)
            ->select('id', 'exam_id', 'text', 'question_type')
            ->with(['options' => function ($query) {
                // Jangan select 'is_correct'
                $query->select('id', 'question_id', 'letter', 'text');
            }])
            ->get()
            ->sortBy(fn ($q) => crc32($attempt->id . ':' . $q->id))
            ->values();

        // Acak juga urutan opsi PG secara deterministik per attempt agar tidak mudah mencontek
        $letters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
        $questions->each(function ($q) use ($attempt, $letters) {
            if (($q->question_type ?? 'multiple_choice') !== 'essay' && !str_starts_with((string) $q->text, '[ESSAY] ')) {
                $shuffled = $q->options->sortBy(fn ($o) => crc32($attempt->id . ':' . $q->id . ':' . $o->id))->values();
                $shuffled->each(function ($opt, $idx) use ($letters) {
                    $opt->letter = $letters[$idx] ?? $opt->letter;
                });
                $q->setRelation('options', $shuffled);
            }
        });

        // Ambil jawaban yang sebelumnya sudah tersimpan (jika resume)
        $savedAnswers = StudentAnswer::where('attempt_id', $attempt->id)
            ->whereNotNull('option_id')
            ->pluck('option_id', 'question_id');
        $savedMultiAnswers = StudentAnswer::where('attempt_id', $attempt->id)
            ->whereNotNull('selected_option_ids')
            ->pluck('selected_option_ids', 'question_id');
        $savedEssayAnswers = StudentAnswer::where('attempt_id', $attempt->id)
            ->whereNotNull('essay_answer')
            ->pluck('essay_answer', 'question_id');

        return response()->json([
            'success' => true,
            'data'    => [
                'exam_id'             => $exam->id,
                'exam_title'          => $exam->title,
                'exam_type'           => $exam->exam_type ?: 'exam',
                'max_attempts'        => ($exam->exam_type ?: 'exam') === 'quiz' ? max(1, (int) ($exam->max_attempts ?? 1)) : 1,
                'class_name'          => $exam->classroom?->name ?? '',
                'subject'             => $exam->classroom?->name ?? '',
                'attempt_status'      => $attempt->status,
                'deadline_at'         => $attempt->deadline_at,
                'total_questions'     => $questions->count(),
                'questions'           => $questions,
                'saved_answers'       => $savedAnswers,
                'saved_multi_answers' => $savedMultiAnswers,
                'saved_essay_answers' => $savedEssayAnswers,
            ],
        ], 200);
    }

    /**
     * Simpan jawaban otomatis (Auto-save) per butir soal dengan validasi timer server (ER-5.3).
     */
    public function saveAnswer(Request $request, $id)
    {
        $request->validate([
            'question_id'  => 'required|exists:questions,id',
            'option_id'    => 'nullable|exists:options,id',
            'option_ids'   => 'nullable|array',
            'option_ids.*' => 'integer|exists:options,id',
            'essay_answer' => 'nullable|string',
        ]);

        $user = auth()->user();
        $attempt = ExamAttempt::where('exam_id', $id)
            ->where('user_id', $user->id)
            ->latest('id')
            ->first();

        if (!$attempt) {
            return response()->json([
                'success' => false,
                'message' => 'Sesi ujian tidak ditemukan.',
            ], 404);
        }

        if ($attempt->status !== 'in_progress') {
            return response()->json([
                'success' => false,
                'message' => 'Sesi ujian sudah ditutup atau tidak aktif.',
            ], 422);
        }

        // ER-5.3 Validasi Timer Server
        if (now()->gt($attempt->deadline_at)) {
            $attempt->update([
                'status'      => 'timed_out',
                'finished_at' => now(),
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Batas waktu pengerjaan ujian telah berakhir. Jawaban ditolak.',
            ], 422);
        }

        // Simpan / update jawaban
        $optionIds = $request->has('option_ids')
            ? array_values(array_unique(array_map('intval', $request->input('option_ids', []))))
            : null;

        $answer = StudentAnswer::updateOrCreate(
            [
                'attempt_id'  => $attempt->id,
                'question_id' => $request->question_id,
            ],
            [
                'option_id'           => $request->option_id,
                'selected_option_ids' => $optionIds,
                'essay_answer'        => $request->input('essay_answer'),
                'answered_at'         => now(),
            ]
        );

        return response()->json([
            'success' => true,
            'message' => 'Jawaban berhasil disimpan.',
            'data'    => [
                'question_id' => $request->question_id,
                'option_id'   => $request->option_id,
            ],
        ], 200);
    }

    /**
     * Submit ujian & kalkulasi nilai otomatis (ER-5.4 & MR-6).
     */
    public function submit(Request $request, $id)
    {
        $user = auth()->user();
        $exam = Exam::find($id);

        if (!$exam) {
            return response()->json([
                'success' => false,
                'message' => 'Ujian tidak ditemukan.',
            ], 404);
        }

        $attempt = ExamAttempt::where('exam_id', $exam->id)
            ->where('user_id', $user->id)
            ->latest('id')
            ->first();

        if (!$attempt) {
            return response()->json([
                'success' => false,
                'message' => 'Sesi ujian tidak ditemukan.',
            ], 404);
        }

        if ($attempt->status === 'completed') {
            $result = ExamResult::where('attempt_id', $attempt->id)->first();
            return response()->json([
                'success' => true,
                'message' => 'Ujian sudah disubmit sebelumnya.',
                'data'    => $result,
            ], 200);
        }

        return DB::transaction(function () use ($exam, $attempt, $user) {
            // Ambil semua soal dan kunci jawabannya
            $questions = Question::with('options')->where('exam_id', $exam->id)->get();
            $answers = StudentAnswer::where('attempt_id', $attempt->id)->get()->keyBy('question_id');

            $totalQuestions = $questions->count();
            $correctAnswers = 0;

            $hasEssay = $questions->contains(fn ($q) => ($q->question_type ?? 'multiple_choice') === 'essay' || str_starts_with((string) $q->text, '[ESSAY] '));

            foreach ($questions as $question) {
                $studentAnswer = $answers->get($question->id);
                if (($question->question_type ?? 'multiple_choice') === 'essay' || str_starts_with((string) $question->text, '[ESSAY] ')) {
                    // Soal essay dikoreksi manual oleh tutor terlebih dahulu
                    if ($studentAnswer) {
                        $studentAnswer->update(['is_correct' => false]);
                    }
                    continue;
                }

                if (($question->question_type ?? 'multiple_choice') === 'multiple_select') {
                    $correctIds = $question->options->where('is_correct', true)->pluck('id')->map(fn ($v) => (int) $v)->sort()->values()->all();
                    $chosenIds = collect($studentAnswer?->selected_option_ids ?? [])->map(fn ($v) => (int) $v)->unique()->sort()->values()->all();
                    if ($studentAnswer && !empty($correctIds) && $chosenIds === $correctIds) {
                        $correctAnswers++;
                        $studentAnswer->update(['is_correct' => true]);
                    } elseif ($studentAnswer) {
                        $studentAnswer->update(['is_correct' => false]);
                    }
                    continue;
                }

                $correctOption = $question->options->where('is_correct', true)->first();

                if ($studentAnswer && $correctOption && $studentAnswer->option_id === $correctOption->id) {
                    $correctAnswers++;
                    $studentAnswer->update(['is_correct' => true]);
                } elseif ($studentAnswer) {
                    $studentAnswer->update(['is_correct' => false]);
                }
            }

            // Rumus skor: (benar / total_soal) * 100 (ER-5.4)
            $score = $totalQuestions > 0 ? round(($correctAnswers / $totalQuestions) * 100, 2) : 0;
            $isGraded = !$hasEssay;

            // Kunci status attempt
            $attempt->update([
                'status'      => 'completed',
                'finished_at' => now(),
            ]);

            // Simpan ke rekap exam_results
            $examResult = ExamResult::updateOrCreate(
                ['attempt_id' => $attempt->id],
                [
                    'tenant_id'       => $exam->tenant_id,
                    'user_id'         => $user->id,
                    'exam_id'         => $exam->id,
                    'total_questions' => $totalQuestions,
                    'correct_answers' => $correctAnswers,
                    'score'           => $score,
                    'is_graded'       => $isGraded,
                    'graded_at'       => $isGraded ? now() : null,
                ]
            );

            // Catat Audit Trail (MR-7)
            \App\Models\ActivityLog::record('SUBMIT_EXAM', [
                'exam_id'         => $exam->id,
                'exam_title'      => $exam->title,
                'score'           => $isGraded ? $score : null,
                'is_graded'       => $isGraded,
                'total_questions' => $totalQuestions,
                'correct_answers' => $correctAnswers,
            ], $user);

            return response()->json([
                'success' => true,
                'message' => $isGraded
                    ? 'Ujian berhasil diselesaikan.'
                    : 'Ujian berhasil dikumpulkan. Menunggu koreksi soal essay oleh tutor.',
                'data'    => [
                    'result_id'       => $examResult->id,
                    'exam_id'         => $exam->id,
                    'exam_title'      => $exam->title,
                    'total_questions' => $totalQuestions,
                    'correct_answers' => $isGraded ? $correctAnswers : null,
                    'score'           => $isGraded ? $score : null,
                    'is_graded'       => $isGraded,
                    'finished_at'     => $attempt->finished_at,
                ],
            ], 200);
        });
    }
}
