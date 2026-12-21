<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Material;
use App\Models\Tenant;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class LiveClassController extends Controller
{
    private function extractZoomMeetingId(?string $url): ?string
    {
        if (!$url) {
            return null;
        }
        if (preg_match('/\/(?:j|wc\/join|w)\/(\d{6,15})/i', $url, $m)) {
            return $m[1];
        }
        return null;
    }

    private function normalizeZoomUrl(?string $raw): ?string
    {
        if (!$raw) {
            return null;
        }
        $trimmed = trim($raw);
        if ($trimmed !== '' && !preg_match('#^https?://#i', $trimmed)) {
            $trimmed = 'https://' . $trimmed;
        }
        return $trimmed;
    }

    private function isValidZoomUrl(?string $url): bool
    {
        if (!$url || !filter_var($url, FILTER_VALIDATE_URL)) {
            return false;
        }
        $parts = parse_url($url);
        $scheme = strtolower($parts['scheme'] ?? '');
        $host = strtolower($parts['host'] ?? '');
        if (!in_array($scheme, ['http', 'https'], true) || $host === '') {
            return false;
        }
        return (bool) preg_match('/(^|\.)zoom\.(us|com)$/i', $host);
    }

    private function parseScheduledAt(?string $raw): ?Carbon
    {
        if (!$raw || trim($raw) === '') {
            return null;
        }
        $tz = config('app.timezone', 'Asia/Jakarta');
        $hasOffset = (bool) preg_match('/(Z|[+-]\d{2}:?\d{2})$/i', trim($raw));
        $dt = $hasOffset ? Carbon::parse($raw) : Carbon::parse($raw, $tz);
        return $dt->setTimezone($tz);
    }

    private function computePhase($row): string
    {
        if (($row->status ?? '') === 'ended') {
            return 'ended';
        }
        if (!empty($row->scheduled_at)) {
            $tz = config('app.timezone', 'Asia/Jakarta');
            if (Carbon::parse($row->scheduled_at, $tz)->isFuture()) {
                return 'scheduled';
            }
        }
        return 'live';
    }

    private function formatSession($row, bool $hideFutureZoom = false)
    {
        if (!$row) {
            return null;
        }
        $tz = config('app.timezone', 'Asia/Jakarta');
        $phase = $this->computePhase($row);
        $shouldHide = $hideFutureZoom && $phase === 'scheduled';

        $joinClicks = DB::table('live_session_participants')
            ->where('live_session_id', $row->id)
            ->count();

        $iso = fn ($val) => $val ? Carbon::parse($val, $tz)->toIso8601String() : null;

        return [
            'id'                   => (int) $row->id,
            'tenant_id'            => (int) $row->tenant_id,
            'classroom_id'         => $row->classroom_id ? (int) $row->classroom_id : null,
            'classroom_subject_id' => $row->classroom_subject_id ? (int) $row->classroom_subject_id : null,
            'week_number'          => $row->week_number ? (int) $row->week_number : null,
            'classroom_name'       => $row->classroom_name ?? null,
            'subject_name'         => $row->subject_name ?? null,
            'tutor_id'             => (int) $row->tutor_id,
            'tutor_name'           => $row->tutor_name ?? 'Tutor',
            'title'                => $row->title,
            'room_code'            => $row->room_code,
            'zoom_link'            => $shouldHide ? null : ($row->zoom_link ?? null),
            'zoom_meeting_id'      => $shouldHide ? null : ($row->zoom_meeting_id ?? null),
            'zoom_passcode'        => $shouldHide ? null : ($row->zoom_passcode ?? null),
            'scheduled_at'         => $iso($row->scheduled_at ?? null),
            'description'          => $row->description ?? null,
            'recording_path'       => $row->recording_path ?? null,
            'material_id'          => $row->material_id ? (int) $row->material_id : null,
            'status'               => $row->status,
            'phase'                => $phase,
            'started_at'           => $iso($row->started_at ?? null),
            'ended_at'             => $iso($row->ended_at ?? null),
            'participant_count'    => $joinClicks,
        ];
    }

    private function fetchSessionRow(int $id, int $tenantId)
    {
        return DB::table('live_sessions as ls')
            ->leftJoin('classrooms as c', 'ls.classroom_id', '=', 'c.id')
            ->leftJoin('classroom_subjects as cs', 'ls.classroom_subject_id', '=', 'cs.id')
            ->leftJoin('subjects as s', 'cs.subject_id', '=', 's.id')
            ->leftJoin('users as u', 'ls.tutor_id', '=', 'u.id')
            ->where('ls.id', $id)
            ->where('ls.tenant_id', $tenantId)
            ->select([
                'ls.*',
                'c.name as classroom_name',
                's.name as subject_name',
                'u.name as tutor_name',
            ])
            ->first();
    }

    private function applyStudentEnrollmentFilter($query, $user): void
    {
        if ($user->role !== 'siswa') {
            return;
        }

        $enrolledSubjectIds = DB::table('classroom_subject_students')
            ->where('user_id', $user->id)
            ->pluck('classroom_subject_id')
            ->toArray();

        $enrolledClassIds = DB::table('classroom_members')
            ->where('user_id', $user->id)
            ->pluck('classroom_id')
            ->merge(
                DB::table('classroom_subject_students as css')
                    ->join('classroom_subjects as cs2', 'css.classroom_subject_id', '=', 'cs2.id')
                    ->where('css.user_id', $user->id)
                    ->pluck('cs2.classroom_id')
            )
            ->unique()
            ->values()
            ->toArray();

        $query->where(function ($q) use ($enrolledSubjectIds, $enrolledClassIds) {
            if (!empty($enrolledSubjectIds)) {
                $q->orWhereIn('ls.classroom_subject_id', $enrolledSubjectIds);
            }
            if (!empty($enrolledClassIds)) {
                $q->orWhere(function ($q2) use ($enrolledClassIds) {
                    $q2->whereNull('ls.classroom_subject_id')
                        ->whereIn('ls.classroom_id', $enrolledClassIds);
                });
            }
            if (empty($enrolledSubjectIds) && empty($enrolledClassIds)) {
                $q->whereRaw('1 = 0');
            }
        });
    }

    public function index(Request $request)
    {
        $user = $request->user();

        $baseSelect = [
            'ls.*',
            'c.name as classroom_name',
            's.name as subject_name',
            'u.name as tutor_name',
        ];

        $activeQuery = DB::table('live_sessions as ls')
            ->leftJoin('classrooms as c', 'ls.classroom_id', '=', 'c.id')
            ->leftJoin('classroom_subjects as cs', 'ls.classroom_subject_id', '=', 'cs.id')
            ->leftJoin('subjects as s', 'cs.subject_id', '=', 's.id')
            ->leftJoin('users as u', 'ls.tutor_id', '=', 'u.id')
            ->where('ls.tenant_id', $user->tenant_id)
            ->where('ls.status', 'active')
            ->whereNotNull('ls.zoom_link')
            ->select($baseSelect)
            ->orderByRaw('CASE WHEN ls.scheduled_at IS NULL THEN 1 ELSE 0 END ASC')
            ->orderBy('ls.scheduled_at')
            ->orderBy('ls.started_at');
        $this->applyStudentEnrollmentFilter($activeQuery, $user);

        $endedQuery = DB::table('live_sessions as ls')
            ->leftJoin('classrooms as c', 'ls.classroom_id', '=', 'c.id')
            ->leftJoin('classroom_subjects as cs', 'ls.classroom_subject_id', '=', 'cs.id')
            ->leftJoin('subjects as s', 'cs.subject_id', '=', 's.id')
            ->leftJoin('users as u', 'ls.tutor_id', '=', 'u.id')
            ->where('ls.tenant_id', $user->tenant_id)
            ->where('ls.status', 'ended')
            ->whereNotNull('ls.zoom_link')
            ->select($baseSelect)
            ->orderByDesc('ls.ended_at')
            ->limit(15);
        $this->applyStudentEnrollmentFilter($endedQuery, $user);

        $hideFutureZoom = $user->role === 'siswa';
        $sessions = $activeQuery->get()->map(fn ($row) => $this->formatSession($row, $hideFutureZoom))->values();
        $endedSessions = $endedQuery->get()->map(fn ($row) => $this->formatSession($row, $hideFutureZoom))->values();

        // Daftar kelas/mapel untuk tutor/admin membuat sesi Zoom
        $classes = collect();
        if (in_array($user->role, ['tutor', 'admin_bimbel', 'super_admin'])) {
            $memberClassIds = $user->role === 'tutor'
                ? DB::table('classroom_members')
                    ->where('user_id', $user->id)
                    ->where('role_in_class', 'tutor')
                    ->pluck('classroom_id')
                    ->toArray()
                : [];

            $csQuery = DB::table('classroom_subjects as cs')
                ->join('classrooms as c', 'cs.classroom_id', '=', 'c.id')
                ->join('subjects as s', 'cs.subject_id', '=', 's.id')
                ->where('c.tenant_id', $user->tenant_id)
                ->select([
                    'cs.id as classroom_subject_id',
                    'cs.classroom_id',
                    'c.name as classroom_name',
                    's.name as subject_name',
                ])
                ->orderBy('c.name')
                ->orderBy('s.name');

            if ($user->role === 'tutor') {
                $csQuery->where(function ($q) use ($user, $memberClassIds) {
                    $q->where('cs.tutor_id', $user->id);
                    if (!empty($memberClassIds)) {
                        $q->orWhereIn('cs.classroom_id', $memberClassIds);
                    }
                });
            }

            $classes = $csQuery->get();

            if ($user->role === 'tutor' && !empty($memberClassIds)) {
                $coveredClassIds = $classes->pluck('classroom_id')->unique()->toArray();
                $uncoveredIds = array_diff($memberClassIds, $coveredClassIds);
                if (!empty($uncoveredIds)) {
                    $extra = DB::table('classrooms as c')
                        ->leftJoin('subjects as s', 'c.subject_id', '=', 's.id')
                        ->where('c.tenant_id', $user->tenant_id)
                        ->whereIn('c.id', $uncoveredIds)
                        ->select([
                            DB::raw('NULL as classroom_subject_id'),
                            'c.id as classroom_id',
                            'c.name as classroom_name',
                            DB::raw('COALESCE(s.name, c.name) as subject_name'),
                        ])
                        ->get();
                    $classes = $classes->merge($extra);
                }
            }
        }

        $usedWeeks = [];
        if (in_array($user->role, ['tutor', 'admin_bimbel', 'super_admin'])) {
            $usedRows = DB::table('live_sessions')
                ->where('tenant_id', $user->tenant_id)
                ->whereNotNull('zoom_link')
                ->whereNotNull('week_number')
                ->select(['classroom_id', 'classroom_subject_id', 'week_number'])
                ->get();

            foreach ($usedRows as $ur) {
                $key = $ur->classroom_subject_id
                    ? "cs:{$ur->classroom_subject_id}"
                    : ($ur->classroom_id ? "c:{$ur->classroom_id}" : null);
                if ($key) {
                    $usedWeeks[$key] ??= [];
                    $wk = (int) $ur->week_number;
                    if (!in_array($wk, $usedWeeks[$key], true)) {
                        $usedWeeks[$key][] = $wk;
                    }
                }
            }
            foreach ($usedWeeks as $k => $list) {
                sort($list);
                $usedWeeks[$k] = $list;
            }
        }

        return response()->json([
            'sessions'       => $sessions,
            'ended_sessions' => $endedSessions,
            'classes'        => $classes,
            'used_weeks'     => $usedWeeks,
        ]);
    }

    private function findConflictingWeekSession(
        int $tenantId,
        ?int $classroomId,
        ?int $csId,
        ?int $weekNumber,
        ?int $excludeId = null
    ) {
        if (!$weekNumber) {
            return null;
        }
        $q = DB::table('live_sessions')
            ->where('tenant_id', $tenantId)
            ->whereNotNull('zoom_link')
            ->where('week_number', $weekNumber);

        if ($csId) {
            $q->where('classroom_subject_id', $csId);
        } elseif ($classroomId) {
            $q->whereNull('classroom_subject_id')->where('classroom_id', $classroomId);
        }

        if ($excludeId) {
            $q->where('id', '!=', $excludeId);
        }

        return $q->first();
    }

    public function store(Request $request)
    {
        $user = $request->user();
        $normalizedUrl = $this->normalizeZoomUrl($request->input('zoom_link'));
        $request->merge(['zoom_link' => $normalizedUrl]);

        $data = $request->validate([
            'title'                => 'required|string|max:160',
            'zoom_link'            => 'required|url|max:1000',
            'zoom_meeting_id'      => 'nullable|string|max:64',
            'zoom_passcode'        => 'nullable|string|max:64',
            'scheduled_at'         => 'nullable|date',
            'description'          => 'nullable|string|max:1000',
            'classroom_id'         => 'required_without:classroom_subject_id|nullable|integer',
            'classroom_subject_id' => 'required_without:classroom_id|nullable|integer',
            'week_number'          => 'nullable|integer|min:1|max:52',
        ], [
            'title.required'                        => 'Judul pertemuan wajib diisi.',
            'zoom_link.required'                    => 'Link meeting Zoom wajib diisi.',
            'zoom_link.url'                         => 'Format link Zoom tidak valid.',
            'classroom_id.required_without'         => 'Pilih mata pelajaran / kelas terlebih dahulu.',
            'classroom_subject_id.required_without' => 'Pilih mata pelajaran / kelas terlebih dahulu.',
        ]);

        if (!$this->isValidZoomUrl($data['zoom_link'])) {
            return response()->json([
                'message' => 'Gunakan tautan meeting Zoom yang valid (misalnya https://us05web.zoom.us/j/...).',
                'errors'  => ['zoom_link' => ['Tautan harus menggunakan domain zoom.us atau zoom.com.']],
            ], 422);
        }

        $classroomId = $data['classroom_id'] ?? null;
        $csId = $data['classroom_subject_id'] ?? null;

        if ($csId) {
            $cs = DB::table('classroom_subjects as cs')
                ->join('classrooms as c', 'cs.classroom_id', '=', 'c.id')
                ->where('cs.id', $csId)
                ->where('c.tenant_id', $user->tenant_id)
                ->select('cs.id', 'cs.classroom_id')
                ->first();

            if (!$cs) {
                return response()->json(['message' => 'Mata pelajaran kelas tidak ditemukan.'], 404);
            }
            $classroomId = (int) $cs->classroom_id;
        } elseif ($classroomId) {
            $cls = DB::table('classrooms')
                ->where('id', $classroomId)
                ->where('tenant_id', $user->tenant_id)
                ->first();
            if (!$cls) {
                return response()->json(['message' => 'Kelas tidak ditemukan.'], 404);
            }
        }

        $weekNumber = isset($data['week_number']) ? (int) $data['week_number'] : null;
        if ($conflict = $this->findConflictingWeekSession($user->tenant_id, $classroomId ? (int) $classroomId : null, $csId ? (int) $csId : null, $weekNumber)) {
            return response()->json([
                'message' => "Minggu ke-{$weekNumber} untuk kelas/mata pelajaran ini sudah dipakai pada sesi \"{$conflict->title}\". Pilih minggu berikutnya.",
            ], 422);
        }

        $meetingId = trim((string) ($data['zoom_meeting_id'] ?? ''));
        if ($meetingId === '') {
            $meetingId = $this->extractZoomMeetingId($data['zoom_link']) ?? '';
        }

        $scheduledAt = $this->parseScheduledAt($data['scheduled_at'] ?? null);

        $sessionId = DB::table('live_sessions')->insertGetId([
            'tenant_id'            => $user->tenant_id,
            'classroom_id'         => $classroomId,
            'classroom_subject_id' => $csId,
            'week_number'          => $data['week_number'] ?? null,
            'tutor_id'             => $user->id,
            'title'                => trim($data['title']),
            'room_code'            => strtoupper(Str::random(8)),
            'zoom_link'            => $data['zoom_link'],
            'zoom_meeting_id'      => $meetingId !== '' ? $meetingId : null,
            'zoom_passcode'        => !empty($data['zoom_passcode']) ? trim($data['zoom_passcode']) : null,
            'scheduled_at'         => $scheduledAt,
            'description'          => !empty($data['description']) ? trim($data['description']) : null,
            'status'               => 'active',
            'started_at'           => now(),
            'created_at'           => now(),
            'updated_at'           => now(),
        ]);

        $row = $this->fetchSessionRow($sessionId, $user->tenant_id);
        $phase = $this->computePhase($row);

        return response()->json([
            'data'    => $this->formatSession($row),
            'message' => $phase === 'scheduled'
                ? 'Kelas Zoom berhasil dijadwalkan untuk siswa.'
                : 'Kelas Zoom berhasil dibagikan ke siswa.',
        ], 201);
    }

    public function update(Request $request, int $id)
    {
        $user = $request->user();
        $row = DB::table('live_sessions')
            ->where('id', $id)
            ->where('tenant_id', $user->tenant_id)
            ->first();

        if (!$row) {
            return response()->json(['message' => 'Sesi Zoom tidak ditemukan.'], 404);
        }
        if ((int) $row->tutor_id !== (int) $user->id && !in_array($user->role, ['admin_bimbel', 'super_admin'])) {
            return response()->json(['message' => 'Tidak memiliki izin mengubah sesi ini.'], 403);
        }

        if ($request->has('zoom_link')) {
            $request->merge(['zoom_link' => $this->normalizeZoomUrl($request->input('zoom_link'))]);
        }

        $data = $request->validate([
            'title'           => 'sometimes|required|string|max:160',
            'zoom_link'       => 'sometimes|required|url|max:1000',
            'zoom_meeting_id' => 'nullable|string|max:64',
            'zoom_passcode'   => 'nullable|string|max:64',
            'scheduled_at'    => 'nullable|date',
            'description'     => 'nullable|string|max:1000',
            'week_number'     => 'nullable|integer|min:1|max:52',
        ]);

        if (isset($data['zoom_link']) && !$this->isValidZoomUrl($data['zoom_link'])) {
            return response()->json([
                'message' => 'Gunakan tautan meeting Zoom yang valid (zoom.us atau zoom.com).',
            ], 422);
        }

        $updates = ['updated_at' => now()];
        foreach (['title', 'zoom_link', 'zoom_meeting_id', 'zoom_passcode', 'description', 'week_number'] as $field) {
            if (array_key_exists($field, $data)) {
                $val = $data[$field];
                $updates[$field] = is_string($val) ? (trim($val) !== '' ? trim($val) : null) : $val;
            }
        }
        if (array_key_exists('scheduled_at', $data)) {
            $updates['scheduled_at'] = $this->parseScheduledAt($data['scheduled_at']);
        }
        if (isset($updates['zoom_link']) && empty($updates['zoom_meeting_id'])) {
            $updates['zoom_meeting_id'] = $this->extractZoomMeetingId($updates['zoom_link']);
        }

        if (array_key_exists('week_number', $updates) && $updates['week_number'] !== null) {
            if ($conflict = $this->findConflictingWeekSession(
                $user->tenant_id,
                $row->classroom_id ? (int) $row->classroom_id : null,
                $row->classroom_subject_id ? (int) $row->classroom_subject_id : null,
                (int) $updates['week_number'],
                $id
            )) {
                return response()->json([
                    'message' => "Minggu ke-{$updates['week_number']} untuk kelas/mata pelajaran ini sudah dipakai pada sesi \"{$conflict->title}\".",
                ], 422);
            }
        }

        DB::table('live_sessions')->where('id', $id)->update($updates);
        $updated = $this->fetchSessionRow($id, $user->tenant_id);

        return response()->json([
            'data'    => $this->formatSession($updated),
            'message' => 'Sesi Zoom berhasil diperbarui.',
        ]);
    }

    public function show(Request $request, int $id)
    {
        $user = $request->user();
        $row = $this->fetchSessionRow($id, $user->tenant_id);
        if (!$row) {
            return response()->json(['message' => 'Sesi kelas online tidak ditemukan.'], 404);
        }

        return response()->json([
            'session' => $this->formatSession($row, $user->role === 'siswa'),
        ]);
    }

    public function join(Request $request, int $id)
    {
        $user = $request->user();
        $row = $this->fetchSessionRow($id, $user->tenant_id);
        if (!$row) {
            return response()->json(['message' => 'Sesi kelas online tidak ditemukan.'], 404);
        }
        if ($row->status !== 'active') {
            return response()->json(['message' => 'Sesi kelas online ini sudah berakhir.'], 410);
        }
        if ($user->role === 'siswa' && $this->computePhase($row) === 'scheduled') {
            $tz = config('app.timezone', 'Asia/Jakarta');
            $formatted = Carbon::parse($row->scheduled_at, $tz)->translatedFormat('d M Y, H:i');
            return response()->json([
                'message' => "Kelas Zoom belum dimulai. Jadwal masuk tersedia pada {$formatted} WIB.",
            ], 403);
        }

        DB::table('live_session_participants')->updateOrInsert(
            ['live_session_id' => $id, 'user_id' => $user->id],
            [
                'role'           => $user->role,
                'is_mic_on'      => true,
                'is_cam_on'      => true,
                'is_sharing'     => false,
                'is_hand_raised' => false,
                'last_seen_at'   => now(),
                'created_at'     => now(),
                'updated_at'     => now(),
            ]
        );

        return response()->json([
            'session' => $this->formatSession($this->fetchSessionRow($id, $user->tenant_id)),
        ]);
    }

    public function heartbeat(Request $request, int $id)
    {
        return response()->json(['signals' => [], 'messages' => [], 'status' => 'active']);
    }

    public function signal(Request $request, int $id)
    {
        return response()->json(['ok' => true]);
    }

    public function chat(Request $request, int $id)
    {
        return response()->json(['message' => 'Chat kelas kini berlangsung langsung di Zoom.'], 410);
    }

    public function leave(Request $request, int $id)
    {
        return response()->json(['message' => 'Berhasil keluar ruangan.']);
    }

    public function end(Request $request, int $id)
    {
        $user = $request->user();
        $row = DB::table('live_sessions')
            ->where('id', $id)
            ->where('tenant_id', $user->tenant_id)
            ->first();

        if (!$row) {
            return response()->json(['message' => 'Sesi Zoom tidak ditemukan.'], 404);
        }

        if ((int) $row->tutor_id !== (int) $user->id && !in_array($user->role, ['admin_bimbel', 'super_admin'])) {
            return response()->json(['message' => 'Tidak memiliki izin mengakhiri kelas ini.'], 403);
        }

        DB::table('live_sessions')->where('id', $id)->update([
            'status'     => 'ended',
            'ended_at'   => now(),
            'updated_at' => now(),
        ]);

        return response()->json(['message' => 'Kelas online telah diakhiri.']);
    }

    public function destroy(Request $request, int $id)
    {
        $user = $request->user();
        $row = DB::table('live_sessions')
            ->where('id', $id)
            ->where('tenant_id', $user->tenant_id)
            ->first();

        if (!$row) {
            return response()->json(['message' => 'Sesi Zoom tidak ditemukan.'], 404);
        }

        if ((int) $row->tutor_id !== (int) $user->id && !in_array($user->role, ['admin_bimbel', 'super_admin'])) {
            return response()->json(['message' => 'Tidak memiliki izin menghapus sesi ini.'], 403);
        }

        DB::table('live_sessions')->where('id', $id)->delete();

        return response()->json(['message' => 'Sesi Zoom berhasil dihapus.']);
    }

    public function uploadRecording(Request $request, int $id)
    {
        $user = $request->user();
        $row = DB::table('live_sessions')
            ->where('id', $id)
            ->where('tenant_id', $user->tenant_id)
            ->first();

        if (!$row) {
            return response()->json(['message' => 'Sesi Zoom tidak ditemukan.'], 404);
        }

        if ((int) $row->tutor_id !== (int) $user->id && !in_array($user->role, ['admin_bimbel', 'super_admin'])) {
            return response()->json(['message' => 'Tidak memiliki izin menyimpan rekaman kelas ini.'], 403);
        }

        $request->validate([
            'video'         => 'nullable|required_without:recording_url|file|max:204800',
            'recording_url' => 'nullable|required_without:video|url|max:500',
        ], [
            'video.required_without'         => 'Pilih file video atau masukkan tautan rekaman Zoom.',
            'recording_url.required_without' => 'Pilih file video atau masukkan tautan rekaman Zoom.',
            'recording_url.url'              => 'Format tautan rekaman tidak valid.',
        ]);

        $storedPath = null;
        $videoUrl = null;
        $fileSizeKb = null;

        if ($request->hasFile('video')) {
            $file = $request->file('video');
            $fileSizeKb = (int) ceil(($file->getSize() ?: 0) / 1024);
            $ext = strtolower($file->getClientOriginalExtension() ?: 'mp4');
            $mimeType = $file->getMimeType() ?: 'video/mp4';

            $supabaseUrl = env('SUPABASE_URL', 'https://isxkzbrswxqdlswmupzt.supabase.co');
            $supabaseKey = env('SUPABASE_ANON_KEY', 'eyJhbGciOiJIUzI1NiIsInJlZiI6ImlzeGt6YnJzd3hxZGxzd211cHp0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI4OTA2MzUsImV4cCI6MjEwODQ2NjYzNX0.QezwvGIg3iqhJzwAmz_0PceU2nKYibuUflN_bE1vDOM');
            $bucket = env('AWS_BUCKET', 'materials');

            $folder = Tenant::uploadFolder($user->tenant_id, 'recordings');

            if (config('filesystems.default') === 's3' && !app()->environment('testing') && !empty($supabaseUrl) && !empty($supabaseKey)) {
                try {
                    $filename = "{$folder}/" . Str::uuid() . '.' . $ext;
                    $endpoint = rtrim($supabaseUrl, '/') . "/storage/v1/object/{$bucket}/{$filename}";

                    $response = Http::withHeaders([
                        'apikey'        => $supabaseKey,
                        'Authorization' => 'Bearer ' . $supabaseKey,
                        'Content-Type'  => $mimeType,
                    ])->withBody(file_get_contents($file->getRealPath()), $mimeType)
                      ->post($endpoint);

                    if ($response->successful()) {
                        $storedPath = rtrim($supabaseUrl, '/') . "/storage/v1/object/public/{$bucket}/{$filename}";
                    } else {
                        Log::warning('Supabase Storage Recording upload gagal: ' . $response->body());
                    }
                } catch (\Throwable $e) {
                    Log::warning('Supabase Storage Recording upload exception: ' . $e->getMessage());
                }
            }

            if (!$storedPath) {
                $storedPath = $file->store($folder, 'public');
            }
        } else {
            $videoUrl = trim((string) $request->input('recording_url'));
        }

        $materialId = null;
        if ($row->classroom_id) {
            $material = Material::create([
                'tenant_id'            => $user->tenant_id,
                'classroom_id'         => $row->classroom_id,
                'classroom_subject_id' => $row->classroom_subject_id,
                'tutor_id'             => $user->id,
                'title'                => 'Rekaman: ' . $row->title,
                'week_number'          => $row->week_number ?: 1,
                'type'                 => 'video',
                'file_path'            => $storedPath,
                'video_url'            => $videoUrl,
                'file_size_kb'         => $fileSizeKb,
            ]);
            $materialId = $material->id;
        }

        DB::table('live_sessions')->where('id', $id)->update([
            'recording_path' => $storedPath ?? $videoUrl,
            'material_id'    => $materialId,
            'updated_at'     => now(),
        ]);

        return response()->json([
            'message'     => $materialId
                ? 'Rekaman berhasil disimpan ke pertemuan mingguan kelas.'
                : 'Rekaman berhasil disimpan.',
            'material_id' => $materialId,
        ], 201);
    }
}
