<?php

namespace App\Models;

use App\Traits\BelongsToTenant;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Exam extends Model
{
    use HasFactory, BelongsToTenant;

    protected $fillable = [
        'tenant_id',
        'classroom_id',
        'classroom_subject_id',
        'tutor_id',
        'title',
        'exam_type',
        'week_number',
        'start_time',
        'end_time',
        'duration_minutes',
        'max_attempts',
        'grading_method',
        'count_toward_grade',
        'is_published',
        'allow_review',
    ];

    protected function casts(): array
    {
        return [
            'start_time'         => 'datetime',
            'end_time'           => 'datetime',
            'duration_minutes'   => 'integer',
            'max_attempts'       => 'integer',
            'week_number'        => 'integer',
            'count_toward_grade' => 'boolean',
            'is_published'       => 'boolean',
            'allow_review'       => 'boolean',
        ];
    }

    public function classroom()
    {
        return $this->belongsTo(Classroom::class);
    }

    public function classroomSubject()
    {
        return $this->belongsTo(ClassroomSubject::class, 'classroom_subject_id');
    }

    public function tutor()
    {
        return $this->belongsTo(User::class, 'tutor_id');
    }

    public function questions()
    {
        return $this->hasMany(Question::class);
    }

    public function attempts()
    {
        return $this->hasMany(ExamAttempt::class);
    }

    public function results()
    {
        return $this->hasMany(ExamResult::class);
    }
}
