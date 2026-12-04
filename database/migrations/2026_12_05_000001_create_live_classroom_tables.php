<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('live_sessions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('tenants')->cascadeOnDelete();
            $table->foreignId('classroom_id')->nullable()->constrained('classrooms')->nullOnDelete();
            $table->foreignId('classroom_subject_id')->nullable()->constrained('classroom_subjects')->nullOnDelete();
            $table->foreignId('tutor_id')->constrained('users')->cascadeOnDelete();
            $table->string('title');
            $table->string('room_code', 32)->unique();
            $table->string('status', 20)->default('active'); // active | ended
            $table->timestamp('started_at')->nullable();
            $table->timestamp('ended_at')->nullable();
            $table->timestamps();

            $table->index(['tenant_id', 'status']);
        });

        Schema::create('live_session_participants', function (Blueprint $table) {
            $table->id();
            $table->foreignId('live_session_id')->constrained('live_sessions')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('role', 20)->default('siswa');
            $table->boolean('is_mic_on')->default(true);
            $table->boolean('is_cam_on')->default(true);
            $table->boolean('is_hand_raised')->default(false);
            $table->timestamp('last_seen_at')->nullable();
            $table->timestamps();

            $table->unique(['live_session_id', 'user_id']);
        });

        Schema::create('live_session_signals', function (Blueprint $table) {
            $table->id();
            $table->foreignId('live_session_id')->constrained('live_sessions')->cascadeOnDelete();
            $table->foreignId('from_user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('to_user_id')->constrained('users')->cascadeOnDelete();
            $table->string('type', 20); // offer | answer | ice
            $table->longText('payload');
            $table->timestamp('created_at')->useCurrent();

            $table->index(['live_session_id', 'to_user_id', 'id']);
        });

        Schema::create('live_session_messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('live_session_id')->constrained('live_sessions')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->text('message');
            $table->timestamp('created_at')->useCurrent();

            $table->index(['live_session_id', 'id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('live_session_messages');
        Schema::dropIfExists('live_session_signals');
        Schema::dropIfExists('live_session_participants');
        Schema::dropIfExists('live_sessions');
    }
};
