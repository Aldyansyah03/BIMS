<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Classroom;
use App\Models\ClassroomSubject;
use App\Models\ClassroomSubjectStudent;
use App\Models\ExamResult;
use App\Models\Material;
use App\Models\Schedule;
use Illuminate\Http\Request;

/**
 * StudentHelperController
 *
 * Endpoint:
 * - GET /student/classes          → mapel yang diikuti siswa (per classroom_subject)
 * - GET /student/schedule/today   → jadwal hari ini
 * - GET /student/scores           → nilai ujian terbaru
 */
class StudentHelperController extends Controller
{
    /**
     * GET /api/student/classes
     *
     * Mengembalikan daftar mata pelajaran yang diikuti siswa,
     * dikelompokkan per kelas.
     *
     * Struktur response:
     * [
     *   {
     *     id, name, academic_year,          ← data kelas
     *     subjects: [
     *       { cs_id, subject_id, subject_name, tutor_id, tutor_name, material_count }
     *     ]
     *   }
     * ]
     */
    public function myClasses(Request $request)
    {
        $user = auth()->user();

        // Ambil semua classroom_subject_id yang dimiliki siswa ini
        $csIds = ClassroomSubjectStudent::where('user_id', $user->id)
            ->pluck('classroom_subject_id');

        if ($csIds->isEmpty()) {
            return response()->json(['success' => true, 'data' => []]);
        }

        // Load classroom_subjects beserta kelas, mapel, tutor
        $classroomSubjects = ClassroomSubject::whereIn('id', $csIds)
            ->with([
                'classroom:id,name,academic_year,is_active',
                'subject:id,name,code',
                'tutor:id,name',
            ])
            ->get();

        // Hitung jumlah materi per classroom_subject (via classroom_id)
        // Material masih terikat classroom_id, jadi kita pakai itu
        $materialCounts = \App\Models\Material::selectRaw('classroom_id, COUNT(*) as cnt')
            ->whereIn('classroom_id', $classroomSubjects->pluck('classroom_id')->unique())
            ->groupBy('classroom_id')
            ->pluck('cnt', 'classroom_id');

        // Kelompokkan per kelas
        $grouped = $classroomSubjects->groupBy('classroom_id');

        $data = $grouped->map(function ($items, $classroomId) use ($materialCounts) {
            $classroom = $items->first()->classroom;
            return [
                'id'            => $classroom->id,
                'name'          => $classroom->name,
                'academic_year' => $classroom->academic_year,
                'is_active'     => $classroom->is_active,
                'subjects'      => $items->map(fn($cs) => [
                    'cs_id'          => $cs->id,
                    'subject_id'     => $cs->subject_id,
                    'subject_name'   => $cs->subject?->name ?? '—',
                    'subject_code'   => $cs->subject?->code,
                    'tutor_id'       => $cs->tutor_id,
                    'tutor_name'     => $cs->tutor?->name ?? '—',
                    'material_count' => $materialCounts[$cs->classroom_id] ?? 0,
                ])->values(),
            ];
        })->values();

        return response()->json(['success' => true, 'data' => $data]);
    }

    /**
     * GET /api/student/schedule/today
     */
    public function todaySchedule(Request $request)
    {
        $user  = auth()->user();
        $today = now()->dayOfWeekIso;

        // Ambil classroom_id dari mapel yang diikuti siswa
        $csIds = ClassroomSubjectStudent::where('user_id', $user->id)
            ->pluck('classroom_subject_id');
        $classroomIds = ClassroomSubject::whereIn('id', $csIds)
            ->pluck('classroom_id')->unique();

        $schedules = Schedule::with(['classroom:id,name', 'subject:id,name', 'tutor:id,name'])
            ->whereIn('classroom_id', $classroomIds)
            ->where('day_of_week', $today)
            ->orderBy('start_time')
            ->get();

        $data = $schedules->map(fn($s) => [
            'id'           => $s->id,
            'start_time'   => substr($s->start_time, 0, 5),
            'end_time'     => substr($s->end_time, 0, 5),
            'subject'      => $s->subject?->name ?? 'Umum',
            'class_name'   => $s->classroom?->name ?? '—',
            'tutor_name'   => $s->tutor?->name ?? '—',
            'type'         => 'class',
            'room_or_link' => $s->room_or_link,
        ]);

        return response()->json(['success' => true, 'data' => $data]);
    }

    /**
     * GET /api/student/scores?limit=5
     */
    public function myScores(Request $request)
    {
        $user  = auth()->user();
        $limit = (int) $request->query('limit', 5);

        $results = ExamResult::where('user_id', $user->id)
            ->where('is_graded', true)
            ->whereHas('exam', fn($q) => $q->where('count_toward_grade', true))
            ->with('exam:id,title,exam_type')
            ->orderBy('graded_at', 'desc')
            ->take($limit)
            ->get();

        $data = $results->map(fn($r) => [
            'id'           => $r->id,
            'result_id'    => $r->id,
            'exam_title'   => $r->exam?->title ?? '—',
            'exam_type'    => $r->exam?->exam_type ?? 'exam',
            'submitted_at' => $r->graded_at?->toIso8601String(),
            'score'        => (float) $r->score,
        ]);

        return response()->json(['success' => true, 'data' => $data]);
    }
}
