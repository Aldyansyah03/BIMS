<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class ResetPasswordNotification extends Notification
{
    use Queueable;

    public string $token;
    public string $resetUrl;
    public string $recipientName;

    public function __construct(string $token, string $email, string $recipientName = 'Pengguna BIMS', ?string $frontendUrl = null)
    {
        $this->token = $token;
        $this->recipientName = $recipientName;
        $base = VerifyEmailNotification::resolveFrontendUrl($frontendUrl);
        $this->resetUrl = "{$base}/reset-password?token={$token}&email=" . urlencode($email);
    }

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $name = !empty($notifiable->name) ? $notifiable->name : $this->recipientName;

        return (new MailMessage)
            ->subject('Atur Ulang Kata Sandi Akun BIMS Anda')
            ->greeting("Halo, {$name}!")
            ->line('Kami menerima permintaan untuk mengatur ulang kata sandi pada akun BIMS Anda.')
            ->line('Silakan klik tombol di bawah ini untuk membuat kata sandi baru:')
            ->action('Atur Ulang Kata Sandi', $this->resetUrl)
            ->line('Tautan pengaturan ulang kata sandi ini berlaku selama 60 menit.')
            ->line('Jika Anda tidak merasa melakukan permintaan ini, abaikan email ini. Kata sandi akun Anda akan tetap aman dan tidak berubah.')
            ->salutation('Salam hormat, Tim BIMS');
    }

    public function toArray(object $notifiable): array
    {
        return [
            'token'     => $this->token,
            'reset_url' => $this->resetUrl,
        ];
    }
}
