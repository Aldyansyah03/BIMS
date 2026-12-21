<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('live_sessions', function (Blueprint $table) {
            if (!Schema::hasColumn('live_sessions', 'zoom_link')) {
                $table->text('zoom_link')->nullable()->after('room_code');
            }
            if (!Schema::hasColumn('live_sessions', 'zoom_meeting_id')) {
                $table->string('zoom_meeting_id', 64)->nullable()->after('zoom_link');
            }
            if (!Schema::hasColumn('live_sessions', 'zoom_passcode')) {
                $table->string('zoom_passcode', 64)->nullable()->after('zoom_meeting_id');
            }
            if (!Schema::hasColumn('live_sessions', 'scheduled_at')) {
                $table->timestamp('scheduled_at')->nullable()->after('zoom_passcode');
            }
            if (!Schema::hasColumn('live_sessions', 'description')) {
                $table->text('description')->nullable()->after('scheduled_at');
            }
        });
    }

    public function down(): void
    {
        Schema::table('live_sessions', function (Blueprint $table) {
            $cols = array_filter([
                Schema::hasColumn('live_sessions', 'zoom_link') ? 'zoom_link' : null,
                Schema::hasColumn('live_sessions', 'zoom_meeting_id') ? 'zoom_meeting_id' : null,
                Schema::hasColumn('live_sessions', 'zoom_passcode') ? 'zoom_passcode' : null,
                Schema::hasColumn('live_sessions', 'scheduled_at') ? 'scheduled_at' : null,
                Schema::hasColumn('live_sessions', 'description') ? 'description' : null,
            ]);
            if (!empty($cols)) {
                $table->dropColumn($cols);
            }
        });
    }
};
