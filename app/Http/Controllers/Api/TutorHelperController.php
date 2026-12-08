<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Classroom;
use App\Models\Exam;
use Illuminate\Http\Request;

/**
 * TutorHelperController
 *
 * Menyediakan endpoint tambahan yang dibutuhkan oleh halaman TutorClass.jsx:
 * - Daftar kelas tutor (GET /tutor/classes)
 * - Ujian per kelas  (GET /tutor/classes/:classId/exams)
 * - Buat ujian       (POST /tutor/classes/:classId/exams)
 * - Update ujian     (PUT /tutor/exams/:examId)
 * - Publish ujian    (POST /tutor/exams/:examId/publish)
 *
 * Semua endpoint terlindungi oleh middleware auth:sanctum + role:tutor,admin_bimbel,super_admin
 * yang sudah dipasang di routes/api.php.
 */
class TutorHelperController extends Controller
{
    /**
     * GET /api/tutor/classes
     * Kelas yang diampu tutor.
     */
    public function myClasses(Request $request)
    {
        $user = auth()->user();

        $query = Classroom::query()->withCount(['students']);

        if ($user->role === 'tutor') {
            $query->where(function ($outer) use ($user) {
                $outer->whereHas('members', function ($q) use ($user) {
                    $q->where('user_id', $user->id)->where('role_in_class', 'tutor');
                })->orWhereHas('classroomSubjects', function ($q) use ($user) {
                    $q->where('tutor_id', $user->id);
                });
            });
        }
        // admin_bimbel & super_admin melihat semua kelas tenant (sudah difilter oleh BelongsToTenant trait)

        $classrooms = $query->with(['tutors:id,name', 'schedules.subject:id,name', 'classroomSubjects.subject:id,name,code'])
            ->orderBy('name')
            ->get();

        $data = $classrooms->map(function ($cls) use ($user) {
            $scheduleLabel = null;
            if ($cls->schedules->isNotEmpty()) {
                $days = [1 => 'Sen', 2 => 'Sel', 3 => 'Rab', 4 => 'Kam', 5 => 'Jum', 6 => 'Sab', 7 => 'Min'];
                $scheduleLabel = $cls->schedules->map(function ($s) use ($days) {
                    return ($days[$s->day_of_week] ?? '') . ' ' . substr($s->start_time, 0, 5);
                })->unique()->take(2)->implode(', ');
            }

            $csList = $cls->classroomSubjects;
            if ($user->role === 'tutor') {
                $csList = $csList->where('tutor_id', $user->id);
            }

            $csIds = $cls->classroomSubjects->pluck('id')->all();
            $subjectStudentRows = !empty($csIds)
                ? \Illuminate\Support\Facades\DB::table('classroom_subject_students')
                    ->whereIn('classroom_subject_id', $csIds)
                    ->get(['classroom_subject_id', 'user_id'])
                : collect();

            $memberStudentIds = $cls->students()->pluck('users.id');
            $allClassStudentCount = $memberStudentIds
                ->merge($subjectStudentRows->pluck('user_id'))
                ->unique()
                ->count();

            $countByCs = $subjectStudentRows->groupBy('classroom_subject_id');

            return [
                'id'             => $cls->id,
                'name'           => $cls->name,
                'academic_year'  => $cls->academic_year,
                'student_count'  => $allClassStudentCount,
                'schedule_label' => $scheduleLabel,
                'subjects'       => $csList->values()->map(function ($cs) use ($countByCs, $memberStudentIds) {
                    $subUserIds = ($countByCs->get($cs->id) ?? collect())->pluck('user_id');
                    $subCount = $subUserIds->isNotEmpty()
                        ? $subUserIds->unique()->count()
                        : $memberStudentIds->unique()->count();
                    return [
                        'cs_id'         => $cs->id,
                        'subject_id'    => $cs->subject_id,
                        'subject_name'  => $cs->subject?->name ?? '—',
                        'subject_code'  => $cs->subject?->code,
                        'student_count' => $subCount,
                    ];
                }),
            ];
        });

        return response()->json(['success' => true, 'data' => $data]);
    }

    /**
     * GET /api/tutor/classes/:classId/exams
     * Ujian yang ada di kelas.
     * Format respons disesuaikan dengan yang diharapkan TutorClass.jsx.
     */
    public function classExams(Request $request, $classId)
    {
        $user = auth()->user();

        $classroom = Classroom::find($classId);
        if (!$classroom) {
            return response()->json(['success' => false, 'message' => 'Kelas tidak ditemukan.'], 404);
        }

        $query = Exam::with('classroomSubject.subject:id,name')
            ->withCount(['questions', 'attempts'])
            ->where('classroom_id', $classId);

        if ($user->role === 'tutor') {
            $query->where('tutor_id', $user->id);
        }

        if ($request->filled('cs_id')) {
            $csId = (int) $request->query('cs_id');
            $query->where(function ($q) use ($csId) {
                $q->where('classroom_subject_id', $csId)->orWhereNull('classroom_subject_id');
            });
        }

        $exams = $query->orderBy('created_at', 'desc')->get();

        $data = $exams->map(function ($exam) {
            $status = 'draft';
            if ($exam->is_published) {
                $status = now()->isAfter($exam->end_time) ? 'closed' : 'published';
            }

            return [
                'id'                   => $exam->id,
                'classroom_id'         => $exam->classroom_id,
                'classroom_subject_id' => $exam->classroom_subject_id,
                'subject_name'         => $exam->classroomSubject?->subject?->name,
                'title'                => $exam->title,
                'exam_type'          => $exam->exam_type ?: 'exam',
                'week_number'        => $exam->week_number,
                'duration_minutes'   => $exam->duration_minutes,
                'max_attempts'       => ($exam->exam_type ?: 'exam') === 'quiz' ? max(1, (int) ($exam->max_attempts ?? 1)) : 1,
                'grading_method'     => $exam->grading_method ?: 'highest',
                'count_toward_grade' => (bool) ($exam->count_toward_grade ?? true),
                'opens_at'           => $exam->start_time?->toIso8601String(),
                'closes_at'          => $exam->end_time?->toIso8601String(),
                'is_published'       => $exam->is_published,
                'allow_review'       => (bool) ($exam->allow_review ?? false),
                'status'             => $status,
                'question_count'     => $exam->questions_count,
                'attempts_count'     => $exam->attempts_count,
            ];
        });

        return response()->json(['success' => true, 'data' => $data]);
    }

    /**
     * POST /api/tutor/classes/:classId/exams
     * Membuat ujian baru di kelas.
     * Body: { title, duration_minutes, opens_at, closes_at }
     */
    public function createExam(Request $request, $classId)
    {
        $classroom = Classroom::find($classId);
        if (!$classroom) {
            return response()->json(['success' => false, 'message' => 'Kelas tidak ditemukan.'], 404);
        }

        $request->validate([
            'title'                => 'required|string|max:200',
            'classroom_subject_id' => 'nullable|exists:classroom_subjects,id',
            'exam_type'            => 'nullable|in:exam,quiz',
            'week_number'        => 'nullable|integer|min:1|max:52',
            'duration_minutes'   => 'required|integer|min:1',
            'opens_at'           => 'nullable|date',
            'closes_at'          => 'nullable|date|after:opens_at',
            'max_attempts'       => 'nullable|integer|min:1|max:10',
            'grading_method'     => 'nullable|in:highest,average,first,last',
            'count_toward_grade' => 'nullable|boolean',
        ]);

        $user = auth()->user();
        $examType = $request->input('exam_type', 'exam');
        $maxAttempts = $examType === 'quiz' ? max(1, (int) $request->input('max_attempts', 3)) : 1;
        $gradingMethod = $examType === 'quiz' ? $request->input('grading_method', 'highest') : 'highest';
        $countTowardGrade = $examType === 'quiz' ? $request->boolean('count_toward_grade', true) : true;

        $exam = Exam::create([
            'tenant_id'            => $classroom->tenant_id,
            'classroom_id'         => $classId,
            'classroom_subject_id' => $request->filled('classroom_subject_id') ? (int) $request->classroom_subject_id : null,
            'tutor_id'             => $user->role === 'tutor' ? $user->id : ($request->tutor_id ?? $user->id),
            'title'              => $request->title,
            'exam_type'          => $examType,
            'week_number'        => $request->filled('week_number') ? (int) $request->week_number : null,
            'start_time'         => $request->opens_at ?? now()->addDay(),
            'end_time'           => $request->closes_at ?? now()->addDays(7),
            'duration_minutes'   => $request->duration_minutes,
            'max_attempts'       => $maxAttempts,
            'grading_method'     => $gradingMethod,
            'count_toward_grade' => $countTowardGrade,
            'is_published'       => false,
            'allow_review'       => $request->boolean('allow_review', false),
        ]);

        \App\Models\ActivityLog::record('CREATE_EXAM', [
            'exam_id'      => $exam->id,
            'classroom_id' => $classId,
            'title'        => $exam->title,
            'exam_type'    => $exam->exam_type,
        ], $user);

        return response()->json([
            'success' => true,
            'message' => 'Ujian baru berhasil dibuat.',
            'data'    => [
                'id'                   => $exam->id,
                'classroom_id'         => $exam->classroom_id,
                'classroom_subject_id' => $exam->classroom_subject_id,
                'subject_name'         => $exam->classroomSubject?->subject?->name,
                'title'                => $exam->title,
                'exam_type'          => $exam->exam_type,
                'week_number'        => $exam->week_number,
                'duration_minutes'   => $exam->duration_minutes,
                'max_attempts'       => $exam->max_attempts,
                'grading_method'     => $exam->grading_method,
                'count_toward_grade' => (bool) $exam->count_toward_grade,
                'opens_at'           => $exam->start_time?->toIso8601String(),
                'closes_at'          => $exam->end_time?->toIso8601String(),
                'is_published'       => false,
                'status'             => 'draft',
                'question_count'     => 0,
            ],
        ], 201);
    }

    /**
     * PUT /api/tutor/exams/:examId
     * Update metadata ujian.
     */
    public function updateExam(Request $request, $examId)
    {
        $exam = Exam::find($examId);
        if (!$exam) {
            return response()->json(['success' => false, 'message' => 'Ujian tidak ditemukan.'], 404);
        }

        $request->validate([
            'title'                => 'sometimes|required|string|max:200',
            'classroom_subject_id' => 'nullable|exists:classroom_subjects,id',
            'exam_type'            => 'nullable|in:exam,quiz',
            'week_number'        => 'nullable|integer|min:1|max:52',
            'duration_minutes'   => 'sometimes|required|integer|min:1',
            'opens_at'           => 'nullable|date',
            'closes_at'          => 'nullable|date',
            'max_attempts'       => 'nullable|integer|min:1|max:10',
            'grading_method'     => 'nullable|in:highest,average,first,last',
            'count_toward_grade' => 'nullable|boolean',
        ]);

        $examType = $request->input('exam_type', $exam->exam_type ?: 'exam');
        $maxAttempts = $examType === 'quiz'
            ? max(1, (int) $request->input('max_attempts', $exam->max_attempts ?? 3))
            : 1;
        $gradingMethod = $examType === 'quiz'
            ? $request->input('grading_method', $exam->grading_method ?: 'highest')
            : 'highest';
        $countTowardGrade = $examType === 'quiz'
            ? ($request->has('count_toward_grade') ? $request->boolean('count_toward_grade') : ($exam->count_toward_grade ?? true))
            : true;

        $exam->update([
            'title'                => $request->input('title', $exam->title),
            'classroom_subject_id' => $request->exists('classroom_subject_id') ? ($request->filled('classroom_subject_id') ? (int) $request->classroom_subject_id : null) : $exam->classroom_subject_id,
            'exam_type'            => $examType,
            'week_number'        => $request->exists('week_number') ? ($request->filled('week_number') ? (int) $request->week_number : null) : $exam->week_number,
            'duration_minutes'   => $request->input('duration_minutes', $exam->duration_minutes),
            'start_time'         => $request->input('opens_at', $exam->start_time),
            'end_time'           => $request->input('closes_at', $exam->end_time),
            'max_attempts'       => $maxAttempts,
            'grading_method'     => $gradingMethod,
            'count_toward_grade' => $countTowardGrade,
            'allow_review'       => $request->has('allow_review') ? $request->boolean('allow_review') : (bool) ($exam->allow_review ?? false),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Ujian berhasil diperbarui.',
            'data'    => $exam->fresh(),
        ]);
    }

    /**
     * POST /api/tutor/exams/:examId/publish
     * Menerbitkan ujian ke siswa (ER-5.1).
     */
    public function publishExam(Request $request, $examId)
    {
        $exam = Exam::withCount('questions')->find($examId);
        if (!$exam) {
            return response()->json(['success' => false, 'message' => 'Ujian tidak ditemukan.'], 404);
        }

        if ($exam->questions_count === 0) {
            return response()->json([
                'success' => false,
                'message' => 'Ujian belum bisa diterbitkan. Tambahkan minimal satu soal terlebih dahulu.',
            ], 422);
        }

        $exam->is_published = true;
        $exam->save();

        \App\Models\ActivityLog::record('PUBLISH_EXAM', [
            'exam_id' => $exam->id,
            'title'   => $exam->title,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Ujian berhasil diterbitkan ke siswa.',
            'data'    => [
                'id'           => $exam->id,
                'is_published' => true,
                'status'       => 'published',
            ],
        ]);
    }

    /**
     * POST /api/tutor/exams/:examId/toggle-review
     * Persetujuan tutor untuk menampilkan atau menyembunyikan review jawaban di siswa.
     */
    public function toggleReview(Request $request, $examId)
    {
        $exam = Exam::find($examId);
        if (!$exam) {
            return response()->json(['success' => false, 'message' => 'Ujian tidak ditemukan.'], 404);
        }

        $next = $request->has('allow_review')
            ? $request->boolean('allow_review')
            : !((bool) ($exam->allow_review ?? false));

        $exam->allow_review = $next;
        $exam->save();

        \App\Models\ActivityLog::record('TOGGLE_EXAM_REVIEW', [
            'exam_id'      => $exam->id,
            'allow_review' => $next,
        ]);

        return response()->json([
            'success' => true,
            'message' => $next
                ? 'Review jawaban untuk siswa diaktifkan.'
                : 'Review jawaban untuk siswa dinonaktifkan.',
            'data'    => [
                'id'           => $exam->id,
                'allow_review' => $next,
            ],
        ]);
    }
}
