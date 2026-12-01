<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

/**
 * ClassroomSubject — pivot kelas ↔ mata pelajaran ↔ tutor
 *
 * Satu kelas dapat memiliki banyak mata pelajaran.
 * Setiap mata pelajaran di kelas diampu oleh tepat satu tutor.
 */
class ClassroomSubject extends Model
{
    use HasFactory;

    protected $table = 'classroom_subjects';

    protected $fillable = [
        'classroom_id',
        'subject_id',
        'tutor_id',
    ];

    // ── Relations ─────────────────────────────────────────────────────────────

    public function classroom()
    {
        return $this->belongsTo(Classroom::class);
    }

    public function subject()
    {
        return $this->belongsTo(Subject::class);
    }

    public function tutor()
    {
        return $this->belongsTo(User::class, 'tutor_id');
    }

    public function students()
    {
        return $this->belongsToMany(
            User::class,
            'classroom_subject_students',
            'classroom_subject_id',
            'user_id'
        )->withPivot('joined_at');
    }

    public function studentEnrollments()
    {
        return $this->hasMany(ClassroomSubjectStudent::class, 'classroom_subject_id');
    }
}
