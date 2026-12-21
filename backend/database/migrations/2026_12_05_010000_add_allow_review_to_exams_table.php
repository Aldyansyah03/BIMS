<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasColumn('exams', 'allow_review')) {
            Schema::table('exams', function (Blueprint $table) {
                $table->boolean('allow_review')->default(false);
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('exams', 'allow_review')) {
            Schema::table('exams', function (Blueprint $table) {
                $table->dropColumn('allow_review');
            });
        }
    }
};
