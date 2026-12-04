<?php

namespace App\Http\Middleware;

use App\Models\Subscription;
use Carbon\Carbon;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Symfony\Component\HttpFoundation\Response;

class CheckTenantActive
{
    /**
     * Pastikan tenant/bimbel memiliki status aktif dan langganan belum kedaluwarsa.
     * Super Admin dilewatkan agar tetap dapat mengelola seluruh tenant.
     */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (!$user || $user->role === 'super_admin') {
            return $next($request);
        }

        $tenant = $user->tenant;
        if (!$tenant) {
            return response()->json([
                'success' => false,
                'status_code' => 'TENANT_RESTRICTED',
                'tenant_status' => 'nonaktif',
                'message' => 'Ruang kerja bimbel tidak ditemukan atau belum aktif.',
            ], 403);
        }

        $status = strtolower((string) $tenant->status);
        if ($status !== 'aktif' && $status !== 'active') {
            return response()->json([
                'success' => false,
                'status_code' => 'TENANT_RESTRICTED',
                'tenant_status' => $status ?: 'nonaktif',
                'message' => 'Akses dibatasi karena ruang kerja bimbel sedang terkunci atau langganan telah berakhir.',
            ], 403);
        }

        // Cache cek tanggal kedaluwarsa langganan selama 60 detik per tenant agar tidak query berulang ke DB
        $cacheKey = "tenant_active_sub_{$tenant->id}";
        $isSubExpired = Cache::remember($cacheKey, 60, function () use ($tenant) {
            $latestSub = Subscription::where('tenant_id', $tenant->id)
                ->whereIn('status', ['aktif', 'kedaluwarsa', 'nonaktif', 'expired'])
                ->latest('id')
                ->first();

            if ($latestSub && $latestSub->end_date && Carbon::parse($latestSub->end_date)->endOfDay()->isPast()) {
                if ($latestSub->status === 'aktif') {
                    $latestSub->update(['status' => 'kedaluwarsa']);
                }
                if ($tenant->status === 'aktif') {
                    $tenant->update(['status' => 'nonaktif']);
                }
                return true;
            }

            return false;
        });

        if ($isSubExpired) {
            return response()->json([
                'success' => false,
                'status_code' => 'TENANT_RESTRICTED',
                'tenant_status' => 'nonaktif',
                'message' => 'Akses dibatasi karena ruang kerja bimbel sedang terkunci atau langganan telah berakhir.',
            ], 403);
        }

        return $next($request);
    }
}
