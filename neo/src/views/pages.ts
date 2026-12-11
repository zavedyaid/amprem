import { esc, fmt } from '../common/html';
import { document } from './chrome';
import { StatsView } from './home';

const badge = (n: string, label: string) => `<div class="badge-sec"><i>${esc(n)}</i>${esc(label)}</div>`;

export function guideView(): string {
  const body = `
  <div class="sec">
    ${badge('panduan', 'pemakaian panel')}
    <h1>Panduan singkat</h1>
    <p class="lead">Ikuti urutannya. Kalau satu langkah gagal, kembali ke langkah sebelumnya — tidak ada batas jumlah percobaan harian.</p>
    <div class="cta">
      <a class="btn" href="/#form">Buka formulir</a>
      <a class="btn ghost" href="/status">Lihat status layanan</a>
    </div>
  </div>

  <div class="sec">
    ${badge('01', 'langkah kirim tautan')}
    <h2>Minta tautan masuk</h2>
    <div class="flow">
      <div class="step"><b>1</b><div><h3>Tulis email</h3><p>Masukkan email aktif di kolom pertama, lalu tekan <b>Kirim tautan</b>.</p></div></div>
      <div class="step"><b>2</b><div><h3>Tunggu konfirmasi</h3><p>Kalau emailnya diterima, akan muncul pesan hijau dan kolom kedua terbuka otomatis.</p></div></div>
      <div class="step"><b>3</b><div><h3>Cek inbox</h3><p>Balasan biasanya datang di bawah 1 menit. Periksa juga folder spam/promosi.</p></div></div>
    </div>
  </div>

  <div class="sec">
    ${badge('02', 'langkah verifikasi')}
    <h2>Tempel dan aktifkan</h2>
    <div class="flow">
      <div class="step"><b>1</b><div><h3>Salin seluruh tautan</h3><p>Bukan hanya kodenya — salin penuh mulai dari <b>https://</b> sampai akhir.</p></div></div>
      <div class="step"><b>2</b><div><h3>Tempel di kolom kedua</h3><p>Klik tombol <b>Verifikasi &amp; aktifkan</b>, lalu tunggu proses selesai.</p></div></div>
      <div class="step"><b>3</b><div><h3>Baca hasilnya</h3><p>Panel hasil menampilkan email, uid, nomor order, dan tanggal masa aktif kamu.</p></div></div>
    </div>
  </div>

  <div class="sec">
    ${badge('03', 'kalau gagal')}
    <h2>Penyebab umum dan solusinya</h2>
    <div class="grid2 stretch" style="margin-top:14px">
      <div class="mini"><div class="n">TAUTAN MATI</div><h3>Sudah pernah dipakai</h3><p>Satu tautan hanya untuk sekali verifikasi. Minta tautan baru dari langkah pertama.</p></div>
      <div class="mini"><div class="n">KEDALUWARSA</div><h3>Terlalu lama dibiarkan</h3><p>Kalau tautan lebih dari beberapa jam, kirim ulang dan pakai yang paling baru.</p></div>
      <div class="mini"><div class="n">EMAIL BEDA</div><h3>Kolom email tidak cocok</h3><p>Email di form harus sama dengan email penerima tautan. Ganti kalau keliru tulis.</p></div>
      <div class="mini"><div class="n">KONEKSI</div><h3>Server tidak terjangkau</h3><p>Cek status layanan dulu. Kalau online tapi tetap gagal, coba beberapa menit lagi.</p></div>
    </div>
  </div>

  <div class="sec">
    ${badge('04', 'catatan')}
    <h2>Yang perlu kamu tahu</h2>
    <div class="flow">
      <div class="step"><b>a</b><div><h3>Panel ini tidak resmi</h3><p>Bukan produk Alight Creative. Pakai dengan sadar risikonya masing-masing.</p></div></div>
      <div class="step"><b>b</b><div><h3>Tanpa password</h3><p>Kami tidak pernah menanyakan password, OTP, atau kode pemulihan akun.</p></div></div>
      <div class="step"><b>c</b><div><h3>Catatan aktivitas</h3><p>Hanya email, uid, order, dan waktu aktivasi sukses yang dicatat untuk keperluan rekap.</p></div></div>
    </div>
  </div>`;

  return document({ title: 'Panduan — Zavedya Panel', active: 'panduan', body });
}

export interface LedgerRow {
  ts: string;
  email?: string | null;
  uid?: string | null;
  order?: string | null;
}

export function statusView(s: StatsView, recent: LedgerRow[]): string {
  const rows = recent.length
    ? recent
        .map((r) => {
          const d = new Date(r.ts);
          const waktu = isNaN(d.getTime())
            ? r.ts
            : `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
          const email = String(r.email || '');
          const masked = email.includes('@')
            ? `${email.slice(0, 2)}${'•'.repeat(Math.max(2, email.split('@')[0].length - 2))}@${email.split('@')[1]}`
            : email || '-';
          return `<div class="kv"><b>${esc(waktu)}</b><span>${esc(masked)} · ${esc(r.order || '-')}</span></div>`;
        })
        .join('\n')
    : '<div class="kv"><b>belum ada</b><span>belum ada aktivasi tercatat</span></div>';

  const body = `
  <div class="sec">
    ${badge('status', 'kondisi layanan')}
    <h1>Status panel</h1>
    <p class="lead">Halaman ini membaca data langsung dari server: jumlah aktivasi yang tercatat, waktu server, dan aktivitas terakhir.</p>
  </div>

  <div class="sec">
    ${badge('01', 'ringkasan')}
    <div class="card stats">
      <div>
        <div class="lbl">Total aktivasi</div>
        <div class="num hi" id="st-total">${esc(fmt(s.total))}</div>
        <div class="note">dari log aktivasi</div>
      </div>
      <div>
        <div class="lbl">Hari ini</div>
        <div class="num" id="st-today">${esc(fmt(s.today))}</div>
        <div class="note">sejak 00:00</div>
      </div>
      <div>
        <div class="lbl">Bulan ini</div>
        <div class="num" id="st-month">${esc(fmt(s.month))}</div>
        <div class="note" id="st-month-name">${esc(s.monthName)}</div>
      </div>
    </div>
    <div class="card" style="margin-top:12px">
      <div class="kv"><b>layanan</b><span><span class="dot" id="srv-dot"></span> <span id="srv-txt">menghubungkan…</span></span></div>
      <div class="kv"><b>runtime</b><span>nestjs · port 3400</span></div>
      <div class="kv"><b>waktu server</b><span>${esc(new Date().toISOString())}</span></div>
    </div>
  </div>

  <div class="sec">
    ${badge('02', 'aktivasi terakhir')}
    <h2>10 catatan terbaru</h2>
    <p class="sub">Email disamarkan sebagian. Data lain tidak ditampilkan di halaman publik.</p>
    <div class="card" style="margin-top:14px">
      ${rows}
    </div>
  </div>`;

  return document({ title: 'Status layanan — Zavedya Panel', active: 'status', body, script: true });
}
