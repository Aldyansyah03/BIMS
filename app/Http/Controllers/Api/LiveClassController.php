<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Material;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

class LiveClassController extends Controller
{
    private function activeWindowCutoff()
    {
        return now()->subSeconds(35);
    }

    private function configuredIceServers(): ?array
    {
        $jsonIce = env('TURN_ICE_SERVERS');
        if ($jsonIce) {
            $decoded = json_decode($jsonIce, true);
            if (is_array($decoded) && !empty($decoded)) {
                return $decoded;
            }
        }

        $meteredUrl = env('METERED_TURN_API_URL');
        if ($meteredUrl) {
            $cached = Cache::remember('bims_metered_ice_servers', 3600, function () use ($meteredUrl) {
                try {
                    $resp = Http::timeout(5)->get($meteredUrl);
                    if ($resp->successful() && is_array($resp->json())) {
                        return $resp->json();
                    }
                } catch (\Throwable $e) {
                    // Fallback ke STUN default jika API Metered sementara tidak terjangkau
                }
                return null;
            });
            if (is_array($cached) && !empty($cached)) {
                return $cached;
            }
        }

        $turnUrl = env('TURN_URL');
        if (!$turnUrl) {
            return null;
        }
        return [
            ['urls' => 'stun:stun.l.google.com:19302'],
            ['urls' => 'stun:stun.cloudflare.com:3478'],
            array_filter([
                'urls'       => $turnUrl,
                'username'   => env('TURN_USERNAME'),
                'credential' => env('TURN_CREDENTIAL'),
            ], fn ($v) => $v !== null && $v !== ''),
        ];
    }

    private function formatSession($row)
    {
        if (!$row) {
            return null;
        }
        $participantCount = DB::table('live_session_participants')
            ->where('live_session_id', $row->id)
            ->where('last_seen_at', '>=', $this->activeWindowCutoff())
            ->count();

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
            'status'               => $row->status,
            'started_at'           => $row->started_at,
            'ended_at'             => $row->ended_at,
            'participant_count'    => $participantCount,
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

    private function fetchParticipants(int $sessionId)
    {
        return DB::table('live_session_participants as p')
            ->join('users as u', 'p.user_id', '=', 'u.id')
            ->where('p.live_session_id', $sessionId)
            ->where('p.last_seen_at', '>=', $this->activeWindowCutoff())
            ->orderByRaw("CASE WHEN p.role = 'tutor' THEN 0 ELSE 1 END")
            ->orderBy('u.name')
            ->select([
                'p.user_id',
                'u.name',
                'p.role',
                'p.is_mic_on',
                'p.is_cam_on',
                'p.is_sharing',
                'p.is_hand_raised',
                'p.last_seen_at',
            ])
            ->get()
            ->map(fn ($p) => [
                'user_id'        => (int) $p->user_id,
                'name'           => $p->name,
                'role'           => $p->role,
                'is_mic_on'      => (bool) $p->is_mic_on,
                'is_cam_on'      => (bool) $p->is_cam_on,
                'is_sharing'     => (bool) ($p->is_sharing ?? false),
                'is_hand_raised' => (bool) $p->is_hand_raised,
            ])
            ->values();
    }

    private function fetchMessages(int $sessionId, int $afterId = 0)
    {
        return DB::table('live_session_messages as m')
            ->join('users as u', 'm.user_id', '=', 'u.id')
            ->where('m.live_session_id', $sessionId)
            ->where('m.id', '>', $afterId)
            ->orderBy('m.id')
            ->limit(100)
            ->select([
                'm.id',
                'm.user_id',
                'u.name as user_name',
                'u.role as user_role',
                'm.message',
                'm.created_at',
            ])
            ->get()
            ->map(fn ($m) => [
                'id'         => (int) $m->id,
                'user_id'    => (int) $m->user_id,
                'user_name'  => $m->user_name,
                'user_role'  => $m->user_role,
                'message'    => $m->message,
                'created_at' => $m->created_at,
            ])
            ->values();
    }

    public function index(Request $request)
    {
        $user = $request->user();
        $query = DB::table('live_sessions as ls')
            ->leftJoin('classrooms as c', 'ls.classroom_id', '=', 'c.id')
            ->leftJoin('classroom_subjects as cs', 'ls.classroom_subject_id', '=', 'cs.id')
            ->leftJoin('subjects as s', 'cs.subject_id', '=', 's.id')
            ->leftJoin('users as u', 'ls.tutor_id', '=', 'u.id')
            ->where('ls.tenant_id', $user->tenant_id)
            ->where('ls.status', 'active')
            ->select([
                'ls.*',
                'c.name as classroom_name',
                's.name as subject_name',
                'u.name as tutor_name',
            ])
            ->orderByDesc('ls.started_at');

        if ($user->role === 'siswa') {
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

        $sessions = $query->get()->map(fn ($row) => $this->formatSession($row))->values();

        // Daftar kelas/mapel untuk tutor/admin membuat room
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

            // Fallback jika kelas diampu via classroom_members tetapi belum punya baris classroom_subjects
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
                            DB::raw("COALESCE(s.name, c.name) as subject_name"),
                        ])
                        ->get();
                    $classes = $classes->merge($extra);
                }
            }
        }

        return response()->json([
            'sessions' => $sessions,
            'classes'  => $classes,
        ]);
    }

    public function store(Request $request)
    {
        $user = $request->user();
        $data = $request->validate([
            'title'                => 'required|string|max:160',
            'classroom_id'         => 'required_without:classroom_subject_id|nullable|integer',
            'classroom_subject_id' => 'required_without:classroom_id|nullable|integer',
            'week_number'          => 'nullable|integer|min:1|max:52',
        ], [
            'classroom_id.required_without'         => 'Pilih mata pelajaran / kelas terlebih dahulu.',
            'classroom_subject_id.required_without' => 'Pilih mata pelajaran / kelas terlebih dahulu.',
        ]);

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

        $sessionId = DB::table('live_sessions')->insertGetId([
            'tenant_id'            => $user->tenant_id,
            'classroom_id'         => $classroomId,
            'classroom_subject_id' => $csId,
            'week_number'          => $data['week_number'] ?? null,
            'tutor_id'             => $user->id,
            'title'                => trim($data['title']),
            'room_code'            => strtoupper(Str::random(8)),
            'status'               => 'active',
            'started_at'           => now(),
            'created_at'           => now(),
            'updated_at'           => now(),
        ]);

        DB::table('live_session_participants')->updateOrInsert(
            ['live_session_id' => $sessionId, 'user_id' => $user->id],
            [
                'role'           => $user->role,
                'is_mic_on'      => true,
                'is_cam_on'      => true,
                'is_hand_raised' => false,
                'last_seen_at'   => now(),
                'created_at'     => now(),
                'updated_at'     => now(),
            ]
        );

        $row = $this->fetchSessionRow($sessionId, $user->tenant_id);

        return response()->json([
            'data' => $this->formatSession($row),
        ], 201);
    }

    public function show(Request $request, int $id)
    {
        $user = $request->user();
        $row = $this->fetchSessionRow($id, $user->tenant_id);
        if (!$row) {
            return response()->json(['message' => 'Ruangan kelas online tidak ditemukan.'], 404);
        }

        return response()->json([
            'session'      => $this->formatSession($row),
            'participants' => $this->fetchParticipants($id),
            'messages'     => $this->fetchMessages($id, 0),
            'ice_servers'  => $this->configuredIceServers(),
        ]);
    }

    public function join(Request $request, int $id)
    {
        $user = $request->user();
        $row = $this->fetchSessionRow($id, $user->tenant_id);
        if (!$row) {
            return response()->json(['message' => 'Ruangan kelas online tidak ditemukan.'], 404);
        }
        if ($row->status !== 'active') {
            return response()->json(['message' => 'Sesi kelas online ini sudah berakhir.'], 410);
        }

        DB::table('live_session_participants')->updateOrInsert(
            ['live_session_id' => $id, 'user_id' => $user->id],
            [
                'role'           => $user->role,
                'is_mic_on'      => (bool) $request->input('is_mic_on', true),
                'is_cam_on'      => (bool) $request->input('is_cam_on', true),
                'is_sharing'     => false,
                'is_hand_raised' => false,
                'last_seen_at'   => now(),
                'created_at'     => now(),
                'updated_at'     => now(),
            ]
        );

        // Bersihkan sinyal usang milik user ini agar tidak memutar SDP lama saat refresh
        DB::table('live_session_signals')
            ->where('live_session_id', $id)
            ->where('to_user_id', $user->id)
            ->delete();

        // Beri tahu peserta aktif lain bahwa user ini (baru/ulang) masuk agar koneksi WebRTC di-reset bersih
        $otherActiveIds = DB::table('live_session_participants')
            ->where('live_session_id', $id)
            ->where('user_id', '!=', $user->id)
            ->where('last_seen_at', '>=', $this->activeWindowCutoff())
            ->pluck('user_id');

        foreach ($otherActiveIds as $otherId) {
            DB::table('live_session_signals')->insert([
                'live_session_id' => $id,
                'from_user_id'    => $user->id,
                'to_user_id'      => $otherId,
                'type'            => 'rejoin',
                'payload'         => '{}',
                'created_at'      => now(),
            ]);
        }

        return response()->json([
            'session'      => $this->formatSession($row),
            'participants' => $this->fetchParticipants($id),
            'messages'     => $this->fetchMessages($id, 0),
            'ice_servers'  => $this->configuredIceServers(),
        ]);
    }

    public function heartbeat(Request $request, int $id)
    {
        $user = $request->user();
        $row = $this->fetchSessionRow($id, $user->tenant_id);
        if (!$row) {
            return response()->json(['message' => 'Ruangan tidak ditemukan.'], 404);
        }

        if ($row->status === 'active') {
            DB::table('live_session_participants')->updateOrInsert(
                ['live_session_id' => $id, 'user_id' => $user->id],
                [
                    'role'           => $user->role,
                    'is_mic_on'      => (bool) $request->input('is_mic_on', true),
                    'is_cam_on'      => (bool) $request->input('is_cam_on', true),
                    'is_sharing'     => (bool) $request->input('is_sharing', false),
                    'is_hand_raised' => (bool) $request->input('is_hand_raised', false),
                    'last_seen_at'   => now(),
                    'updated_at'     => now(),
                ]
            );
        }

        $afterSignalId = (int) $request->input('after_signal_id', 0);
        $afterMessageId = (int) $request->input('after_message_id', 0);

        $signals = DB::table('live_session_signals')
            ->where('live_session_id', $id)
            ->where('to_user_id', $user->id)
            ->where('id', '>', $afterSignalId)
            ->orderBy('id')
            ->limit(100)
            ->get()
            ->map(fn ($s) => [
                'id'           => (int) $s->id,
                'from_user_id' => (int) $s->from_user_id,
                'type'         => $s->type,
                'payload'      => json_decode($s->payload, true),
            ])
            ->values();

        // Bersihkan sinyal lama (> 5 menit) agar tabel tetap ringan
        if (rand(1, 10) === 1) {
            DB::table('live_session_signals')
                ->where('live_session_id', $id)
                ->where('created_at', '<', now()->subMinutes(5))
                ->delete();
        }

        return response()->json([
            'status'       => $row->status,
            'participants' => $this->fetchParticipants($id),
            'signals'      => $signals,
            'messages'     => $this->fetchMessages($id, $afterMessageId),
        ]);
    }

    public function signal(Request $request, int $id)
    {
        $user = $request->user();
        $row = $this->fetchSessionRow($id, $user->tenant_id);
        if (!$row || $row->status !== 'active') {
            return response()->json(['message' => 'Sesi tidak aktif.'], 410);
        }

        $data = $request->validate([
            'to_user_id' => 'required|integer',
            'type'       => 'required|in:offer,answer,ice,ice_batch',
            'payload'    => 'required',
        ]);

        $rawPayload = $data['payload'];
        if (is_array($rawPayload) && isset($rawPayload['sdp']) && is_string($rawPayload['sdp'])) {
            // Pulihkan trailing CRLF (\r\n) yang terpotong oleh TrimStrings middleware Laravel
            $sdp = str_replace(["\r\n", "\r"], "\n", $rawPayload['sdp']);
            $rawPayload['sdp'] = rtrim(str_replace("\n", "\r\n", $sdp), "\r\n") . "\r\n";
        }

        $signalId = DB::table('live_session_signals')->insertGetId([
            'live_session_id' => $id,
            'from_user_id'    => $user->id,
            'to_user_id'      => (int) $data['to_user_id'],
            'type'            => $data['type'],
            'payload'         => is_string($rawPayload) ? $rawPayload : json_encode($rawPayload),
            'created_at'      => now(),
        ]);

        return response()->json(['id' => $signalId], 201);
    }

    public function chat(Request $request, int $id)
    {
        $user = $request->user();
        $row = $this->fetchSessionRow($id, $user->tenant_id);
        if (!$row || $row->status !== 'active') {
            return response()->json(['message' => 'Sesi tidak aktif.'], 410);
        }

        $data = $request->validate([
            'message' => 'required|string|max:1000',
        ]);

        $msgId = DB::table('live_session_messages')->insertGetId([
            'live_session_id' => $id,
            'user_id'         => $user->id,
            'message'         => trim($data['message']),
            'created_at'      => now(),
        ]);

        return response()->json([
            'data' => [
                'id'         => $msgId,
                'user_id'    => (int) $user->id,
                'user_name'  => $user->name,
                'user_role'  => $user->role,
                'message'    => trim($data['message']),
                'created_at' => now()->toIso8601String(),
            ],
        ], 201);
    }

    public function leave(Request $request, int $id)
    {
        $user = $request->user();
        DB::table('live_session_participants')
            ->where('live_session_id', $id)
            ->where('user_id', $user->id)
            ->update(['last_seen_at' => null, 'updated_at' => now()]);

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
            return response()->json(['message' => 'Ruangan tidak ditemukan.'], 404);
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

    public function uploadRecording(Request $request, int $id)
    {
        $user = $request->user();
        $row = DB::table('live_sessions')
            ->where('id', $id)
            ->where('tenant_id', $user->tenant_id)
            ->first();

        if (!$row) {
            return response()->json(['message' => 'Ruangan tidak ditemukan.'], 404);
        }

        if ((int) $row->tutor_id !== (int) $user->id && !in_array($user->role, ['admin_bimbel', 'super_admin'])) {
            return response()->json(['message' => 'Tidak memiliki izin mengunggah rekaman kelas ini.'], 403);
        }

        $request->validate([
            'video' => 'required|file|max:204800',
        ]);

        $file = $request->file('video');
        $storedPath = $file->store("recordings/{$user->tenant_id}", 'public');
        $fileSizeKb = (int) ceil(($file->getSize() ?: 0) / 1024);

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
                'file_size_kb'         => $fileSizeKb,
            ]);
            $materialId = $material->id;
        }

        DB::table('live_sessions')->where('id', $id)->update([
            'recording_path' => $storedPath,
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
