<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Classroom;
use App\Models\Material;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class MaterialController extends Controller
{
    /**
     * Ambil daftar materi per kelas (Tutor / Siswa / Admin).
     * Sesuai format tutorService.js -> getMaterials(classId)
     */
    public function getMaterialsByClass(Request $request, $classId)
    {
        $classroom = Classroom::find($classId);

        if (!$classroom) {
            return response()->json([
                'success' => false,
                'message' => 'Kelas tidak ditemukan.',
            ], 404);
        }

        $query = Material::where('classroom_id', $classroom->id)
            ->with(['tutor:id,name,email', 'classroomSubject.subject:id,name']);

        if ($request->filled('cs_id')) {
            $csId = (int) $request->query('cs_id');
            $query->where(function ($q) use ($csId) {
                $q->where('classroom_subject_id', $csId)->orWhereNull('classroom_subject_id');
            });
        }

        $materials = $query->orderBy('created_at', 'desc')->get();

        $materials->transform(function ($m) {
            if (!empty($m->file_path)) {
                $protectedUrl = url("/api/materials/{$m->id}/file");
                $m->setAttribute('file_url', $protectedUrl);
                if ($m->type !== 'video' || empty($m->video_url)) {
                    $m->setAttribute('url', $protectedUrl);
                }
            }
            $m->makeHidden('file_path');
            return $m;
        });

        return response()->json([
            'success' => true,
            'data'    => $materials,
        ], 200);
    }

    /**
     * Unggah / terbitkan materi baru (PDF atau Tautan Video).
     * Sesuai format tutorService.js -> publishMaterial(classId, formData)
     * Aturan ER-4.1: Validasi mime-type application/pdf dan ukuran maksimal 20 MB (20480 KB).
     */
    public function publishMaterial(Request $request, $classId)
    {
        $classroom = Classroom::find($classId);

        if (!$classroom) {
            return response()->json([
                'success' => false,
                'message' => 'Kelas tidak ditemukan.',
            ], 404);
        }

        $isEn = str_starts_with(strtolower((string) $request->header('Accept-Language', 'id')), 'en');

        $request->validate([
            'title'                => 'required|string|max:200',
            'classroom_subject_id' => 'nullable|exists:classroom_subjects,id',
            'week_number'          => 'nullable|integer|min:1|max:52',
            'file'         => 'nullable|file|mimes:pdf,mp4,webm,mov,avi,mkv|max:20480', // Maksimal 20 MB - ER-4.1
            'file_url'     => 'nullable|url|max:500',
            'file_type'    => 'nullable|in:pdf,video',
            'file_size_kb' => 'nullable|integer|min:0|max:20480',
            'video_url'    => 'nullable|url|max:255',
        ], $isEn ? [
            'title.required' => 'Material title is required.',
            'file.mimes'     => 'Only PDF or video files (MP4, WebM, MOV, AVI, MKV) are allowed.',
            'file.max'       => 'File size exceeds the 20 MB maximum limit.',
            'file.uploaded'  => 'File size exceeds the 20 MB maximum limit or failed to upload.',
            'video_url.url'  => 'Video link must be a valid URL starting with https://',
        ] : [
            'title.required' => 'Judul materi wajib diisi.',
            'file.mimes'     => 'Format berkas harus berupa PDF atau video (MP4, WebM, MOV, AVI, MKV).',
            'file.max'       => 'Ukuran berkas melebihi batas maksimal 20 MB (ER-4.1).',
            'file.uploaded'  => 'Ukuran berkas melebihi batas maksimal 20 MB atau gagal diunggah.',
            'video_url.url'  => 'Tautan video harus berupa URL yang valid (https://...).',
        ]);

        if (!$request->hasFile('file') && !$request->filled('video_url') && !$request->filled('file_url')) {
            return response()->json([
                'success' => false,
                'message' => $isEn
                    ? 'Please upload a PDF/video file or enter a learning video link.'
                    : 'Silakan unggah berkas PDF/video atau masukkan tautan video pembelajaran.',
            ], 422);
        }

        // Cegah duplikasi materi dengan judul & minggu yang sama persis pada kelas/mapel yang sama (TC-M4-03)
        $csId = $request->filled('classroom_subject_id') ? (int) $request->classroom_subject_id : null;
        $weekNum = $request->filled('week_number') ? (int) $request->week_number : null;
        $dupQuery = Material::where('classroom_id', $classroom->id)
            ->whereRaw('LOWER(title) = ?', [strtolower(trim($request->title))]);
        if ($csId !== null) {
            $dupQuery->where('classroom_subject_id', $csId);
        } else {
            $dupQuery->whereNull('classroom_subject_id');
        }
        if ($weekNum !== null) {
            $dupQuery->where('week_number', $weekNum);
        } else {
            $dupQuery->whereNull('week_number');
        }
        if ($dupQuery->exists()) {
            return response()->json([
                'success' => false,
                'message' => $isEn
                    ? 'A material with the same title and week already exists in this class.'
                    : 'Materi dengan judul dan minggu yang sama sudah ada di kelas ini (duplikat).',
            ], 422);
        }

        $user = auth()->user();
        $filePath = null;
        $fileSizeKb = null;
        $type = 'video';

        if ($request->filled('file_url')) {
            $filePath = $request->file_url;
            $fileSizeKb = $request->filled('file_size_kb') ? (int) $request->file_size_kb : null;
            $type = $request->input('file_type') ?: (preg_match('/\.(mp4|webm|mov|avi|mkv)(\?|$)/i', $filePath) ? 'video' : 'pdf');
        } elseif ($request->hasFile('file')) {
            $file = $request->file('file');
            $fileSizeKb = (int) round($file->getSize() / 1024);
            $ext = strtolower($file->getClientOriginalExtension() ?: 'pdf');
            $mimeType = $file->getMimeType() ?: 'application/octet-stream';
            $isVideoFile = in_array($ext, ['mp4', 'webm', 'mov', 'avi', 'mkv']) || str_starts_with($mimeType, 'video/');
            $type = $isVideoFile ? 'video' : 'pdf';

            // 1. Upload langsung ke Supabase Storage via REST API (bucket 'materials') jika bukan di environment testing
            $supabaseUrl = env('SUPABASE_URL', 'https://isxkzbrswxqdlswmupzt.supabase.co');
            $supabaseKey = env('SUPABASE_ANON_KEY', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlzeGt6YnJzd3hxZGxzd211cHp0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI4OTA2MzUsImV4cCI6MjEwODQ2NjYzNX0.QezwvGIg3iqhJzwAmz_0PceU2nKYibuUflN_bE1vDOM');
            $bucket = env('AWS_BUCKET', 'materials');

            if (!app()->environment('testing') && !empty($supabaseUrl) && !empty($supabaseKey)) {
                try {
                    $filename = 'materials/' . Str::uuid() . '.' . $ext;
                    $endpoint = rtrim($supabaseUrl, '/') . "/storage/v1/object/{$bucket}/{$filename}";

                    $response = Http::withHeaders([
                        'apikey'        => $supabaseKey,
                        'Authorization' => 'Bearer ' . $supabaseKey,
                        'Content-Type'  => $mimeType,
                    ])->withBody(file_get_contents($file->getRealPath()), $mimeType)
                      ->post($endpoint);

                    if ($response->successful()) {
                        $filePath = rtrim($supabaseUrl, '/') . "/storage/v1/object/public/{$bucket}/{$filename}";
                    } else {
                        Log::warning('Supabase Storage Material upload gagal: ' . $response->body());
                    }
                } catch (\Throwable $e) {
                    Log::warning('Supabase Storage Material upload exception: ' . $e->getMessage());
                }
            }

            // 2. Fallback ke disk S3 atau local public disk
            if (!$filePath) {
                $disk = config('filesystems.default') === 's3' && !empty(config('filesystems.disks.s3.key')) ? 's3' : 'public';
                $filePath = $file->store('materials', $disk);
            }
        }

        $material = Material::create([
            'tenant_id'            => $classroom->tenant_id,
            'classroom_id'         => $classroom->id,
            'classroom_subject_id' => $request->filled('classroom_subject_id') ? (int) $request->classroom_subject_id : null,
            'tutor_id'             => $user->id,
            'title'        => $request->title,
            'week_number'  => $request->filled('week_number') ? (int) $request->week_number : null,
            'type'         => $type,
            'file_path'    => $filePath,
            'video_url'    => $request->video_url,
            'file_size_kb' => $fileSizeKb,
        ]);

        // Catat Audit Trail (MR-7)
        ActivityLog::record('UPLOAD_MATERIAL', [
            'material_id'  => $material->id,
            'classroom_id' => $classroom->id,
            'title'        => $material->title,
            'type'         => $material->type,
        ], $user);

        return response()->json([
            'success' => true,
            'message' => 'Materi pembelajaran berhasil diterbitkan.',
            'data'    => $material->load('tutor:id,name'),
        ], 201);
    }

    /**
     * Update metadata materi (judul / minggu ke- / mata pelajaran).
     * PUT /api/tutor/materials/{materialId}
     */
    public function updateMaterial(Request $request, $materialId)
    {
        $material = Material::find($materialId);
        if (!$material) {
            return response()->json([
                'success' => false,
                'message' => 'Materi tidak ditemukan.',
            ], 404);
        }

        $request->validate([
            'title'                => 'sometimes|required|string|max:200',
            'week_number'          => 'nullable|integer|min:1|max:52',
            'classroom_subject_id' => 'nullable|exists:classroom_subjects,id',
        ]);

        $material->update([
            'title'                => $request->input('title', $material->title),
            'week_number'          => $request->exists('week_number') ? ($request->filled('week_number') ? (int) $request->week_number : null) : $material->week_number,
            'classroom_subject_id' => $request->exists('classroom_subject_id') ? ($request->filled('classroom_subject_id') ? (int) $request->classroom_subject_id : null) : $material->classroom_subject_id,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Materi berhasil diperbarui.',
            'data'    => $material->fresh(),
        ], 200);
    }

    /**
     * Hapus materi belajar.
     * Sesuai format tutorService.js -> deleteMaterial(materialId)
     */
    public function deleteMaterial($materialId)
    {
        $material = Material::find($materialId);

        if (!$material) {
            return response()->json([
                'success' => false,
                'message' => 'Materi tidak ditemukan.',
            ], 404);
        }

        // Hapus file fisik (Supabase Storage URL atau disk lokal/S3)
        if ($material->file_path) {
            if (str_starts_with($material->file_path, 'http://') || str_starts_with($material->file_path, 'https://')) {
                $supabaseUrl = env('SUPABASE_URL', 'https://isxkzbrswxqdlswmupzt.supabase.co');
                $supabaseKey = env('SUPABASE_ANON_KEY', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlzeGt6YnJzd3hxZGxzd211cHp0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI4OTA2MzUsImV4cCI6MjEwODQ2NjYzNX0.QezwvGIg3iqhJzwAmz_0PceU2nKYibuUflN_bE1vDOM');
                $bucket = env('AWS_BUCKET', 'materials');
                $publicPrefix = rtrim($supabaseUrl, '/') . "/storage/v1/object/public/{$bucket}/";
                if (str_starts_with($material->file_path, $publicPrefix)) {
                    $objectPath = substr($material->file_path, strlen($publicPrefix));
                    try {
                        Http::withHeaders([
                            'apikey'        => $supabaseKey,
                            'Authorization' => 'Bearer ' . $supabaseKey,
                        ])->delete(rtrim($supabaseUrl, '/') . "/storage/v1/object/{$bucket}/{$objectPath}");
                    } catch (\Throwable $e) {
                        Log::warning('Supabase Storage Material delete exception: ' . $e->getMessage());
                    }
                }
            } else {
                $disk = config('filesystems.default') === 's3' || env('FILESYSTEM_DISK') === 's3' ? 's3' : 'public';
                try {
                    if (Storage::disk($disk)->exists($material->file_path)) {
                        Storage::disk($disk)->delete($material->file_path);
                    }
                } catch (\Throwable $e) {
                    Log::warning('Local/S3 Material delete exception: ' . $e->getMessage());
                }
            }
        }

        $materialIdSaved = $material->id;
        $titleSaved = $material->title;
        $material->delete();

        // Catat Audit Trail (MR-7)
        ActivityLog::record('DELETE_MATERIAL', [
            'material_id' => $materialIdSaved,
            'title'       => $titleSaved,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Materi berhasil dihapus.',
        ], 200);
    }

    /**
     * Daftar materi terbaru untuk siswa di seluruh kelas yang diikutinya.
     * Sesuai format studentService.js -> getMyMaterials(limit)
     */
    public function getStudentMaterials(Request $request)
    {
        $user = auth()->user();
        $limit = (int) $request->query('limit', 10);

        // Ambil kelas yang diikuti oleh siswa (classroom_members maupun classroom_subject_students)
        $memberClassIds = $user->classrooms()
            ->wherePivot('role_in_class', 'siswa')
            ->pluck('classrooms.id');
        $subjectClassIds = \Illuminate\Support\Facades\DB::table('classroom_subject_students')
            ->join('classroom_subjects', 'classroom_subject_students.classroom_subject_id', '=', 'classroom_subjects.id')
            ->where('classroom_subject_students.user_id', $user->id)
            ->pluck('classroom_subjects.classroom_id');
        $classroomIds = $memberClassIds->merge($subjectClassIds)->unique()->values();

        $materials = Material::with(['classroom:id,name', 'tutor:id,name', 'classroomSubject.subject:id,name'])
            ->whereIn('classroom_id', $classroomIds)
            ->orderBy('created_at', 'desc')
            ->take($limit)
            ->get();

        $materials->transform(function ($m) {
            $m->subject = $m->classroomSubject?->subject?->name ?? $m->classroom?->name;
            if (!empty($m->file_path)) {
                $protectedUrl = url("/api/materials/{$m->id}/file");
                $m->setAttribute('file_url', $protectedUrl);
                if ($m->type !== 'video' || empty($m->video_url)) {
                    $m->setAttribute('url', $protectedUrl);
                }
            }
            $m->makeHidden('file_path');
            return $m;
        });

        return response()->json([
            'success' => true,
            'data'    => $materials,
        ], 200);
    }

    /**
     * Unduh / tampilkan file materi secara terproteksi (hanya anggota kelas/tenant yang berhak).
     * GET /api/materials/{materialId}/file
     */
    public function streamFile(Request $request, $materialId)
    {
        $user = $request->user();
        $material = Material::find($materialId);

        if (!$material) {
            return response()->json([
                'success' => false,
                'message' => 'Materi tidak ditemukan.',
            ], 404);
        }

        if ($user->role !== 'super_admin' && (int) $material->tenant_id !== (int) $user->tenant_id) {
            return response()->json([
                'success' => false,
                'message' => 'Akses ditolak. Materi ini bukan milik bimbel Anda.',
            ], 403);
        }

        if ($user->role === 'siswa') {
            $inClass = $user->classrooms()
                ->where('classrooms.id', $material->classroom_id)
                ->wherePivot('role_in_class', 'siswa')
                ->exists();

            $inSubject = false;
            if ($material->classroom_subject_id) {
                $inSubject = \Illuminate\Support\Facades\DB::table('classroom_subject_students')
                    ->where('classroom_subject_id', $material->classroom_subject_id)
                    ->where('user_id', $user->id)
                    ->exists();
            } else {
                $inSubject = \Illuminate\Support\Facades\DB::table('classroom_subject_students')
                    ->join('classroom_subjects', 'classroom_subject_students.classroom_subject_id', '=', 'classroom_subjects.id')
                    ->where('classroom_subjects.classroom_id', $material->classroom_id)
                    ->where('classroom_subject_students.user_id', $user->id)
                    ->exists();
            }

            if (!$inClass && !$inSubject) {
                return response()->json([
                    'success' => false,
                    'message' => 'Akses ditolak. Anda tidak terdaftar pada kelas atau mata pelajaran ini.',
                ], 403);
            }
        }

        if (empty($material->file_path)) {
            return response()->json([
                'success' => false,
                'message' => 'Berkas materi tidak tersedia.',
            ], 404);
        }

        $safeTitle = Str::slug($material->title ?: 'materi') ?: 'materi';

        if (str_starts_with($material->file_path, 'http://') || str_starts_with($material->file_path, 'https://')) {
            try {
                $resp = Http::timeout(25)->get($material->file_path);
                if (!$resp->successful()) {
                    return response()->json([
                        'success' => false,
                        'message' => 'Gagal mengambil berkas materi dari penyimpanan.',
                    ], 502);
                }
                $contentType = $resp->header('Content-Type') ?: ($material->type === 'video' ? 'video/mp4' : 'application/pdf');
                $ext = $material->type === 'video' ? 'mp4' : 'pdf';
                return response($resp->body(), 200)
                    ->header('Content-Type', $contentType)
                    ->header('Content-Disposition', "inline; filename=\"{$safeTitle}.{$ext}\"")
                    ->header('Cache-Control', 'private, no-store, max-age=0');
            } catch (\Throwable $e) {
                Log::warning('Protected material stream error: ' . $e->getMessage());
                return response()->json([
                    'success' => false,
                    'message' => 'Gagal membuka berkas materi.',
                ], 500);
            }
        }

        $disk = config('filesystems.default') === 's3' || env('FILESYSTEM_DISK') === 's3' ? 's3' : 'public';
        if (!Storage::disk($disk)->exists($material->file_path)) {
            return response()->json([
                'success' => false,
                'message' => 'Berkas materi tidak ditemukan di penyimpanan.',
            ], 404);
        }

        $bytes = Storage::disk($disk)->get($material->file_path);
        $ext = pathinfo($material->file_path, PATHINFO_EXTENSION) ?: ($material->type === 'video' ? 'mp4' : 'pdf');
        $contentType = $material->type === 'video' ? 'video/mp4' : 'application/pdf';

        return response($bytes, 200)
            ->header('Content-Type', $contentType)
            ->header('Content-Disposition', "inline; filename=\"{$safeTitle}.{$ext}\"")
            ->header('Cache-Control', 'private, no-store, max-age=0');
    }
}
