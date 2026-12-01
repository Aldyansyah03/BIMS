<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * ClassroomSubjectStudent — pivot siswa ↔ classroom_subject
 * Siswa terdaftar per-mapel (bukan per-kelas).
 */
class ClassroomSubjectStudent extends Model
{
    protected $table = 'classroom_subject_students';

    public $timestamps = false;

    protected $fillable = [
        'classroom_subject_id',
        'user_id',
        'joined_at',
    ];

    protected function casts(): array
    {
        return ['joined_at' => 'datetime'];
    }

    public function classroomSubject()
    {
        return $this->belongsTo(ClassroomSubject::class, 'classroom_subject_id');
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
