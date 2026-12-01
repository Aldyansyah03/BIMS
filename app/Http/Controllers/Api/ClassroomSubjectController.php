<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Classroom;
use App\Models\ClassroomSubject;
use App\Models\ClassroomSubjectStudent;
use App\Models\User;
use App\Models\Subject;
use Illuminate\Http\Request;

/**
 * ClassroomSubjectController
 *
 * Mengelola mata pelajaran di dalam kelas (classroom_subjects)
 * dan pendaftaran siswa per-mapel (classroom_subject_students).
 *
 * Semua endpoint dilindungi middleware auth:sanctum + role:admin_bimbel,super_admin
 */
class ClassroomSubjectController extends Controller
{
    // ── Helper ────────────────────────────────────────────────────────────────

    private function tenantId(): ?int
    {
        $user = auth()->user();
        return $user->role === 'super_admin' ? null : (int) $user->tenant_id;
    }

    private function findClassroom(int $classroomId): ?Classroom
    {
        $tenantId = $this->tenantId();
        $q = Classroom::where('id', $classroomId);
        if ($tenantId) $q->where('tenant_id', $tenantId);
        return $q->first();
    }

    private function findClassroomSubject(int $csId): ?ClassroomSubject
    {
        $cs = ClassroomSubject::with('classroom')->find($csId);
        if (!$cs) return null;
        $tenantId = $this->tenantId();
        if ($tenantId && $cs->classroom->tenant_id !== $tenantId) return null;
        return $cs;
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // MATA PELAJARAN DI KELAS
    // ═══════════════════════════════════════════════════════════════════════════

    /**
     * GET /api/admin/classrooms/:classroomId/subjects
     * Semua mapel di kelas beserta tutor dan jumlah siswa.
     */
    public function index(int $classroomId)
    {
        $classroom = $this->findClassroom($classroomId);
        if (!$classroom) {
            return response()->json(['success' => false, 'message' => 'Kelas tidak ditemukan.'], 404);
        }

        $subjects = ClassroomSubject::where('classroom_id', $classroomId)
            ->with(['subject:id,name,code', 'tutor:id,name,email'])
            ->withCount('students')
            ->get()
            ->map(fn($cs) => [
                'id'            => $cs->id,
                'subject_id'    => $cs->subject_id,
                'subject_name'  => $cs->subject?->name,
                'subject_code'  => $cs->subject?->code,
                'tutor_id'      => $cs->tutor_id,
                'tutor_name'    => $cs->tutor?->name,
                'tutor_email'   => $cs->tutor?->email,
                'student_count' => $cs->students_count,
            ]);

        return response()->json(['success' => true, 'data' => $subjects]);
    }

    /**
     * POST /api/admin/classrooms/:classroomId/subjects
     * Tambah mapel ke kelas.
     * Body: { subject_name, tutor_id }
     *   - subject_name : nama mapel bebas (string). Auto-create Subject jika belum ada di tenant.
     *   - tutor_id     : ID tutor penanggung jawab.
     */
    public function store(Request $request, int $classroomId)
    {
        $classroom = $this->findClassroom($classroomId);
        if (!$classroom) {
            return response()->json(['success' => false, 'message' => 'Kelas tidak ditemukan.'], 404);
        }

        $request->validate([
            'subject_name' => 'required|string|max:100',
            'tutor_id'     => 'required|integer|exists:users,id',
        ]);

        $tenantId = $this->tenantId() ?? $classroom->tenant_id;

        // Cari atau buat Subject berdasarkan nama (case-insensitive) di tenant ini
        $subject = Subject::where('tenant_id', $tenantId)
            ->whereRaw('LOWER(name) = ?', [strtolower(trim($request->subject_name))])
            ->first();

        if (!$subject) {
            $subject = Subject::create([
                'tenant_id' => $tenantId,
                'name'      => trim($request->subject_name),
            ]);
        }

        // Cek mapel sudah ada di kelas ini
        $exists = ClassroomSubject::where('classroom_id', $classroomId)
            ->where('subject_id', $subject->id)
            ->exists();
        if ($exists) {
            return response()->json([
                'success' => false,
                'message' => 'Mata pelajaran ini sudah ada di kelas.',
            ], 422);
        }

        // Validasi tutor
        $tutor = User::where('id', $request->tutor_id)->where('role', 'tutor')->first();
        if (!$tutor) {
            return response()->json(['success' => false, 'message' => 'Tutor tidak ditemukan.'], 404);
        }

        $cs = ClassroomSubject::create([
            'classroom_id' => $classroomId,
            'subject_id'   => $subject->id,
            'tutor_id'     => $request->tutor_id,
        ]);

        $cs->load(['subject:id,name,code', 'tutor:id,name,email']);

        return response()->json([
            'success' => true,
            'message' => 'Mata pelajaran berhasil ditambahkan ke kelas.',
            'data'    => [
                'id'           => $cs->id,
                'subject_id'   => $cs->subject_id,
                'subject_name' => $cs->subject?->name,
                'subject_code' => $cs->subject?->code,
                'tutor_id'     => $cs->tutor_id,
                'tutor_name'   => $cs->tutor?->name,
                'tutor_email'  => $cs->tutor?->email,
                'student_count'=> 0,
            ],
        ], 201);
    }

    /**
     * PUT /api/admin/classroom-subjects/:id
     * Ganti tutor pengampu mapel.
     * Body: { tutor_id }
     */
    public function update(Request $request, int $id)
    {
        $cs = $this->findClassroomSubject($id);
        if (!$cs) {
            return response()->json(['success' => false, 'message' => 'Data tidak ditemukan.'], 404);
        }

        $request->validate(['tutor_id' => 'required|integer|exists:users,id']);

        $tutor = User::where('id', $request->tutor_id)->where('role', 'tutor')->first();
        if (!$tutor) {
            return response()->json(['success' => false, 'message' => 'Tutor tidak ditemukan.'], 404);
        }

        $cs->update(['tutor_id' => $request->tutor_id]);

        return response()->json([
            'success' => true,
            'message' => 'Tutor pengampu berhasil diperbarui.',
        ]);
    }

    /**
     * DELETE /api/admin/classroom-subjects/:id
     * Hapus mapel dari kelas (beserta semua siswa yang terdaftar di mapel ini).
     */
    public function destroy(int $id)
    {
        $cs = $this->findClassroomSubject($id);
        if (!$cs) {
            return response()->json(['success' => false, 'message' => 'Data tidak ditemukan.'], 404);
        }

        $cs->delete(); // cascade ke classroom_subject_students

        return response()->json([
            'success' => true,
            'message' => 'Mata pelajaran berhasil dihapus dari kelas.',
        ]);
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // SISWA PER MAPEL
    // ═══════════════════════════════════════════════════════════════════════════

    /**
     * GET /api/admin/classroom-subjects/:id/students
     * Daftar siswa yang terdaftar di mapel ini.
     */
    public function students(int $id)
    {
        $cs = $this->findClassroomSubject($id);
        if (!$cs) {
            return response()->json(['success' => false, 'message' => 'Data tidak ditemukan.'], 404);
        }

        $students = $cs->students()
            ->select('users.id', 'users.name', 'users.email', 'users.is_active')
            ->orderBy('users.name')
            ->get()
            ->map(fn($u) => [
                'id'        => $u->id,
                'name'      => $u->name,
                'email'     => $u->email,
                'is_active' => $u->is_active,
            ]);

        return response()->json(['success' => true, 'data' => $students]);
    }

    /**
     * POST /api/admin/classroom-subjects/:id/students
     * Daftarkan satu atau banyak siswa ke mapel ini.
     * Body: { student_ids: [1, 2, 3] }
     */
    public function addStudents(Request $request, int $id)
    {
        $cs = $this->findClassroomSubject($id);
        if (!$cs) {
            return response()->json(['success' => false, 'message' => 'Data tidak ditemukan.'], 404);
        }

        $request->validate([
            'student_ids'   => 'required|array|min:1',
            'student_ids.*' => 'integer|exists:users,id',
        ]);

        $tenantId = $this->tenantId();
        $added = $skipped = 0;

        foreach ($request->student_ids as $userId) {
            $user = User::find($userId);
            if (!$user || $user->role !== 'siswa') { $skipped++; continue; }
            if ($tenantId && $user->tenant_id !== $tenantId) { $skipped++; continue; }

            $exists = ClassroomSubjectStudent::where('classroom_subject_id', $cs->id)
                ->where('user_id', $userId)->exists();
            if ($exists) { $skipped++; continue; }

            ClassroomSubjectStudent::create([
                'classroom_subject_id' => $cs->id,
                'user_id'              => $userId,
                'joined_at'            => now(),
            ]);
            $added++;
        }

        return response()->json([
            'success' => true,
            'message' => "{$added} siswa berhasil didaftarkan, {$skipped} dilewati.",
            'added'   => $added,
        ]);
    }

    /**
     * DELETE /api/admin/classroom-subjects/:id/students/:userId
     * Keluarkan siswa dari mapel ini.
     */
    public function removeStudent(int $id, int $userId)
    {
        $cs = $this->findClassroomSubject($id);
        if (!$cs) {
            return response()->json(['success' => false, 'message' => 'Data tidak ditemukan.'], 404);
        }

        ClassroomSubjectStudent::where('classroom_subject_id', $cs->id)
            ->where('user_id', $userId)
            ->delete();

        return response()->json(['success' => true, 'message' => 'Siswa berhasil dikeluarkan dari mata pelajaran.']);
    }
}
