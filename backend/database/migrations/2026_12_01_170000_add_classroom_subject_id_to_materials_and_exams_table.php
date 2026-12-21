<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('materials', function (Blueprint $table) {
            if (!Schema::hasColumn('materials', 'classroom_subject_id')) {
                $table->foreignId('classroom_subject_id')
                    ->nullable()
                    ->after('classroom_id')
                    ->constrained('classroom_subjects')
                    ->nullOnDelete();
            }
        });

        Schema::table('exams', function (Blueprint $table) {
            if (!Schema::hasColumn('exams', 'classroom_subject_id')) {
                $table->foreignId('classroom_subject_id')
                    ->nullable()
                    ->after('classroom_id')
                    ->constrained('classroom_subjects')
                    ->nullOnDelete();
            }
        });
    }

    public function down(): void
    {
        Schema::table('materials', function (Blueprint $table) {
            if (Schema::hasColumn('materials', 'classroom_subject_id')) {
                $table->dropConstrainedForeignId('classroom_subject_id');
            }
        });

        Schema::table('exams', function (Blueprint $table) {
            if (Schema::hasColumn('exams', 'classroom_subject_id')) {
                $table->dropConstrainedForeignId('classroom_subject_id');
            }
        });
    }
};
