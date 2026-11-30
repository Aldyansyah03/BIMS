<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class PasswordResetFlowTest extends TestCase
{
    use RefreshDatabase;

    public function test_forgot_and_reset_password_full_flow(): void
    {
        $user = User::create([
            'name'                 => 'Admin Uji Reset',
            'email'                => 'reset_user@example.com',
            'password'             => Hash::make('passwordLama123'),
            'role'                 => 'admin_bimbel',
            'is_active'            => true,
            'email_verified_at'    => now(),
            'onboarding_step'      => 'completed',
            'onboarding_completed' => true,
        ]);

        // 1. Permintaan lupa kata sandi untuk email yang tidak terdaftar -> 404
        $notFoundRes = $this->postJson('/api/forgot-password', [
            'email' => 'tidak_ada@example.com',
        ]);
        $notFoundRes->assertStatus(404);
        $notFoundRes->assertJsonPath('success', false);

        // 2. Permintaan lupa kata sandi untuk email valid -> 200 + token
        $forgotRes = $this->postJson('/api/forgot-password', [
            'email' => 'reset_user@example.com',
        ]);
        $forgotRes->assertStatus(200);
        $forgotRes->assertJsonPath('success', true);

        $resetToken = $forgotRes->json('data.reset_token');
        $this->assertNotEmpty($resetToken);

        // 3. Coba reset dengan token salah -> 400
        $wrongTokenRes = $this->postJson('/api/reset-password', [
            'email'                 => 'reset_user@example.com',
            'token'                 => 'token_palsu_salah',
            'password'              => 'passwordBaru456',
            'password_confirmation' => 'passwordBaru456',
        ]);
        $wrongTokenRes->assertStatus(400);
        $wrongTokenRes->assertJsonPath('success', false);

        // 4. Reset dengan token valid -> 200
        $resetRes = $this->postJson('/api/reset-password', [
            'email'                 => 'reset_user@example.com',
            'token'                 => $resetToken,
            'password'              => 'passwordBaru456',
            'password_confirmation' => 'passwordBaru456',
        ]);
        $resetRes->assertStatus(200);
        $resetRes->assertJsonPath('success', true);

        // 5. Token yang sudah dipakai tidak bisa digunakan ulang -> 400
        $reuseRes = $this->postJson('/api/reset-password', [
            'email'                 => 'reset_user@example.com',
            'token'                 => $resetToken,
            'password'              => 'passwordLain789',
            'password_confirmation' => 'passwordLain789',
        ]);
        $reuseRes->assertStatus(400);

        // 6. Login dengan password lama gagal, login dengan password baru berhasil
        $oldLoginRes = $this->postJson('/api/login', [
            'email'    => 'reset_user@example.com',
            'password' => 'passwordLama123',
        ]);
        $oldLoginRes->assertStatus(401);

        $newLoginRes = $this->postJson('/api/login', [
            'email'    => 'reset_user@example.com',
            'password' => 'passwordBaru456',
        ]);
        $newLoginRes->assertStatus(200);
        $newLoginRes->assertJsonPath('success', true);
    }
}
