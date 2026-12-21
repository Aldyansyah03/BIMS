<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('live_session_participants', function (Blueprint $table) {
            $table->boolean('is_sharing')->default(false)->after('is_cam_on');
        });
    }

    public function down(): void
    {
        Schema::table('live_session_participants', function (Blueprint $table) {
            $table->dropColumn('is_sharing');
        });
    }
};
