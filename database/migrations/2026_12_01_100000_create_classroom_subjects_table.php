<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Migrasi: Struktur Multi-Mapel per Kelas
 *
 * classroom_subjects   → kelas memiliki N mata pelajaran, setiap mapel diampu 1 tutor
 * classroom_subject_students → siswa terdaftar per-mapel (bukan per-kelas)
 *
 * Data lama di classroom_members TIDAK dihapus agar fitur lama (jadwal, dll) tidak rusak.
 * Fitur kelas baru sepenuhnya menggunakan tabel ini.
 */
return new class extends Migration
{
    public function up(): void
    {
        // 1. Mapel di kelas: satu kelas bisa punya banyak mapel, tiap mapel punya 1 tutor
        Schema::create('classroom_subjects', function (Blueprint $table) {
            $table->id();
            $table->foreignId('classroom_id')
                  ->constrained('classrooms')->onDelete('cascade');
            $table->foreignId('subject_id')
                  ->constrained('subjects')->onDelete('cascade');
            $table->foreignId('tutor_id')
                  ->constrained('users')->onDelete('cascade');
            $table->timestamps();

            // Satu mapel hanya boleh diajarkan sekali per kelas
            $table->unique(['classroom_id', 'subject_id']);
        });

        // 2. Siswa terdaftar per-mapel di kelas
        Schema::create('classroom_subject_students', function (Blueprint $table) {
            $table->id();
            $table->foreignId('classroom_subject_id')
                  ->constrained('classroom_subjects')->onDelete('cascade');
            $table->foreignId('user_id')
                  ->constrained('users')->onDelete('cascade');
            $table->timestamp('joined_at')->useCurrent();

            // Satu siswa hanya bisa terdaftar sekali per mapel-kelas
            $table->unique(['classroom_subject_id', 'user_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('classroom_subject_students');
        Schema::dropIfExists('classroom_subjects');
    }
};
