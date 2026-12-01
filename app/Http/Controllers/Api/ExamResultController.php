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
        $questions = $exam->questions()->orderBy('id', 'asc')->get();
        $answers = StudentAnswer::where('attempt_id', $attempt->id)->get()->keyBy('question_id');

        $questionResults = [];
        $correct = 0;
        $wrong = 0;
        $blank = 0;

        foreach ($questions as $index => $q) {
            $ans = $answers->get($q->id);
            if (!$ans || (empty($ans->option_id) && empty(trim((string) $ans->essay_answer)))) {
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

        $isGraded = (bool) ($result->is_graded ?? true);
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
                'score'                 => $isGraded ? (float) $result->score : null,
                'correct'               => $isGraded ? $correct : null,
                'wrong'                 => $isGraded ? $wrong : null,
                'blank'                 => $blank,
                'total'                 => $result->total_questions,
                'question_results'      => $questionResults,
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
        $classroom = Classroom::find($classId);

        if (!$classroom) {
            return response()->json([
                'success' => false,
                'message' => 'Kelas tidak ditemukan.',
            ], 404);
        }

        // Ambil seluruh siswa di kelas (via classroom_members & classroom_subject_students)
        $memberIds = $classroom->students()->pluck('users.id');
        $subjectStudentIds = \Illuminate\Support\Facades\DB::table('classroom_subject_students')
            ->join('classroom_subjects', 'classroom_subject_students.classroom_subject_id', '=', 'classroom_subjects.id')
            ->where('classroom_subjects.classroom_id', $classroom->id)
            ->pluck('classroom_subject_students.user_id');
        $allStudentIds = $memberIds->merge($subjectStudentIds)->unique()->values();
        $students = \App\Models\User::whereIn('id', $allStudentIds)->select('id', 'name', 'email')->orderBy('name')->get();

        $resultsQuery = ExamResult::with('exam:id,title,exam_type')
            ->whereIn('user_id', $allStudentIds)
            ->orderByDesc('id');
        if ($examId) {
            $resultsQuery->where('exam_id', $examId);
        } else {
            $resultsQuery->whereHas('exam', fn ($q) => $q->where('classroom_id', $classroom->id));
        }
        $examResults = $resultsQuery->get()->unique('user_id')->keyBy('user_id');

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
        $result = ExamResult::with(['user:id,name,email', 'exam.questions', 'attempt'])->find($resultId);
        if (!$result) {
            return response()->json(['success' => false, 'message' => 'Hasil ujian tidak ditemukan.'], 404);
        }

        $answers = StudentAnswer::where('attempt_id', $result->attempt_id)->get()->keyBy('question_id');
        $essayItems = [];
        $mcqCorrect = 0;

        foreach ($result->exam->questions->sortBy('id') as $q) {
            $ans = $answers->get($q->id);
            $isEssay = ($q->question_type ?? 'multiple_choice') === 'essay' || str_starts_with((string) $q->text, '[ESSAY] ');
            if ($isEssay) {
                $essayItems[] = [
                    'question_id'      => $q->id,
                    'text'             => preg_replace('/^\[ESSAY\]\s*/', '', (string) $q->text),
                    'essay_answer_key' => $q->essay_answer_key,
                    'student_answer'   => $ans?->essay_answer ?? '',
                    'is_correct'       => (bool) ($ans?->is_correct ?? false),
                ];
            } elseif ($ans && $ans->is_correct) {
                $mcqCorrect++;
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
     * Export rekap nilai kelas ke file CSV.
     * Sesuai format tutorService.js -> exportResults(classId, examId)
     */
    public function exportClassResults(Request $request, $classId): StreamedResponse
    {
        $examId = $request->query('exam_id');
        $classroom = Classroom::find($classId);

        $students = $classroom ? $classroom->students()->get() : collect();
        $resultsQuery = ExamResult::whereIn('user_id', $students->pluck('id'));
        if ($examId) {
            $resultsQuery->where('exam_id', $examId);
        }
        $examResults = $resultsQuery->get()->keyBy('user_id');

        $fileName = 'Rekap_Nilai_' . ($classroom ? str_replace(' ', '_', $classroom->name) : 'Kelas') . '_' . date('Ymd_His') . '.csv';

        return response()->streamDownload(function () use ($students, $examResults) {
            $handle = fopen('php://output', 'w');
            fputcsv($handle, ['No', 'Nama Siswa', 'Email', 'Status Pengerjaan', 'Nilai Skor']);

            foreach ($students as $index => $student) {
                $res = $examResults->get($student->id);
                fputcsv($handle, [
                    $index + 1,
                    $student->name,
                    $student->email,
                    $res ? 'Selesai' : 'Belum Mengerjakan',
                    $res ? $res->score : '-',
                ]);
            }
            fclose($handle);
        }, $fileName, [
            'Content-Type' => 'text/csv',
            'Content-Disposition' => "attachment; filename=\"{$fileName}\"",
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

        $usersCount = User::where('tenant_id', $tenantId)->count();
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
