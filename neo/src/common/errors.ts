// Pesan error ramah untuk pengguna (bahasa Indonesia, santai tapi jelas).
export function pesanRamah(err: unknown): string {
  const s = typeof err === 'string' ? err : String((err as any)?.message || err || '');
  if (!s) return 'Ada gangguan di proses verifikasi. Coba lagi.';

  const map: Array<[RegExp, string]> = [
    [/INVALID_OOB_CODE/i, 'Tautan sudah tidak berlaku atau pernah dipakai. Minta tautan baru.'],
    [/EXPIRED_OOB_CODE/i, 'Tautan sudah kedaluwarsa. Kirim ulang dari langkah pertama.'],
    [/INVALID_EMAIL/i, 'Format emailnya belum benar.'],
    [/EMAIL_NOT_FOUND/i, 'Email ini belum pernah minta tautan. Mulai dari langkah kirim tautan.'],
    [/USER_DISABLED/i, 'Akun ini dinonaktifkan.'],
    [/TOO_MANY_ATTEMPTS_TRY_LATER/i, 'Terlalu sering mencoba. Tunggu beberapa menit lalu ulangi.'],
    [/API_KEY_INVALID|API key not valid/i, 'Kunci layanan tidak valid. Hubungi admin panel.'],
    [/code gak ada/i, 'Tautan tidak dikenali. Tempel seluruh URL dari email, bukan potongannya.'],
    [/ENOTFOUND|EAI_AGAIN|timeout|ECONNRESET|ETIMEDOUT/i, 'Koneksi ke server autentikasi terputus. Coba beberapa saat lagi.']
  ];

  for (const [re, msg] of map) if (re.test(s)) return msg;
  return s.length > 300 ? s.slice(0, 300) : s;
}
