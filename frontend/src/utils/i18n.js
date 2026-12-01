// Pasangan pesan statis dua arah [Indonesia, Inggris]
// Memastikan notifikasi (baik dari validasi frontend maupun respons API backend)
// langsung berubah mengikuti bahasa aktif (ID <-> EN) secara real-time.
const EXACT_PAIRS = [
  // Autentikasi, Login & Reset Kata Sandi
  ['Masukkan email dan kata sandi.', 'Please enter your email and password.'],
  ['Email atau password salah.', 'Invalid email or password.'],
  ['Email atau kata sandi salah.', 'Invalid email or password.'],
  ['Akun Anda sedang dinonaktifkan.', 'Your account is currently deactivated.'],
  ['Akun Anda sedang dinonaktifkan. Silakan hubungi Admin Bimbel Anda.', 'Your account is currently deactivated. Please contact your Bimbel Admin.'],
  ['Mohon maaf, pendaftaran bimbel Anda tidak disetujui oleh Super Admin.', 'Sorry, your bimbel registration was not approved by the Super Admin.'],
  ['Login gagal. Coba lagi.', 'Login failed. Please try again.'],
  ['Login gagal.', 'Login failed.'],
  ['Login berhasil.', 'Logged in successfully.'],
  ['Logout berhasil.', 'Logged out successfully.'],
  ['Masukkan alamat email akun Anda.', 'Please enter your account email address.'],
  ['Alamat email tidak terdaftar dalam sistem kami. Periksa kembali penulisan email Anda.', 'Email address is not registered in our system. Please check your email spelling.'],
  ['Tautan untuk mengatur ulang kata sandi telah dikirimkan ke alamat email Anda.', 'A password reset link has been sent to your email address.'],
  ['Tautan pengaturan ulang baru berhasil dikirim ke email Anda.', 'A new password reset link has been sent to your email.'],
  ['Gagal mengirim tautan pengaturan ulang kata sandi.', 'Failed to send password reset link.'],
  ['Gagal mengirim ulang email. Silakan coba beberapa saat lagi.', 'Failed to resend email. Please try again shortly.'],
  ['Terjadi kesalahan saat memproses permintaan Anda.', 'An error occurred while processing your request.'],
  ['Kata sandi baru wajib diisi.', 'New password is required.'],
  ['Kata sandi baru minimal 6 karakter.', 'New password must be at least 6 characters.'],
  ['Kata sandi minimal 6 karakter.', 'Password must be at least 6 characters.'],
  ['Kata sandi minimal 8 karakter.', 'Password must be at least 8 characters.'],
  ['Konfirmasi kata sandi tidak cocok.', 'Password confirmation does not match.'],
  ['Tautan pengaturan ulang kata sandi tidak valid atau telah kedaluwarsa. Silakan ajukan permintaan baru.', 'Password reset link is invalid or has expired. Please request a new link.'],
  ['Akun dengan alamat email tersebut tidak ditemukan.', 'No account found with that email address.'],
  ['Kata sandi berhasil diperbarui! Silakan masuk menggunakan kata sandi baru Anda.', 'Password updated successfully! Please log in with your new password.'],
  ['Gagal memperbarui kata sandi.', 'Failed to update password.'],
  ['Terjadi kesalahan saat mengatur ulang kata sandi.', 'An error occurred while resetting your password.'],

  // Registrasi, Verifikasi Email, Pembayaran & Lengkapi Profil
  ['Nama lengkap wajib diisi.', 'Full name is required.'],
  ['Alamat email wajib diisi.', 'Email address is required.'],
  ['Format alamat email tidak valid.', 'Invalid email address format.'],
  ['Format alamat email tidak valid. Pastikan menyertakan @ dan domain yang benar (contoh: nama@gmail.com).', 'Invalid email format. Please include @ and a valid domain (e.g. name@gmail.com).'],
  ['Alamat email sementara (disposable/temp email) tidak diizinkan. Silakan gunakan email aktif Anda.', 'Disposable/temporary email addresses are not allowed. Please use an active email address.'],
  ['Alamat email sementara (disposable email) tidak diizinkan. Silakan gunakan alamat email aktif Anda.', 'Disposable/temporary email addresses are not allowed. Please use an active email address.'],
  ['Kata sandi wajib diisi.', 'Password is required.'],
  ['Silakan pilih salah satu paket langganan.', 'Please select a subscription plan.'],
  ['Anda harus menyetujui ketentuan layanan dan privasi data.', 'You must agree to the terms of service and data privacy policy.'],
  ['Pendaftaran gagal. Silakan periksa kembali data Anda.', 'Registration failed. Please check your details and try again.'],
  ['Terjadi kesalahan pada server saat pendaftaran.', 'A server error occurred during registration.'],
  ['Pendaftaran akun berhasil! Tautan verifikasi telah dikirim ke email Anda. Data akun Anda akan diaktifkan setelah Anda mengklik tautan verifikasi di email.', 'Account registration successful! A verification link has been sent to your email.'],
  ['Tautan verifikasi tidak lengkap. Pastikan Anda mengklik tautan resmi dari email Anda.', 'Incomplete verification link. Please click the official link sent to your email.'],
  ['Memvalidasi token verifikasi dari email Anda...', 'Validating verification token from your email...'],
  ['Email Anda berhasil diverifikasi!', 'Your email has been verified!'],
  ['Email berhasil diverifikasi! Akun Anda telah aktif, silakan lanjutkan ke pembayaran.', 'Email verified successfully! Your account is active, please proceed to payment.'],
  ['Alamat email sudah diverifikasi sebelumnya.', 'This email address has already been verified.'],
  ['Email ini sudah terverifikasi sebelumnya.', 'This email has already been verified.'],
  ['Verifikasi gagal. Token tidak valid atau telah kedaluwarsa.', 'Verification failed. The token is invalid or has expired.'],
  ['Tautan verifikasi tidak valid atau telah kedaluwarsa.', 'Verification link is invalid or has expired.'],
  ['Tautan verifikasi tidak valid atau telah kedaluwarsa. Silakan lakukan pendaftaran ulang.', 'Verification link is invalid or has expired. Please register again.'],
  ['Data pendaftaran untuk email ini tidak ditemukan atau telah kedaluwarsa. Silakan lakukan pendaftaran ulang.', 'Registration data for this email was not found or has expired. Please register again.'],
  ['Alamat email tidak ditemukan. Silakan lakukan pendaftaran ulang.', 'Email address not found. Please register again.'],
  ['Tautan verifikasi baru berhasil dikirim ke kotak masuk email Anda!', 'A new verification link has been sent to your email inbox!'],
  ['Tautan verifikasi baru berhasil dikirimkan ke kotak masuk email Anda.', 'A new verification link has been sent to your email inbox.'],
  ['Gagal mengirim ulang email verifikasi. Pastikan alamat email benar.', 'Failed to resend verification email. Please verify your email address.'],
  ['Email belum diverifikasi. Silakan buka kotak masuk email Anda dan klik tombol verifikasi di dalamnya.', 'Email is not verified yet. Please open your inbox and click the verification button inside.'],
  ['Email Anda belum terverifikasi di sistem kami. Silakan buka kotak masuk email Anda dan klik tombol "Verifikasi Email Saya".', 'Your email is not verified yet. Please check your inbox and click "Verify My Email".'],
  ['Gagal memeriksa status. Silakan periksa koneksi internet Anda.', 'Failed to check status. Please check your internet connection.'],
  ['Pembayaran gagal atau dibatalkan oleh pengguna.', 'Payment failed or was cancelled by the user.'],
  ['Gagal memulai transaksi pembayaran.', 'Failed to start payment transaction.'],
  ['Terjadi kendala saat menghubungi server pembayaran.', 'Failed to connect to the payment server.'],
  ['Gagal memeriksa status pembayaran.', 'Failed to check payment status.'],
  ['Ukuran file logo maksimal 2MB.', 'Maximum logo file size is 2 MB.'],
  ['Format file logo harus berupa gambar (PNG, JPG, SVG, atau WEBP).', 'Logo file must be an image (PNG, JPG, SVG, or WEBP).'],
  ['Nama bimbel wajib diisi.', 'Bimbel name is required.'],
  ['Kota / Kabupaten wajib dipilih.', 'City / Regency is required.'],
  ['Alamat lengkap wajib diisi.', 'Full address is required.'],
  ['Alamat ruang kerja (slug) wajib diisi.', 'Workspace address (slug) is required.'],
  ['Nomor telepon / WhatsApp wajib diisi.', 'Phone / WhatsApp number is required.'],
  ['Gagal menyimpan profil.', 'Failed to save profile.'],
  ['Terjadi kesalahan saat menyimpan profil bimbel.', 'An error occurred while saving your bimbel profile.'],
  ['Profil bimbel berhasil dilengkapi! Selamat datang di BIMS.', 'Bimbel profile completed! Welcome to BIMS.'],
  ['Profil berhasil diperbarui.', 'Profile updated successfully!'],
  ['Profil berhasil diperbarui!', 'Profile updated successfully!'],
  ['Gagal menyimpan perubahan.', 'Failed to save changes.'],
  ['Terjadi kesalahan saat memperbarui profil.', 'An error occurred while updating your profile.'],

  // Materi & Upload File 20 MB (QA #8)
  ['Format berkas harus berupa dokumen PDF.', 'Only PDF files are allowed.'],
  ['Hanya berkas berformat PDF yang diperbolehkan.', 'Only PDF files are allowed.'],
  ['Ukuran file PDF melebihi batas maksimal 20 MB (ER-4.1).', 'PDF file size exceeds the 20 MB maximum limit.'],
  ['Ukuran berkas PDF melebihi batas maksimal 20 MB.', 'PDF file size exceeds the 20 MB maximum limit.'],
  ['Ukuran berkas yang diunggah melebihi batas maksimal 20 MB.', 'Uploaded file size exceeds the 20 MB maximum limit.'],
  ['Ukuran berkas melebihi batas maksimal 20 MB atau gagal diunggah.', 'File size exceeds the 20 MB maximum limit or failed to upload.'],
  ['Silakan unggah berkas PDF atau masukkan tautan video pembelajaran.', 'Please upload a PDF file or enter a learning video link.'],
  ['Judul materi wajib diisi.', 'Material title is required.'],
  ['Materi pembelajaran berhasil diterbitkan.', 'Learning material published successfully.'],
  ['Gagal menerbitkan materi pembelajaran.', 'Failed to publish learning material.'],
  ['Materi berhasil dihapus.', 'Material deleted successfully.'],
  ['Gagal menghapus materi.', 'Failed to delete material.'],
  ['Materi tidak ditemukan.', 'Material not found.'],
  ['Tautan video harus berupa URL yang valid (https://...).', 'Video link must be a valid URL starting with https://'],

  // Pengguna, Kelas, Jadwal, Ujian, Tagihan & Paket
  ['Mohon isi semua kolom.', 'Please fill in all fields.'],
  ['Masukkan email yang valid.', 'Enter a valid email.'],
  ['Email ini sudah terdaftar.', 'This email is already registered.'],
  ['Kata sandi berhasil direset.', 'Password reset.'],
  ['Gagal mereset kata sandi.', 'Failed to reset password.'],
  ['Status akun berhasil diperbarui.', 'Account status updated successfully.'],
  ['Gagal mengubah status akun.', 'Failed to update account status.'],
  ['Gagal memuat daftar kelas.', 'Failed to load classes.'],
  ['Anda tidak dapat menonaktifkan akun Anda sendiri.', 'You cannot deactivate your own account.'],
  ['Anda tidak dapat menghapus akun Anda sendiri.', 'You cannot delete your own account.'],
  ['Akses ditolak. Pengguna ini bukan bagian dari bimbel Anda.', 'Access denied. This user does not belong to your bimbel.'],
  ['Kelas berhasil dibuat.', 'Class created successfully.'],
  ['Gagal membuat kelas.', 'Failed to create class.'],
  ['Data kelas berhasil diperbarui.', 'Class details updated successfully.'],
  ['Tersimpan.', 'Saved.'],
  ['Gagal menyimpan perubahan kelas.', 'Failed to save class changes.'],
  ['Kelas berhasil dihapus.', 'Class deleted successfully.'],
  ['Gagal menghapus kelas.', 'Failed to delete class.'],
  ['Kelas tidak ditemukan.', 'Class not found.'],
  ['Anggota berhasil ditambahkan ke kelas.', 'Members added to class successfully.'],
  ['Gagal menambahkan siswa ke kelas.', 'Failed to add students to class.'],
  ['Anggota berhasil dikeluarkan dari kelas.', 'Member removed from class successfully.'],
  ['Tutor berhasil dilepas dari kelas.', 'Tutor removed from class successfully.'],
  ['Gagal menambahkan tutor ke kelas.', 'Failed to assign tutor to class.'],
  ['Gagal menghapus tutor dari kelas.', 'Failed to remove tutor from class.'],
  ['Pengguna sudah terdaftar di kelas ini.', 'User is already assigned to this class.'],
  ['Tutor ini sudah terdaftar di kelas.', 'This tutor is already assigned to this class.'],
  ['Kapasitas maksimal siswa untuk kelas ini telah tercapai (maksimal 30 siswa).', 'Maximum student capacity for this class has been reached (max 30 students).'],
  ['Waktu selesai harus lebih besar dari waktu mulai.', 'End time must be later than start time.'],
  ['Sesi jadwal berhasil ditambahkan.', 'Session saved.'],
  ['Jadwal belajar berhasil ditambahkan.', 'Session saved.'],
  ['Sesi tersimpan.', 'Session saved.'],
  ['Gagal menyimpan.', 'Failed to save.'],
  ['Ujian baru berhasil dibuat.', 'New exam created successfully.'],
  ['Ujian berhasil diperbarui.', 'Exam updated successfully.'],
  ['Ujian berhasil diterbitkan ke siswa.', 'Exam published to students successfully.'],
  ['Ujian belum bisa diterbitkan. Tambahkan minimal satu soal terlebih dahulu.', 'Cannot publish exam yet. Add at least one question first.'],
  ['Gagal menyimpan ujian.', 'Failed to save exam.'],
  ['Gagal menerbitkan ujian.', 'Failed to publish exam.'],
  ['Gagal mengekspor data CSV.', 'Failed to export CSV data.'],
  ['Ujian tidak ditemukan.', 'Exam not found.'],
  ['Gagal memuat invoice.', 'Failed to load invoices.'],
  ['Gagal mendapatkan token pembayaran. Hubungi admin.', 'Failed to obtain payment token. Please contact support.'],
  ['Midtrans Snap belum dimuat. Pastikan koneksi internet aktif.', 'Midtrans Snap is not loaded yet. Please check your internet connection.'],
  ['Pembayaran gagal. Silakan coba lagi.', 'Payment failed. Please try again.'],
  ['Pembayaran berhasil diproses!', 'Payment processed successfully!'],
  ['Gagal memproses pembayaran.', 'Failed to process payment.'],
  ['Gagal memuat paket.', 'Failed to load plans.'],
  ['Nama paket wajib diisi.', 'Plan name is required.'],
  ['Harga harus berupa angka.', 'Price must be a valid number.'],
  ['Maks. pengguna harus berupa angka.', 'Max users must be a valid number.'],
  ['Durasi harus berupa angka.', 'Duration must be a valid number.'],
  ['Paket berhasil ditambahkan.', 'Plan added successfully.'],
  ['Gagal menambahkan paket.', 'Failed to add plan.'],
  ['Pendaftaran bimbel berhasil disetujui.', 'Bimbel registration approved.'],
  ['Pendaftaran bimbel ditolak.', 'Bimbel registration rejected.'],
  ['Gagal memperbarui status pendaftaran.', 'Failed to update registration status.'],
  ['Backup berhasil dijalankan.', 'Backup completed successfully.'],
  ['Gagal menjalankan backup.', 'Failed to run backup.'],
  ['Tutor tidak terdaftar di bimbel Anda.', 'This tutor does not belong to your bimbel.'],
  ['Tutor tidak ditemukan di kelas ini.', 'Tutor was not found in this class.'],
  ['Pengguna ini bukan Tutor.', 'This user is not a tutor.'],
  ['Gagal menambahkan tutor.', 'Failed to assign tutor.'],
  ['Gagal menambahkan siswa.', 'Failed to add students.'],
  ['Belum ada soal pada ujian ini.', 'No questions in this exam yet.'],
  ['Exam ID tidak ditemukan.', 'Exam ID not found.'],
  ['Result ID tidak ditemukan.', 'Result ID not found.'],
  ['Gagal memuat hasil.', 'Failed to load result.'],
  ['Gagal terhubung ke server. Periksa koneksi internet Anda.', 'Failed to connect to server. Please check your internet connection.'],
]

const ID_TO_EN = new Map()
const EN_TO_ID = new Map()

for (const [idText, enText] of EXACT_PAIRS) {
  if (!ID_TO_EN.has(idText.toLowerCase())) {
    ID_TO_EN.set(idText.toLowerCase(), enText)
  }
  if (!EN_TO_ID.has(enText.toLowerCase())) {
    EN_TO_ID.set(enText.toLowerCase(), idText)
  }
}

// Pesan bawaan Laravel (Bahasa Inggris) -> Bahasa Indonesia
const LARAVEL_EN_TO_ID = [
  [/^The email has already been taken\.$/i, () => 'Email ini sudah terdaftar.'],
  [/^The workspace slug has already been taken\.$/i, () => 'Alamat ruang kerja (slug) ini sudah digunakan.'],
  [/^The password field confirmation does not match\.$/i, () => 'Konfirmasi kata sandi tidak cocok.'],
  [/^The password field must be at least (\d+) characters\.$/i, (m) => `Kata sandi minimal ${m[1]} karakter.`],
  [/^The file field must not be greater than 20480 kilobytes\.$/i, () => 'Ukuran berkas PDF melebihi batas maksimal 20 MB.'],
  [/^The file field must be a file of type: pdf\.$/i, () => 'Hanya berkas berformat PDF yang diperbolehkan.'],
  [/^The file failed to upload\.$/i, () => 'Ukuran berkas melebihi batas maksimal 20 MB atau gagal diunggah.'],
  [/^The POST data is too large\.$/i, () => 'Ukuran berkas yang diunggah melebihi batas maksimal 20 MB.'],
  [/^The time end field must be a date after time start\.$/i, () => 'Waktu selesai harus lebih besar dari waktu mulai.'],
  [/^Network Error$/i, () => 'Gagal terhubung ke server. Periksa koneksi internet Anda.'],
]

// Pesan bawaan Laravel -> Bahasa Inggris yang lebih ramah
const LARAVEL_EN_CLEAN = [
  [/^The file field must not be greater than 20480 kilobytes\.$/i, () => 'PDF file size exceeds the 20 MB maximum limit.'],
  [/^The file field must be a file of type: pdf\.$/i, () => 'Only PDF files are allowed.'],
  [/^The file failed to upload\.$/i, () => 'File size exceeds the 20 MB maximum limit or failed to upload.'],
  [/^The POST data is too large\.$/i, () => 'Uploaded file size exceeds the 20 MB maximum limit.'],
  [/^The time end field must be a date after time start\.$/i, () => 'End time must be later than start time.'],
]

// Pola dinamis Indonesia -> Inggris
const DYNAMIC_ID_TO_EN = [
  [
    /^Ukuran berkas PDF \((.+)\) melebihi batas maksimal 20 MB\.$/i,
    (m) => `PDF file size (${m[1]}) exceeds the 20 MB maximum limit.`,
  ],
  [
    /^Ukuran file logo \((.+)\) melebihi batas maksimal 2 MB\.$/i,
    (m) => `Logo file size (${m[1]}) exceeds the 2 MB maximum limit.`,
  ],
  [
    /^Akun (?:(?:tutor|siswa) atas nama |untuk )(.+) berhasil dibuat\.$/i,
    (m) => `Account for ${m[1]} created.`,
  ],
  [
    /^Akun (.+) berhasil (diaktifkan|dinonaktifkan)\.$/i,
    (m) => `Account ${m[1]} has been ${m[2].toLowerCase() === 'diaktifkan' ? 'activated' : 'deactivated'}.`,
  ],
  [
    /^Kata sandi untuk akun (.+) berhasil direset\.$/i,
    (m) => `Password for ${m[1]} has been reset.`,
  ],
  [
    /^Akun (.+) berhasil dihapus dari sistem\.$/i,
    (m) => `Account ${m[1]} has been deleted.`,
  ],
  [
    /^Batas maksimal pengguna untuk paket langganan Anda telah tercapai \((\d+) pengguna\)\..*$/i,
    (m) => `Maximum user limit for your subscription plan has been reached (${m[1]} users). Please upgrade your plan to add more users.`,
  ],
  [
    /^(?:Jadwal bentrok:\s*)?Tutor (.+) sudah (?:memiliki jadwal )?mengajar di (.+) \((.+)\)\.$/i,
    (m) => `Tutor ${m[1]} is already teaching in ${m[2]} (${m[3]}).`,
  ],
  [
    /^(?:Jadwal bentrok:\s*)?Tutor (.+) sudah mengajar di (.+) pada jam tersebut\.$/i,
    (m) => `Schedule conflict: Tutor ${m[1]} is already teaching in ${m[2]} at that time.`,
  ],
  [
    /^Kelas sudah ada sesi (.+) \((.+)\)\.$/i,
    (m) => `Class already has a ${m[1]} session (${m[2]}).`,
  ],
  [
    /^Jadwal bentrok:\s*Kelas (?:(.+) )?sudah memiliki (?:jadwal|sesi).*$/i,
    (m) => `Schedule conflict: Class ${m[1] ? m[1] + ' ' : ''}already has another session at that time.`,
  ],
  [
    /^Tutor (.+) berhasil ditambahkan ke kelas\.$/i,
    (m) => `Tutor ${m[1]} has been assigned to the class.`,
  ],
  [
    /^(\d+) siswa berhasil ditambahkan ke kelas(?:, (\d+) dilewati)?\.$/i,
    (m) => `${m[1]} students added to the class${m[2] ? `, ${m[2]} skipped` : ''}.`,
  ],
  [
    /^Domain email ['"]?@?([^'"]+)['"]? (?:sepertinya|tampaknya) salah ketik\. Apakah maksud Anda ['"]?@?([^'"?]+)['"]?\??'?$/i,
    (m) => `Email domain '@${m[1]}' looks like a typo. Did you mean '@${m[2]}'?`,
  ],
  [
    /^Domain email ['"]?@?([^'"]+)['"]? tidak ditemukan di internet.*$/i,
    (m) => `Email domain '@${m[1]}' could not be found or cannot receive emails. Please check your email address.`,
  ],
]

// Pola dinamis Inggris -> Indonesia
const DYNAMIC_EN_TO_ID = [
  [
    /^PDF file size \((.+)\) exceeds the 20 MB maximum limit\.$/i,
    (m) => `Ukuran berkas PDF (${m[1]}) melebihi batas maksimal 20 MB.`,
  ],
  [
    /^Logo file size \((.+)\) exceeds the 2 MB maximum limit\.$/i,
    (m) => `Ukuran file logo (${m[1]}) melebihi batas maksimal 2 MB.`,
  ],
  [
    /^Account for (.+) created\.$/i,
    (m) => `Akun untuk ${m[1]} berhasil dibuat.`,
  ],
  [
    /^Account (.+) has been (activated|deactivated)\.$/i,
    (m) => `Akun ${m[1]} berhasil ${m[2].toLowerCase() === 'activated' ? 'diaktifkan' : 'dinonaktifkan'}.`,
  ],
  [
    /^Password for (.+) has been reset\.$/i,
    (m) => `Kata sandi untuk akun ${m[1]} berhasil direset.`,
  ],
  [
    /^Account (.+) has been deleted\.$/i,
    (m) => `Akun ${m[1]} berhasil dihapus dari sistem.`,
  ],
  [
    /^Maximum user limit for your subscription plan has been reached \((\d+) users\)\..*$/i,
    (m) => `Batas maksimal pengguna untuk paket langganan Anda telah tercapai (${m[1]} pengguna). Silakan upgrade paket langganan Anda untuk menambah pengguna baru.`,
  ],
  [
    /^Tutor (.+) is already teaching in (.+) \((.+)\)\.$/i,
    (m) => `Tutor ${m[1]} sudah mengajar di ${m[2]} (${m[3]}).`,
  ],
  [
    /^Schedule conflict: Tutor (.+) is already teaching in (.+) at that time\.$/i,
    (m) => `Jadwal bentrok: Tutor ${m[1]} sudah mengajar di ${m[2]} pada jam tersebut.`,
  ],
  [
    /^Class already has a (.+) session \((.+)\)\.$/i,
    (m) => `Kelas sudah ada sesi ${m[1]} (${m[2]}).`,
  ],
  [
    /^Schedule conflict: Class (?:(.+) )?already has another session at that time\.$/i,
    (m) => `Jadwal bentrok: Kelas ${m[1] ? m[1] + ' ' : ''}sudah memiliki sesi pada jam tersebut.`,
  ],
  [
    /^Tutor (.+) has been assigned to the class\.$/i,
    (m) => `Tutor ${m[1]} berhasil ditambahkan ke kelas.`,
  ],
  [
    /^(\d+) students added to the class(?:, (\d+) skipped)?\.$/i,
    (m) => `${m[1]} siswa berhasil ditambahkan ke kelas${m[2] ? `, ${m[2]} dilewati` : ''}.`,
  ],
  [
    /^Email domain '@([^']+)' looks like a typo\. Did you mean '@([^']+)'\?$/i,
    (m) => `Domain email '@${m[1]}' sepertinya salah ketik. Apakah maksud Anda '@${m[2]}'?`,
  ],
  [
    /^Email domain '@([^']+)' could not be found.*$/i,
    (m) => `Domain email '@${m[1]}' tidak ditemukan di internet atau tidak dapat menerima email. Pastikan alamat email Anda sudah benar dan aktif.`,
  ],
]

/**
 * Menerjemahkan pesan notifikasi (error / sukses / peringatan) secara reaktif
 * sesuai bahasa aktif ('id' atau 'en').
 */
export function translateNotif(message, lang = 'id') {
  if (!message || typeof message !== 'string') return message
  const trimmed = message.trim()
  if (!trimmed) return message
  const lower = trimmed.toLowerCase()

  if (lang === 'en') {
    if (ID_TO_EN.has(lower)) return ID_TO_EN.get(lower)
    for (const [regex, replacer] of LARAVEL_EN_CLEAN) {
      const match = trimmed.match(regex)
      if (match) return replacer(match)
    }
    for (const [regex, replacer] of DYNAMIC_ID_TO_EN) {
      const match = trimmed.match(regex)
      if (match) return replacer(match)
    }
    return trimmed
  }

  // lang === 'id'
  if (EN_TO_ID.has(lower)) return EN_TO_ID.get(lower)
  for (const [regex, replacer] of LARAVEL_EN_TO_ID) {
    const match = trimmed.match(regex)
    if (match) return replacer(match)
  }
  for (const [regex, replacer] of DYNAMIC_EN_TO_ID) {
    const match = trimmed.match(regex)
    if (match) return replacer(match)
  }
  return trimmed
}

/**
 * Mengekstrak pesan error dari objek Axios error dengan penanganan khusus HTTP 413 (Payload Too Large).
 */
export function extractApiError(err, fallbackId = 'Terjadi kesalahan.', isFileUpload = false) {
  if (err?.response?.status === 413) {
    return 'Ukuran berkas yang diunggah melebihi batas maksimal 20 MB.'
  }
  const data = err?.response?.data
  if (data?.errors && typeof data.errors === 'object') {
    const firstKey = Object.keys(data.errors)[0]
    if (firstKey && Array.isArray(data.errors[firstKey]) && data.errors[firstKey][0]) {
      return data.errors[firstKey][0]
    }
  }
  if (typeof data?.message === 'string' && data.message.trim()) {
    return data.message.trim()
  }
  // Jika request upload file terputus karena batas ukuran payload server/gateway (CORS / Network Error tanpa response)
  if (isFileUpload && !err?.response && err?.message === 'Network Error') {
    return 'Ukuran berkas melebihi batas maksimal 20 MB atau gagal diunggah.'
  }
  if (typeof err?.message === 'string' && err.message.trim()) {
    return err.message.trim()
  }
  return fallbackId
}
