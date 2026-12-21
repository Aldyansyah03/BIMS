<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        // 1. Bersihkan tenant yatim (yang admin_bimbel-nya sudah dihapus langsung dari DB)
        //    Beserta seluruh akun tutor/siswa dan data berelasi (ON DELETE CASCADE).
        $orphanTenantIds = DB::table('tenants')
            ->whereNotExists(function ($q) {
                $q->select(DB::raw(1))
                    ->from('users')
                    ->whereColumn('users.tenant_id', 'tenants.id')
                    ->where('users.role', 'admin_bimbel');
            })
            ->pluck('id');

        if ($orphanTenantIds->isNotEmpty()) {
            DB::table('tenants')->whereIn('id', $orphanTenantIds)->delete();
        }

        // 2. Pada PostgreSQL (Supabase), pasang trigger AFTER DELETE ON users
        //    agar jika admin_bimbel dihapus langsung di DB, tenant & seluruh akun terkait ikut terhapus.
        if (DB::getDriverName() === 'pgsql') {
            DB::unprepared(<<<'SQL'
CREATE OR REPLACE FUNCTION bims_cascade_delete_tenant_on_admin_delete()
RETURNS TRIGGER AS $$
BEGIN
    IF OLD.role = 'admin_bimbel' AND OLD.tenant_id IS NOT NULL THEN
        IF NOT EXISTS (
            SELECT 1 FROM users
            WHERE tenant_id = OLD.tenant_id
              AND role = 'admin_bimbel'
              AND id <> OLD.id
        ) THEN
            DELETE FROM tenants WHERE id = OLD.tenant_id;
        END IF;
    END IF;
    RETURN OLD;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_bims_cascade_delete_tenant ON users;
CREATE TRIGGER trg_bims_cascade_delete_tenant
AFTER DELETE ON users
FOR EACH ROW
EXECUTE FUNCTION bims_cascade_delete_tenant_on_admin_delete();
SQL);
        }
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'pgsql') {
            DB::unprepared(<<<'SQL'
DROP TRIGGER IF EXISTS trg_bims_cascade_delete_tenant ON users;
DROP FUNCTION IF EXISTS bims_cascade_delete_tenant_on_admin_delete();
SQL);
        }
    }
};
