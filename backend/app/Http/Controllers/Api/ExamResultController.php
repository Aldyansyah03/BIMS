<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Classroom;
use App\Models\Exam;
use App\Models\ExamAttempt;
use App\Models\ExamResult;
use App\Models\Schedule;
use App\Models\StudentAnswer;
use App\Models\Subscription;
use App\Models\User;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ExamResultController extends Controller
{
    /**
     * Detail hasil ujian siswa untuk halaman Result.jsx.
     * Sesuai format frontend: examService.js -> getExamResult(resultId)
     */
    public function getStudentResult($resultId)
    {
        $user = auth()->user();

        $result = ExamResult::with(['exam.classroom', 'attempt'])->find($resultId);

        if (!$result) {
            return response()->json([
                'success' => false,
                'message' => 'Hasil ujian tidak ditemukan.',
            ], 404);
        }

        // Siswa hanya boleh melihat hasil miliknya sendiri (kecuali tutor/admin)
        if ($user->role === 'siswa' && $result->user_id !== $user->id) {
            return response()->json([
                'success' => false,
                'message' => 'Anda tidak memiliki akses ke hasil ujian ini.',
            ], 403);
        }

        $exam = $result->exam;
        $attempt = $result->attempt;

        // Ambil butir soal dan jawaban siswa
        $questions = $exam->questions()->with('options')->orderBy('id', 'asc')->get();
        $answers = StudentAnswer::where('attempt_id', $attempt->id)->get()->keyBy('question_id');

        $questionResults = [];
        $reviewQuestions = [];
        $correct = 0;
        $wrong = 0;
        $blank = 0;
        $isGraded = (bool) ($result->is_graded ?? true);
        $allowReview = $isGraded && (bool) ($exam->allow_review ?? false);

        foreach ($questions as $index => $q) {
            $ans = $answers->get($q->id);
            $hasMulti = !empty($ans?->selected_option_ids);
            if (!$ans || (empty($ans->option_id) && !$hasMulti && empty(trim((string) $ans->essay_answer)))) {
                $status = 'blank';
                $blank++;
            } elseif ($ans->is_correct) {
                $status = 'correct';
                $correct++;
            } else {
                $status = 'wrong';
                $wrong++;
            }

            $questionResults[] = [
                'number' => $index + 1,
                'status' => $status,
            ];

            if ($allowReview) {
                $isEssay = ($q->question_type ?? 'multiple_choice') === 'essay' || str_starts_with((string) $q->text, '[ESSAY] ');
                $cleanText = preg_replace('/^\[ESSAY\]\s*/', '', (string) $q->text);
                if ($isEssay) {
                    $reviewQuestions[] = [
                        'number'           => $index + 1,
                        'question_id'      => $q->id,
                        'question_type'    => 'essay',
                        'text'             => $cleanText,
                        'student_answer'   => $ans?->essay_answer ?? '',
                        'essay_answer_key' => $q->essay_answer_key,
                        'is_correct'       => $ans ? (bool) $ans->is_correct : null,
                    ];
                } else {
                    $opts = $q->options->sortBy('letter')->values();
                    $qType = ($q->question_type ?? 'multiple_choice') === 'multiple_select' ? 'multiple_select' : 'multiple_choice';
                    $selIds = $qType === 'multiple_select'
                        ? array_values(array_map('intval', $ans?->selected_option_ids ?? []))
                        : ($ans?->option_id ? [(int) $ans->option_id] : []);
                    $reviewQuestions[] = [
                        'number'              => $index + 1,
                        'question_id'         => $q->id,
                        'question_type'       => $qType,
                        'text'                => $cleanText,
                        'selected_option_id'  => $ans?->option_id,
                        'selected_option_ids' => $selIds,
                        'is_correct'          => !empty($selIds) ? (bool) ($ans?->is_correct ?? false) : null,
                        'options'             => $opts->map(fn ($o) => [
                            'id'         => $o->id,
                            'letter'     => $o->letter,
                            'text'       => $o->text,
                            'is_correct' => (bool) $o->is_correct,
                        ])->values(),
                    ];
                }
            }
        }

        // Durasi yang terpakai
        $durationUsed = 0;
        if ($attempt->started_at && $attempt->finished_at) {
            $durationUsed = $attempt->started_at->diffInSeconds($attempt->finished_at);
        }

        // Riwayat / Leaderboard kelas untuk ujian ini
        $history = ExamResult::where('exam_id', $exam->id)
            ->where('is_graded', true)
            ->with('user:id,name')
            ->orderBy('score', 'desc')
            ->take(10)
            ->get()
            ->map(function ($item) {
                return [
                    'name'  => $item->user?->name ?? 'Siswa',
                    'score' => (float) $item->score,
                ];
            });

        $submittedAt = $attempt?->finished_at ?? $result->graded_at ?? $result->created_at ?? now();

        return response()->json([
            'success' => true,
            'data'    => [
                'id'                    => $result->id,
                'exam_id'               => $exam->id,
                'exam_title'            => $exam->title,
                'exam_type'             => $exam->exam_type ?: 'exam',
                'subject'               => $exam->classroom?->name ?? 'Kelas',
                'submitted_at'          => $submittedAt->toIso8601String(),
                'duration_used_seconds' => $durationUsed,
                'duration_seconds'      => $exam->duration_minutes * 60,
                'is_graded'             => $isGraded,
                'allow_review'          => (bool) ($exam->allow_review ?? false),
                'score'                 => $isGraded ? (float) $result->score : null,
                'correct'               => $isGraded ? $correct : null,
                'wrong'                 => $isGraded ? $wrong : null,
                'blank'                 => $blank,
                'total'                 => $result->total_questions,
                'question_results'      => $questionResults,
                'review_questions'      => $reviewQuestions,
                'history'               => $history,
            ],
        ], 200);
    }

    /**
     * Riwayat seluruh hasil ujian/quiz yang pernah dikerjakan oleh siswa yang sedang login.
     */
    public function getStudentHistory()
    {
        $user = auth()->user();

        $results = ExamResult::where('user_id', $user->id)
            ->with(['exam.classroom:id,name', 'exam.classroomSubject.subject:id,name', 'attempt:id,started_at,finished_at'])
            ->orderByDesc('id')
            ->get()
            ->map(function ($r) {
                $isGraded = (bool) ($r->is_graded ?? true);
                $submitted = $r->attempt?->finished_at ?? $r->graded_at ?? $r->created_at;
                return [
                    'id'              => $r->id,
                    'result_id'       => $r->id,
                    'exam_id'         => $r->exam_id,
                    'exam_title'      => $r->exam?->title ?? '—',
                    'exam_type'       => $r->exam?->exam_type ?: 'exam',
                    'subject'         => $r->exam?->classroomSubject?->subject?->name ?? $r->exam?->classroom?->name ?? '—',
                    'submitted_at'    => $submitted?->toIso8601String(),
                    'is_graded'       => $isGraded,
                    'score'           => $isGraded ? (float) $r->score : null,
                    'total_questions' => $r->total_questions,
                    'correct_answers' => $isGraded ? $r->correct_answers : null,
                ];
            });

        return response()->json([
            'success' => true,
            'data'    => $results,
        ], 200);
    }

    /**
     * Daftar siswa + nilai ujian di kelas tertentu (Tutor / Admin).
     * Sesuai format tutorService.js -> getClassResults(classId, examId)
     */
    public function getClassResults(Request $request, $classId)
    {
        $examId = $request->query('exam_id');
        $csId   = $request->query('cs_id');
        $classroom = Classroom::find($classId);

        if (!$classroom) {
            return response()->json([
                'success' => false,
                'message' => 'Kelas tidak ditemukan.',
            ], 404);
        }

        // Ambil seluruh siswa di kelas/mapel (via classroom_members, classroom_subject_students, maupun yang sudah memiliki ExamResult)
        $memberIds = $classroom->students()->pluck('users.id');
        $subjectStudentIds = \Illuminate\Support\Facades\DB::table('classroom_subject_students')
            ->join('classroom_subjects', 'classroom_subject_students.classroom_subject_id', '=', 'classroom_subjects.id')
            ->where('classroom_subjects.classroom_id', $classroom->id)
            ->when($csId, fn ($q) => $q->where('classroom_subjects.id', (int) $csId))
            ->pluck('classroom_subject_students.user_id');
        $resultUserIds = ExamResult::when($examId, fn ($q) => $q->where('exam_id', $examId))
            ->when(!$examId, fn ($q) => $q->whereHas('exam', fn ($eq) => $eq->where('classroom_id', $classroom->id)
                ->when($csId, fn ($sq) => $sq->where(fn ($sub) => $sub->where('classroom_subject_id', (int) $csId)->orWhereNull('classroom_subject_id')))))
            ->pluck('user_id');
        $allStudentIds = $memberIds->merge($subjectStudentIds)->merge($resultUserIds)->unique()->values();
        $students = \App\Models\User::whereIn('id', $allStudentIds)->select('id', 'name', 'email')->orderBy('name')->get();

        $resultsQuery = ExamResult::with('exam:id,title,exam_type')
            ->whereIn('user_id', $allStudentIds)
            ->orderByDesc('id');
        if ($examId) {
            $resultsQuery->where('exam_id', $examId);
        } else {
            $resultsQuery->whereHas('exam', fn ($q) => $q->where('classroom_id', $classroom->id)
                ->when($csId, fn ($sq) => $sq->where(fn ($sub) => $sub->where('classroom_subject_id', (int) $csId)->orWhereNull('classroom_subject_id'))));
        }
        $allResults = $resultsQuery->get();

        if ($examId) {
            $examResults = $allResults->unique('user_id')->keyBy('user_id');
            $data = $students->map(function ($student) use ($examResults) {
                $res = $examResults->get($student->id);
                $isGraded = $res ? (bool) ($res->is_graded ?? true) : true;
                $status = !$res ? 'not_taken' : ($isGraded ? 'submitted' : 'needs_grading');

                return [
                    'id'         => $student->id,
                    'result_id'  => $res?->id,
                    'exam_id'    => $res?->exam_id,
                    'exam_title' => $res?->exam?->title,
                    'name'       => $student->name,
                    'email'      => $student->email,
                    'is_graded'  => $res ? $isGraded : null,
                    'status'     => $status,
                    'score'      => ($res && $isGraded) ? (float) $res->score : null,
                ];
            });
        } else {
            // Mode "Semua ujian": tampilkan SELURUH hasil ujian/quiz siswa, plus siswa yang belum pernah mengerjakan
            $studentsById = $students->keyBy('id');
            $rows = collect();

            foreach ($allResults as $res) {
                $stu = $studentsById->get($res->user_id);
                if (!$stu) {
                    continue;
                }
                $isGraded = (bool) ($res->is_graded ?? true);
                $rows->push([
                    'id'         => $stu->id,
                    'result_id'  => $res->id,
                    'exam_id'    => $res->exam_id,
                    'exam_title' => $res->exam?->title,
                    'name'       => $stu->name,
                    'email'      => $stu->email,
                    'is_graded'  => $isGraded,
                    'status'     => $isGraded ? 'submitted' : 'needs_grading',
                    'score'      => $isGraded ? (float) $res->score : null,
                ]);
            }

            $usersWithResults = $allResults->pluck('user_id')->unique();
            foreach ($students as $stu) {
                if (!$usersWithResults->contains($stu->id)) {
                    $rows->push([
                        'id'         => $stu->id,
                        'result_id'  => null,
                        'exam_id'    => null,
                        'exam_title' => null,
                        'name'       => $stu->name,
                        'email'      => $stu->email,
                        'is_graded'  => null,
                        'status'     => 'not_taken',
                        'score'      => null,
                    ]);
                }
            }

            $data = $rows->values();
        }

        return response()->json([
            'success' => true,
            'data'    => $data,
        ], 200);
    }

    /**
     * Ambil jawaban essay siswa untuk dikoreksi oleh tutor.
     * GET /api/tutor/exam-results/{resultId}/essay
     */
    public function getEssaySubmission($resultId)
    {
        $result = ExamResult::with(['user:id,name,email', 'exam.questions.options', 'attempt'])->find($resultId);
        if (!$result) {
            return response()->json(['success' => false, 'message' => 'Hasil ujian tidak ditemukan.'], 404);
        }

        $answers = StudentAnswer::where('attempt_id', $result->attempt_id)->get()->keyBy('question_id');
        $essayItems = [];
        $allQuestions = [];
        $mcqCorrect = 0;
        $num = 1;

        foreach ($result->exam->questions->sortBy('id') as $q) {
            $ans = $answers->get($q->id);
            $isEssay = ($q->question_type ?? 'multiple_choice') === 'essay' || str_starts_with((string) $q->text, '[ESSAY] ');
            $cleanText = preg_replace('/^\[ESSAY\]\s*/', '', (string) $q->text);

            if ($isEssay) {
                $essayItems[] = [
                    'question_id'      => $q->id,
                    'text'             => $cleanText,
                    'essay_answer_key' => $q->essay_answer_key,
                    'student_answer'   => $ans?->essay_answer ?? '',
                    'is_correct'       => (bool) ($ans?->is_correct ?? false),
                ];
                $allQuestions[] = [
                    'number'           => $num++,
                    'question_id'      => $q->id,
                    'question_type'    => 'essay',
                    'text'             => $cleanText,
                    'essay_answer_key' => $q->essay_answer_key,
                    'student_answer'   => $ans?->essay_answer ?? '',
                    'is_correct'       => $ans ? (bool) $ans->is_correct : null,
                ];
            } else {
                if ($ans && $ans->is_correct) {
                    $mcqCorrect++;
                }
                $opts = $q->options->sortBy('letter')->values();
                $qType = ($q->question_type ?? 'multiple_choice') === 'multiple_select' ? 'multiple_select' : 'multiple_choice';
                $selIds = $qType === 'multiple_select'
                    ? array_values(array_map('intval', $ans?->selected_option_ids ?? []))
                    : ($ans?->option_id ? [(int) $ans->option_id] : []);
                $selectedLetters = $opts->filter(fn ($o) => in_array((int) $o->id, $selIds, true))->pluck('letter')->implode(', ');
                $allQuestions[] = [
                    'number'              => $num++,
                    'question_id'         => $q->id,
                    'question_type'       => $qType,
                    'text'                => $cleanText,
                    'selected_option_id'  => $ans?->option_id,
                    'selected_option_ids' => $selIds,
                    'selected_letter'     => $selectedLetters ?: null,
                    'is_correct'          => !empty($selIds) ? (bool) ($ans?->is_correct ?? false) : null,
                    'options'             => $opts->map(fn ($o) => [
                        'id'         => $o->id,
                        'letter'     => $o->letter,
                        'text'       => $o->text,
                        'is_correct' => (bool) $o->is_correct,
                    ])->values(),
                ];
            }
        }

        return response()->json([
            'success' => true,
            'data'    => [
                'result_id'       => $result->id,
                'student_name'    => $result->user?->name ?? 'Siswa',
                'exam_title'      => $result->exam?->title ?? '—',
                'total_questions' => $result->total_questions,
                'mcq_correct'     => $mcqCorrect,
                'is_graded'       => (bool) ($result->is_graded ?? true),
                'score'           => (float) $result->score,
                'essay_questions' => $essayItems,
                'all_questions'   => $allQuestions,
            ],
        ], 200);
    }

    /**
     * Simpan koreksi essay oleh tutor & terbitkan nilai akhir ke siswa.
     * POST /api/tutor/exam-results/{resultId}/grade
     */
    public function gradeEssaySubmission(Request $request, $resultId)
    {
        $result = ExamResult::with(['exam.questions'])->find($resultId);
        if (!$result) {
            return response()->json(['success' => false, 'message' => 'Hasil ujian tidak ditemukan.'], 404);
        }

        $request->validate([
            'grades'               => 'nullable|array',
            'grades.*.question_id' => 'required|exists:questions,id',
            'grades.*.is_correct'  => 'required|boolean',
            'custom_score'         => 'nullable|numeric|min:0|max:100',
        ]);

        foreach ($request->input('grades', []) as $g) {
            StudentAnswer::updateOrCreate(
                [
                    'attempt_id'  => $result->attempt_id,
                    'question_id' => $g['question_id'],
                ],
                [
                    'is_correct'  => (bool) $g['is_correct'],
                    'answered_at' => now(),
                ]
            );
        }

        $totalQuestions = max(1, (int) $result->total_questions);
        $correctAnswers = StudentAnswer::where('attempt_id', $result->attempt_id)
            ->where('is_correct', true)
            ->count();

        $score = $request->filled('custom_score')
            ? round((float) $request->input('custom_score'), 2)
            : round(($correctAnswers / $totalQuestions) * 100, 2);

        $result->update([
            'correct_answers' => $correctAnswers,
            'score'           => $score,
            'is_graded'       => true,
            'graded_at'       => now(),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Koreksi essay disimpan dan nilai telah diterbitkan ke siswa.',
            'data'    => $result->fresh(),
        ], 200);
    }

    /**
     * Reset/hapus hasil ujian/quiz milik satu siswa agar dapat mengerjakan ulang,
     * tanpa mengubah nilai siswa lainnya.
     * DELETE /api/tutor/exam-results/{resultId}
     */
    public function resetStudentResult(Request $request, $resultId)
    {
        $user = $request->user();
        $result = ExamResult::with('exam')->find($resultId);

        if (!$result) {
            return response()->json([
                'success' => false,
                'message' => 'Hasil ujian siswa tidak ditemukan.',
            ], 404);
        }

        if ($user->role !== 'super_admin' && (int) $result->exam?->tenant_id !== (int) $user->tenant_id) {
            return response()->json([
                'success' => false,
                'message' => 'Akses ditolak. Hasil ujian ini bukan milik bimbel Anda.',
            ], 403);
        }

        $examId = $result->exam_id;
        $studentId = $result->user_id;

        \Illuminate\Support\Facades\DB::transaction(function () use ($examId, $studentId) {
            $attemptIds = \App\Models\ExamAttempt::where('exam_id', $examId)
                ->where('user_id', $studentId)
                ->pluck('id');

            if ($attemptIds->isNotEmpty()) {
                StudentAnswer::whereIn('attempt_id', $attemptIds)->delete();
            }

            ExamResult::where('exam_id', $examId)
                ->where('user_id', $studentId)
                ->delete();

            \App\Models\ExamAttempt::where('exam_id', $examId)
                ->where('user_id', $studentId)
                ->delete();
        });

        ActivityLog::record('RESET_EXAM_RESULT', [
            'result_id'  => (int) $resultId,
            'exam_id'    => $examId,
            'student_id' => $studentId,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Nilai dan percobaan siswa berhasil direset. Siswa dapat mengerjakan ulang.',
        ], 200);
    }

    /**
     * Export rekap nilai kelas ke file Excel (.xlsx) bergaya LMS.
     * - Jika exam_id dipilih: nilai + detail jawaban benar/salah per soal + total/nilai akhir.
     * - Jika semua ujian: rekap per quiz & ujian, total/rata-rata quiz, total/rata-rata ujian, total keseluruhan, + sheet detail jawaban per soal.
     */
    public function exportClassResults(Request $request, $classId)
    {
        $examId = $request->query('exam_id');
        $csId   = $request->query('cs_id');
        $classroom = Classroom::find($classId);
        if (!$classroom) {
            return response()->json(['success' => false, 'message' => 'Kelas tidak ditemukan.'], 404);
        }

        // Ambil seluruh siswa kelas / mata pelajaran
        $memberIds = $classroom->students()->pluck('users.id');
        $subjectStudentIds = \Illuminate\Support\Facades\DB::table('classroom_subject_students')
            ->join('classroom_subjects', 'classroom_subject_students.classroom_subject_id', '=', 'classroom_subjects.id')
            ->where('classroom_subjects.classroom_id', $classroom->id)
            ->when($csId, fn ($q) => $q->where('classroom_subjects.id', (int) $csId))
            ->pluck('classroom_subject_students.user_id');
        $resultUserIds = ExamResult::when($examId, fn ($q) => $q->where('exam_id', $examId))
            ->when(!$examId, fn ($q) => $q->whereHas('exam', fn ($eq) => $eq->where('classroom_id', $classroom->id)
                ->when($csId, fn ($sq) => $sq->where(fn ($sub) => $sub->where('classroom_subject_id', (int) $csId)->orWhereNull('classroom_subject_id')))))
            ->pluck('user_id');
        $allStudentIds = $memberIds->merge($subjectStudentIds)->merge($resultUserIds)->unique()->values();
        $students = \App\Models\User::whereIn('id', $allStudentIds)->select('id', 'name', 'email')->orderBy('name')->get();

        $writer = new \App\Support\SimpleXlsxWriter();

        if ($examId) {
            $exam = \App\Models\Exam::with('questions.options')->find($examId);
            $questions = $exam ? $exam->questions->sortBy('id')->values() : collect();
            $results = ExamResult::where('exam_id', $examId)
                ->whereIn('user_id', $allStudentIds)
                ->orderByDesc('id')
                ->get()
                ->unique('user_id')
                ->keyBy('user_id');

            $attemptIds = $results->pluck('attempt_id')->filter()->values();
            $answersByAttempt = StudentAnswer::whereIn('attempt_id', $attemptIds)
                ->get()
                ->groupBy('attempt_id')
                ->map(fn ($grp) => $grp->keyBy('question_id'));

            $headers = ['No', 'Nama Siswa', 'Email', 'Status'];
            foreach ($questions as $i => $q) {
                $isEssay = ($q->question_type ?? 'multiple_choice') === 'essay' || str_starts_with((string) $q->text, '[ESSAY] ');
                $headers[] = 'S' . ($i + 1) . ($isEssay ? ' (Essay)' : ' (PG)');
            }
            $headers = array_merge($headers, ['Benar', 'Salah', 'Nilai Akhir']);

            $rows = [];
            $scoreSum = 0;
            $scoreCount = 0;

            foreach ($students as $idx => $student) {
                $res = $results->get($student->id);
                $isGraded = $res ? (bool) ($res->is_graded ?? true) : false;
                $statusLabel = !$res ? 'Belum Mengerjakan' : ($isGraded ? 'Selesai' : 'Menunggu Koreksi');
                $row = [$idx + 1, $student->name, $student->email, $statusLabel];

                $benar = 0;
                $salah = 0;
                $ansMap = $res && $res->attempt_id ? ($answersByAttempt->get($res->attempt_id) ?? collect()) : collect();

                foreach ($questions as $q) {
                    if (!$res) {
                        $row[] = '-';
                        continue;
                    }
                    $ans = $ansMap->get($q->id);
                    $isEssay = ($q->question_type ?? 'multiple_choice') === 'essay' || str_starts_with((string) $q->text, '[ESSAY] ');
                    if ($isEssay) {
                        if (!$isGraded) {
                            $row[] = 'Menunggu';
                        } elseif ($ans && $ans->is_correct) {
                            $row[] = 'Benar';
                            $benar++;
                        } else {
                            $row[] = 'Salah';
                            $salah++;
                        }
                    } else {
                        $opts = $q->options->keyBy('id');
                        $selIds = ($q->question_type ?? 'multiple_choice') === 'multiple_select'
                            ? array_map('intval', $ans?->selected_option_ids ?? [])
                            : ($ans?->option_id ? [(int) $ans->option_id] : []);
                        $chosenLetters = collect($selIds)->map(fn ($oid) => $opts->get($oid)?->letter)->filter()->implode(', ');
                        if ($chosenLetters === '') {
                            $row[] = 'Kosong (Salah)';
                            $salah++;
                        } elseif ($ans->is_correct) {
                            $row[] = "{$chosenLetters} (Benar)";
                            $benar++;
                        } else {
                            $row[] = "{$chosenLetters} (Salah)";
                            $salah++;
                        }
                    }
                }

                $finalScore = ($res && $isGraded) ? round((float) $res->score, 2) : ($res ? 'Menunggu' : '-');
                if ($res && $isGraded) {
                    $scoreSum += (float) $res->score;
                    $scoreCount++;
                }

                $row[] = $res ? $benar : '-';
                $row[] = $res ? ($isGraded ? $salah : '-') : '-';
                $row[] = $finalScore;
                $rows[] = $row;
            }

            $summary = array_fill(0, count($headers), '');
            $summary[1] = 'Rata-rata Kelas';
            $summary[count($headers) - 1] = $scoreCount > 0 ? round($scoreSum / $scoreCount, 2) : '-';

            $examTitle = $exam?->title ?? 'Ujian';
            $writer->addSheet(
                'Rekap Nilai',
                "REKAP NILAI & JAWABAN — {$classroom->name} ({$examTitle})",
                $headers,
                $rows,
                $summary
            );
        } else {
            $exams = \App\Models\Exam::with('questions.options')
                ->where('classroom_id', $classroom->id)
                ->when($csId, fn ($q) => $q->where(fn ($sub) => $sub->where('classroom_subject_id', (int) $csId)->orWhereNull('classroom_subject_id')))
                ->orderBy('id')
                ->get();
            $quizzes = $exams->filter(fn ($e) => ($e->exam_type ?? 'exam') === 'quiz')->values();
            $mainExams = $exams->filter(fn ($e) => ($e->exam_type ?? 'exam') !== 'quiz')->values();

            $results = ExamResult::whereIn('exam_id', $exams->pluck('id'))
                ->whereIn('user_id', $allStudentIds)
                ->orderByDesc('id')
                ->get();

            $resultByUserExam = [];
            foreach ($results as $r) {
                $k = "{$r->user_id}_{$r->exam_id}";
                if (!isset($resultByUserExam[$k])) {
                    $resultByUserExam[$k] = $r;
                }
            }

            $headers = ['No', 'Nama Siswa', 'Email'];
            foreach ($quizzes as $qz) {
                $headers[] = "[Quiz] {$qz->title}";
            }
            if ($quizzes->isNotEmpty()) {
                $headers[] = 'Total Nilai Quiz';
                $headers[] = 'Rata-rata Quiz';
            }
            foreach ($mainExams as $ex) {
                $headers[] = "[Ujian] {$ex->title}";
            }
            if ($mainExams->isNotEmpty()) {
                $headers[] = 'Total Nilai Ujian';
                $headers[] = 'Rata-rata Ujian';
            }
            $headers[] = 'Total Keseluruhan';
            $headers[] = 'Nilai Akhir (Rata-rata)';

            $rows = [];
            $allFinalSum = 0;
            $allFinalCount = 0;

            foreach ($students as $idx => $student) {
                $row = [$idx + 1, $student->name, $student->email];

                $quizSum = 0;
                $quizCnt = 0;
                foreach ($quizzes as $qz) {
                    $r = $resultByUserExam["{$student->id}_{$qz->id}"] ?? null;
                    $isGraded = $r ? (bool) ($r->is_graded ?? true) : false;
                    if ($r && $isGraded) {
                        $sc = round((float) $r->score, 2);
                        $row[] = $sc;
                        $quizSum += $sc;
                        $quizCnt++;
                    } elseif ($r) {
                        $row[] = 'Menunggu';
                    } else {
                        $row[] = '-';
                    }
                }
                if ($quizzes->isNotEmpty()) {
                    $row[] = $quizCnt > 0 ? round($quizSum, 2) : 0;
                    $row[] = $quizCnt > 0 ? round($quizSum / $quizCnt, 2) : '-';
                }

                $examSum = 0;
                $examCnt = 0;
                foreach ($mainExams as $ex) {
                    $r = $resultByUserExam["{$student->id}_{$ex->id}"] ?? null;
                    $isGraded = $r ? (bool) ($r->is_graded ?? true) : false;
                    if ($r && $isGraded) {
                        $sc = round((float) $r->score, 2);
                        $row[] = $sc;
                        $examSum += $sc;
                        $examCnt++;
                    } elseif ($r) {
                        $row[] = 'Menunggu';
                    } else {
                        $row[] = '-';
                    }
                }
                if ($mainExams->isNotEmpty()) {
                    $row[] = $examCnt > 0 ? round($examSum, 2) : 0;
                    $row[] = $examCnt > 0 ? round($examSum / $examCnt, 2) : '-';
                }

                $totalAll = round($quizSum + $examSum, 2);
                $totalCnt = $quizCnt + $examCnt;
                $avgAll = $totalCnt > 0 ? round($totalAll / $totalCnt, 2) : '-';
                if ($totalCnt > 0) {
                    $allFinalSum += ($totalAll / $totalCnt);
                    $allFinalCount++;
                }

                $row[] = $totalCnt > 0 ? $totalAll : 0;
                $row[] = $avgAll;
                $rows[] = $row;
            }

            $summary = array_fill(0, count($headers), '');
            $summary[1] = 'Rata-rata Kelas';
            $summary[count($headers) - 1] = $allFinalCount > 0 ? round($allFinalSum / $allFinalCount, 2) : '-';

            $writer->addSheet(
                'Rekap Nilai LMS',
                "REKAP NILAI KESELURUHAN (QUIZ & UJIAN) — {$classroom->name}",
                $headers,
                $rows,
                $summary
            );

            // Sheet 2: Detail Jawaban PG & Essay per soal untuk semua ujian yang sudah dikerjakan
            $attemptIds = collect($resultByUserExam)->pluck('attempt_id')->filter()->values();
            $answersByAttempt = StudentAnswer::whereIn('attempt_id', $attemptIds)
                ->get()
                ->groupBy('attempt_id')
                ->map(fn ($grp) => $grp->keyBy('question_id'));

            $detailHeaders = ['No', 'Nama Siswa', 'Tipe', 'Judul Quiz / Ujian', 'No. Soal', 'Pertanyaan', 'Jawaban Siswa', 'Status', 'Nilai Ujian'];
            $detailRows = [];
            $dNo = 1;

            foreach ($students as $student) {
                foreach ($exams as $ex) {
                    $r = $resultByUserExam["{$student->id}_{$ex->id}"] ?? null;
                    if (!$r) {
                        continue;
                    }
                    $isGraded = (bool) ($r->is_graded ?? true);
                    $ansMap = $r->attempt_id ? ($answersByAttempt->get($r->attempt_id) ?? collect()) : collect();
                    $tipe = ($ex->exam_type ?? 'exam') === 'quiz' ? 'Quiz' : 'Ujian';
                    $qNum = 1;

                    foreach ($ex->questions->sortBy('id') as $q) {
                        $ans = $ansMap->get($q->id);
                        $isEssay = ($q->question_type ?? 'multiple_choice') === 'essay' || str_starts_with((string) $q->text, '[ESSAY] ');
                        $cleanQ = preg_replace('/^\[ESSAY\]\s*/', '', (string) $q->text);

                        if ($isEssay) {
                            $ansText = $ans?->essay_answer ?: '(Kosong)';
                            $st = !$isGraded ? 'Menunggu' : (($ans && $ans->is_correct) ? 'Benar' : 'Salah');
                        } else {
                            $opts = $q->options->keyBy('id');
                            $selIds = ($q->question_type ?? 'multiple_choice') === 'multiple_select'
                                ? array_map('intval', $ans?->selected_option_ids ?? [])
                                : ($ans?->option_id ? [(int) $ans->option_id] : []);
                            $chosenTexts = collect($selIds)
                                ->map(fn ($oid) => $opts->get($oid))
                                ->filter()
                                ->map(fn ($o) => "{$o->letter}. {$o->text}")
                                ->implode(' | ');
                            $ansText = $chosenTexts !== '' ? $chosenTexts : '(Kosong)';
                            $st = $chosenTexts === '' ? 'Salah' : ($ans->is_correct ? 'Benar' : 'Salah');
                        }

                        $detailRows[] = [
                            $dNo++,
                            $student->name,
                            $tipe,
                            $ex->title,
                            'S' . $qNum++,
                            mb_substr($cleanQ, 0, 80),
                            mb_substr($ansText, 0, 60),
                            $st,
                            $isGraded ? round((float) $r->score, 2) : 'Menunggu',
                        ];
                    }
                }
            }

            if (!empty($detailRows)) {
                $writer->addSheet(
                    'Detail Jawaban',
                    "DETAIL JAWABAN SISWA PER SOAL — {$classroom->name}",
                    $detailHeaders,
                    $detailRows
                );
            }
        }

        $safeClass = preg_replace('/[^A-Za-z0-9_\-]/', '_', $classroom->name);
        $fileName = "Rekap_Nilai_{$safeClass}_" . date('Ymd_His') . '.xlsx';
        $binary = $writer->toBinary();

        return response($binary, 200, [
            'Content-Type'        => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition' => "attachment; filename=\"{$fileName}\"",
            'Cache-Control'       => 'max-age=0',
        ]);
    }

    /**
     * Ringkasan Dashboard Admin Bimbel.
     * Sesuai format adminService.js -> getDashboard()
     */
    public function getAdminDashboard()
    {
        $user = auth()->user();
        $tenantId = $user->tenant_id;

        // 1. Data Paket / Langganan
        $subscription = Subscription::with('package')
            ->where('tenant_id', $tenantId)
            ->where('status', 'aktif')
            ->latest()
            ->first();

        // Hanya hitung pengguna yang menggunakan kuota (tutor & siswa), admin_bimbel tidak dihitung
        $usersCount = User::where('tenant_id', $tenantId)
            ->whereIn('role', ['tutor', 'siswa'])
            ->count();
        $limit = $subscription?->package?->max_users ?? 50;

        $activeUntil = now()->addMonth()->toDateString();
        if ($subscription && $subscription->end_date) {
            $activeUntil = is_string($subscription->end_date)
                ? substr($subscription->end_date, 0, 10)
                : $subscription->end_date->toDateString();
        }

        $plan = [
            'name'          => $subscription?->package?->name ?? 'Paket Trial Bimbel',
            'billing_cycle' => 'Bulanan',
            'active_until'  => $activeUntil,
            'users_used'    => $usersCount,
            'users_limit'   => $limit,
        ];

        // 2. KPIs
        $studentsCount = User::where('tenant_id', $tenantId)->where('role', 'siswa')->count();
        $tutorsCount   = User::where('tenant_id', $tenantId)->where('role', 'tutor')->count();
        $classesCount  = Classroom::where('tenant_id', $tenantId)->count();
        $avgScore      = ExamResult::where('tenant_id', $tenantId)->avg('score');

        $kpis = [
            'students'  => $studentsCount,
            'tutors'    => $tutorsCount,
            'classes'   => $classesCount,
            'avg_score' => $avgScore ? round((float) $avgScore, 1) : 0,
        ];

        // 3. Week Sessions
        $schedules = Schedule::with(['classroom:id,name', 'subject:id,name', 'tutor:id,name'])
            ->where('tenant_id', $tenantId)
            ->get();

        $weekDays = [];
        $dayNames = [1 => 'Senin', 2 => 'Selasa', 3 => 'Rabu', 4 => 'Kamis', 5 => 'Jumat', 6 => 'Sabtu', 7 => 'Minggu'];

        foreach ($dayNames as $num => $dayName) {
            $daySessions = $schedules->where('day_of_week', $num)->values()->map(function ($s) {
                return [
                    'id'         => $s->id,
                    'time_start' => substr($s->start_time, 0, 5),
                    'time_end'   => substr($s->end_time, 0, 5),
                    'subject'    => $s->subject?->name ?? 'Umum',
                    'class_name' => $s->classroom?->name ?? 'Kelas',
                    'tutor_name' => $s->tutor?->name ?? 'Tutor',
                    'color'      => 'blue',
                ];
            });

            $weekDays[] = [
                'label'    => $dayName,
                'date'     => now()->startOfWeek()->addDays($num - 1)->format('d M'),
                'sessions' => $daySessions,
            ];
        }

        // 4. Performa Kelas
        $classrooms = Classroom::where('tenant_id', $tenantId)
            ->with(['tutors:id,name', 'students:id'])
            ->get();

        $performance = $classrooms->map(function ($cls) use ($tenantId) {
            $examIds = Exam::where('classroom_id', $cls->id)->pluck('id');
            $classAvg = ExamResult::whereIn('exam_id', $examIds)->avg('score');

            return [
                'class_id'      => $cls->id,
                'class_name'    => $cls->name,
                'tutor_name'    => $cls->tutors->first()?->name ?? 'Belum Ditentukan',
                'student_count' => $cls->students->count(),
                'exam_count'    => $examIds->count(),
                'avg_score'     => $classAvg ? round((float) $classAvg, 1) : 0,
            ];
        });

        return response()->json([
            'success' => true,
            'data'    => [
                'plan'        => $plan,
                'kpis'        => $kpis,
                'week'        => [
                    'range_label' => now()->startOfWeek()->format('d M') . ' - ' . now()->endOfWeek()->format('d M Y'),
                    'days'        => $weekDays,
                ],
                'performance' => $performance,
            ],
        ], 200);
    }

    /**
     * Export Performa Kelas ke CSV.
     */
    public function exportPerformance(): StreamedResponse
    {
        $user = auth()->user();
        $tenantId = $user->tenant_id;
        $classrooms = Classroom::where('tenant_id', $tenantId)->with(['tutors:id,name', 'students:id'])->get();

        $fileName = 'Performa_Kelas_' . date('Ymd_His') . '.csv';

        return response()->streamDownload(function () use ($classrooms, $tenantId) {
            $handle = fopen('php://output', 'w');
            fputcsv($handle, ['ID Kelas', 'Nama Kelas', 'Tutor Pengampu', 'Jumlah Siswa', 'Jumlah Ujian', 'Rata-rata Skor']);

            foreach ($classrooms as $cls) {
                $examIds = Exam::where('classroom_id', $cls->id)->pluck('id');
                $classAvg = ExamResult::whereIn('exam_id', $examIds)->avg('score');

                fputcsv($handle, [
                    $cls->id,
                    $cls->name,
                    $cls->tutors->first()?->name ?? '-',
                    $cls->students->count(),
                    $examIds->count(),
                    $classAvg ? round((float) $classAvg, 1) : '0',
                ]);
            }
            fclose($handle);
        }, $fileName, [
            'Content-Type' => 'text/csv',
            'Content-Disposition' => "attachment; filename=\"{$fileName}\"",
        ]);
    }
}
