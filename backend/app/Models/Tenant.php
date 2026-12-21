<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

class Tenant extends Model
{
    use HasFactory;

    protected $fillable = [
        'name',
        'logo',
        'slug',
        'city',
        'address',
        'phone',
        'description',
        'status',
    ];

    protected $appends = ['logo_url'];

    public function users()
    {
        return $this->hasMany(User::class);
    }

    public function subscriptions()
    {
        return $this->hasMany(Subscription::class);
    }

    public function latestSubscription()
    {
        return $this->hasOne(Subscription::class)
            ->whereIn('status', ['aktif', 'kedaluwarsa', 'nonaktif', 'expired'])
            ->latestOfMany('id');
    }

    /**
     * Dapatkan URL lengkap logo bimbel (mendukung Supabase Storage bucket & Local Public disk).
     */
    public function getLogoUrlAttribute(): ?string
    {
        return $this->getLogoAttribute($this->attributes['logo'] ?? null);
    }

    /**
     * Pastikan attribute logo selalu mengembalikan URL yang dapat diakses browser.
     */
    public function getLogoAttribute($value): ?string
    {
        if (empty($value)) {
            return null;
        }

        if (filter_var($value, FILTER_VALIDATE_URL)) {
            return $value;
        }

        $cleanPath = ltrim(preg_replace('/^\/?storage\//', '', $value), '/');

        // Jika disk default S3/Supabase aktif, arahkan logos/ & materials/ ke bucket publik Supabase
        if (
            config('filesystems.default') === 's3' &&
            (str_starts_with($cleanPath, 'logos/') || str_starts_with($cleanPath, 'materials/'))
        ) {
            $supabaseBucketUrl = config('filesystems.disks.s3.url')
                ?: env('AWS_URL', 'https://isxkzbrswxqdlswmupzt.supabase.co/storage/v1/object/public/materials');
            return rtrim($supabaseBucketUrl, '/') . '/' . $cleanPath;
        }

        $backendUrl = config('app.url') && config('app.url') !== 'http://localhost'
            ? config('app.url')
            : (env('APP_URL') ?: 'https://api.bims.biz.id');

        return rtrim($backendUrl, '/') . '/storage/' . $cleanPath;
    }

    /**
     * Menghasilkan path folder penyimpanan rapi per nama bimbel & kategori:
     * contoh: tenants/gama-1/logos, tenants/gama-1/materials, tenants/gama-1/recordings
     */
    public static function uploadFolder($tenantOrId = null, string $category = 'files', ?string $fallbackName = null): string
    {
        $tenant = $tenantOrId instanceof self
            ? $tenantOrId
            : ($tenantOrId ? self::find($tenantOrId) : null);

        $rawName = $tenant?->slug ?: $tenant?->name ?: $fallbackName ?: 'umum';
        $slug = Str::slug($rawName) ?: 'bimbel';
        $folder = $tenant?->id ? "{$slug}-{$tenant->id}" : $slug;

        return 'tenants/' . $folder . '/' . trim($category, '/');
    }
}
