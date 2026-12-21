<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('exams', function (Blueprint $table) {
            if (!Schema::hasColumn('exams', 'exam_type')) {
                $table->string('exam_type', 20)->default('exam')->after('title');
            }
            if (!Schema::hasColumn('exams', 'max_attempts')) {
                $table->unsignedInteger('max_attempts')->default(1)->after('duration_minutes');
            }
            if (!Schema::hasColumn('exams', 'count_toward_grade')) {
                $table->boolean('count_toward_grade')->default(true)->after('max_attempts');
            }
        });

        Schema::table('exam_attempts', function (Blueprint $table) {
            $table->index(['exam_id', 'user_id'], 'exam_attempts_exam_id_user_id_idx');
            $table->dropUnique('exam_attempts_exam_id_user_id_unique');
        });
    }

    public function down(): void
    {
        Schema::table('exam_attempts', function (Blueprint $table) {
            $table->unique(['exam_id', 'user_id'], 'exam_attempts_exam_id_user_id_unique');
            $table->dropIndex('exam_attempts_exam_id_user_id_idx');
        });

        Schema::table('exams', function (Blueprint $table) {
            $cols = array_filter(['exam_type', 'max_attempts', 'count_toward_grade'], fn ($c) => Schema::hasColumn('exams', $c));
            if ($cols) {
                $table->dropColumn($cols);
            }
        });
    }
};
