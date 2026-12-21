<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('questions', function (Blueprint $table) {
            if (!Schema::hasColumn('questions', 'question_type')) {
                $table->string('question_type', 20)->default('multiple_choice')->after('text');
            }
            if (!Schema::hasColumn('questions', 'essay_answer_key')) {
                $table->text('essay_answer_key')->nullable()->after('question_type');
            }
        });

        Schema::table('student_answers', function (Blueprint $table) {
            if (!Schema::hasColumn('student_answers', 'essay_answer')) {
                $table->text('essay_answer')->nullable()->after('option_id');
            }
        });
    }

    public function down(): void
    {
        Schema::table('student_answers', function (Blueprint $table) {
            if (Schema::hasColumn('student_answers', 'essay_answer')) {
                $table->dropColumn('essay_answer');
            }
        });

        Schema::table('questions', function (Blueprint $table) {
            $cols = array_filter(['question_type', 'essay_answer_key'], fn ($c) => Schema::hasColumn('questions', $c));
            if ($cols) {
                $table->dropColumn($cols);
            }
        });
    }
};
