<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\SubscriptionPackage;
use Illuminate\Http\Request;

class PackageController extends Controller
{
    private function authorizeSuperAdmin(Request $request)
    {
        if ($request->user()?->role !== 'super_admin') {
            return response()->json([
                'success' => false,
                'message' => 'Hanya Super Admin yang berhak mengelola paket.',
            ], 403);
        }

        return null;
    }

    // Publik: Daftar paket aktif untuk FE
    public function index()
    {
        $packages = SubscriptionPackage::where('is_active', true)
            ->orderBy('id')
            ->get();

        return response()->json([
            'success' => true,
            'data'    => $packages,
        ]);
    }

    // Super Admin: Semua paket (aktif & nonaktif) beserta jumlah langganan terkait
    public function adminIndex(Request $request)
    {
        if ($resp = $this->authorizeSuperAdmin($request)) {
            return $resp;
        }

        $packages = SubscriptionPackage::withCount('subscriptions')
            ->orderBy('id')
            ->get();

        return response()->json([
            'success' => true,
            'data'    => $packages,
        ]);
    }

    // Super Admin: Menambah paket baru
    public function store(Request $request)
    {
        if ($resp = $this->authorizeSuperAdmin($request)) {
            return $resp;
        }

        $validated = $request->validate([
            'name'          => 'required|string|max:100',
            'price'         => 'required|numeric|min:0',
            'duration_days' => 'required|integer|min:1',
            'max_users'     => 'required|integer|min:1',
            'description'   => 'nullable|string',
            'is_active'     => 'nullable|boolean',
        ]);

        $package = SubscriptionPackage::create([
            'name'          => trim($validated['name']),
            'price'         => $validated['price'],
            'duration_days' => $validated['duration_days'],
            'max_users'     => $validated['max_users'],
            'description'   => $validated['description'] ?? null,
            'is_active'     => $request->has('is_active') ? (bool) $request->boolean('is_active') : true,
        ]);

        $package->loadCount('subscriptions');

        return response()->json([
            'success' => true,
            'message' => 'Paket langganan berhasil dibuat.',
            'data'    => $package,
        ], 201);
    }

    // Super Admin: Memperbarui detail paket
    public function update(Request $request, $id)
    {
        if ($resp = $this->authorizeSuperAdmin($request)) {
            return $resp;
        }

        $package = SubscriptionPackage::findOrFail($id);

        $validated = $request->validate([
            'name'          => 'required|string|max:100',
            'price'         => 'required|numeric|min:0',
            'duration_days' => 'required|integer|min:1',
            'max_users'     => 'required|integer|min:1',
            'description'   => 'nullable|string',
            'is_active'     => 'nullable|boolean',
        ]);

        $package->update([
            'name'          => trim($validated['name']),
            'price'         => $validated['price'],
            'duration_days' => $validated['duration_days'],
            'max_users'     => $validated['max_users'],
            'description'   => $validated['description'] ?? null,
            'is_active'     => $request->has('is_active') ? (bool) $request->boolean('is_active') : $package->is_active,
        ]);

        $package->loadCount('subscriptions');

        return response()->json([
            'success' => true,
            'message' => 'Paket langganan berhasil diperbarui.',
            'data'    => $package,
        ]);
    }

    // Super Admin: Aktifkan / nonaktifkan paket
    public function toggleStatus(Request $request, $id)
    {
        if ($resp = $this->authorizeSuperAdmin($request)) {
            return $resp;
        }

        $package = SubscriptionPackage::findOrFail($id);
        $nextActive = $request->has('is_active')
            ? (bool) $request->boolean('is_active')
            : !$package->is_active;

        $package->update(['is_active' => $nextActive]);
        $package->loadCount('subscriptions');

        return response()->json([
            'success' => true,
            'message' => $nextActive ? 'Paket berhasil diaktifkan.' : 'Paket berhasil dinonaktifkan.',
            'data'    => $package,
        ]);
    }

    // Super Admin: Hapus paket (hanya jika belum dipakai langganan bimbel)
    public function destroy(Request $request, $id)
    {
        if ($resp = $this->authorizeSuperAdmin($request)) {
            return $resp;
        }

        $package = SubscriptionPackage::findOrFail($id);

        if ($package->subscriptions()->exists()) {
            return response()->json([
                'success' => false,
                'message' => 'Paket tidak dapat dihapus karena sudah dipakai oleh langganan bimbel. Nonaktifkan paket sebagai gantinya.',
            ], 422);
        }

        $package->delete();

        return response()->json([
            'success' => true,
            'message' => 'Paket langganan berhasil dihapus.',
        ]);
    }
}
