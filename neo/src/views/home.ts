import { esc, fmt } from '../common/html';
import { document } from './chrome';

export interface StatsView {
  total: number;
  today: number;
  month: number;
  monthName: string;
}

const badge = (n: string, label: string) => `<div class="badge-sec"><i>${esc(n)}</i>${esc(label)}</div>`;

function statsCard(s: StatsView): string {
  return `
  <div class="card stats">
    <div>
      <div class="lbl">Total aktivasi</div>
      <div class="num hi" id="st-total">${esc(fmt(s.total))}</div>
      <div class="note">dihitung dari log asli</div>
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
  </div>`;
}

const faqs: Array<[string, string]> = [
  [
    'Panel ini gunanya buat apa?',
    'Membantu kamu mengaktifkan status premium Alight Motion lewat tautan verifikasi yang dikirim ke email. Semua prosesnya ada di halaman ini: isi email, ambil tautan, lalu verifikasi.'
  ],
  [
    'Bayar berapa?',
    'Tidak bayar sama sekali. Panel ini dibuat untuk belajar dan dipakai apa adanya — jangan diperjualbelikan.'
  ],
  [
    'Butuh kemampuan teknis?',
    'Tidak. Cuma butuh email aktif dan browser biasa. Kalau ada istilah membingungkan, buka halaman panduan.'
  ],
  [
    'Tautan dari email nggak masuk',
    'Tunggu 1–2 menit lalu periksa folder spam/promosi. Kalau tetap kosong, kirim ulang tautan baru dari form di atas — tautan lama otomatis dianggap tidak berlaku.'
  ],
  [
    'Data akun saya disimpan?',
    'Yang dicatat hanya email, uid, nomor order, dan waktu aktivasi berhasil — tanpa password, tanpa token. Kamu bisa lihat rekapnya di halaman status.'
  ]
];

export function homeView(s: StatsView): string {
  const body = `
  <div class="sec">
    ${badge('01', 'gratis · tanpa password')}
    <h1>Aktifkan Alight Motion Premium tanpa ribet</h1>
    <p class="lead">Isi email aktif, ambil tautan verifikasi dari inbox, lalu konfirmasi di halaman ini. Tidak ada password, tidak ada aplikasi tambahan, dan tidak perlu paham coding.</p>
    <p class="byline">Dikelola oleh Zavedya · versi panel 1.0.0</p>
    <div class="cta">
      <a class="btn" href="#form">Mulai sekarang</a>
      <a class="btn ghost" href="/panduan">Cara pakainya</a>
    </div>
    <div class="statusline">
      <span class="dot" id="srv-dot"></span>
      <span id="srv-txt">menghubungkan…</span>
      <span>·</span>
      <a href="/status" style="color:inherit">status &amp; rekap aktivasi →</a>
    </div>
    ${statsCard(s)}
  </div>

  <div class="sec" id="form">
    ${badge('02', 'formulir aktivasi')}
    <h2>Dua langkah, selesai</h2>
    <p class="sub">Kamu bisa berhenti di langkah mana pun — email tidak akan tersimpan kalau aktivasi gagal.</p>

    <div class="card" style="margin-top:14px">
      <div class="row" style="margin-top:0">
        <div class="grow field">
          <label for="f-email">email kamu</label>
          <input id="f-email" type="email" inputmode="email" autocomplete="email" placeholder="nama@email.com">
        </div>
      </div>
      <div class="row" style="margin-top:10px">
        <button class="btn" id="b-send">Kirim tautan</button>
      </div>
      <p class="hint">Tautan berlaku sekali pakai dan hanya bisa dipakai untuk email di atas.</p>
      <div class="msg" id="m-send"></div>

      <div id="p-link" class="hide" style="margin-top:18px;padding-top:18px;border-top:1px solid var(--line)">
        <div class="field">
          <label for="f-link">tautan dari email</label>
          <textarea id="f-link" placeholder="tempel seluruh URL dari email di sini"></textarea>
        </div>
        <div class="row">
          <button class="btn" id="b-verify">Verifikasi &amp; aktifkan</button>
        </div>
        <div class="msg" id="m-link"></div>
      </div>
    </div>

    <div class="card hide" id="p-result">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px">
        <h3>Hasil verifikasi</h3>
        <span class="chip" id="r-status">memproses</span>
      </div>
      <div class="kv"><b>email</b><span id="r-email">-</span></div>
      <div class="kv"><b>uid</b><span id="r-uid">-</span></div>
      <div class="kv"><b>order</b><span id="r-order">-</span></div>
      <div class="kv"><b>masa aktif</b><span id="r-until">-</span></div>
      <div class="kv hide" id="r-panel-row"><b id="r-panel-lbl">perkiraan panel</b><span id="r-panel">-</span></div>
      <div style="margin-top:12px">
        <label>token akses</label>
        <div class="tok" id="r-tok">-</div>
        <div class="row">
          <button class="btn ghost mini" id="b-copy">salin token</button>
          <a class="btn ghost mini" href="/#form">aktivasi lain</a>
        </div>
      </div>
      <details class="faq" style="margin-top:14px">
        <summary><i>log</i><span class="q">detail respons server</span><em>+</em></summary>
        <div class="a" style="padding:0 16px 16px"><div class="tok" id="r-raw">-</div></div>
      </details>
    </div>
  </div>

  <div class="sec">
    ${badge('03', 'yang disiapkan')}
    <h2>Empat hal kecil ini saja</h2>
    <p class="sub">Supaya prosesnya lancar dari awal sampai selesai, siapkan dulu:</p>
    <div class="grid4" style="margin-top:14px">
      <div class="mini"><div class="n">01</div><h3>Email aktif</h3><p>Yang bisa dibuka sekarang juga, bukan email lama yang sudah tidak dipakai.</p></div>
      <div class="mini"><div class="n">02</div><h3>Akses inbox</h3><p>Termasuk folder spam dan promosi, karena tautan kadang masuk ke sana.</p></div>
      <div class="mini"><div class="n">03</div><h3>Browser modern</h3><p>Chrome, Safari, Edge, atau Firefox versi terbaru di HP maupun laptop.</p></div>
      <div class="mini"><div class="n">04</div><h3>Koneksi stabil</h3><p>Verifikasi butuh koneksi ke server, jadi jangan putus di tengah proses.</p></div>
    </div>
  </div>

  <div class="sec">
    ${badge('04', 'tanya jawab')}
    <h2>Pertanyaan yang sering muncul</h2>
    <p class="sub">Kalau masih bingung setelah baca bagian ini, buka halaman panduan untuk langkah lebih detail.</p>
    <div style="margin-top:14px">
      ${faqs
        .map(
          ([q, a], i) =>
            `<details class="faq"><summary><i>${String(i + 1).padStart(2, '0')}</i><span class="q">${esc(q)}</span><em>+</em></summary><div class="a">${esc(a)}</div></details>`
        )
        .join('\n      ')}
    </div>
  </div>

  <div class="sec">
    ${badge('05', 'setelah aktif')}
    <h2>Langkah sesudahnya</h2>
    <p class="sub">Setelah halaman ini menampilkan status premium aktif, lanjutkan di HP kamu:</p>
    <div class="flow">
      <div class="step"><b>1</b><div><h3>Pakai email yang sama</h3><p>Masuk ke aplikasi dengan email yang barusan kamu verifikasi, bukan email lain.</p></div></div>
      <div class="step"><b>2</b><div><h3>Buka Alight Motion</h3><p>Tutup aplikasi kalau sedang terbuka, lalu buka ulang supaya sesi terbaru terbaca.</p></div></div>
      <div class="step"><b>3</b><div><h3>Login ke akun</h3><p>Pilih metode masuk memakai email/akun yang sesuai dengan langkah sebelumnya.</p></div></div>
      <div class="step"><b>4</b><div><h3>Cek status membership</h3><p>Lihat bagian profil di aplikasi. Kalau belum berubah, tunggu sebentar lalu cek lagi.</p></div></div>
    </div>
    <div class="notice">
      <span>🔒</span>
      <div>
        <b>Tidak pernah ada permintaan password</b>
        <p>Panel ini hanya butuh email dan tautan verifikasi. Siapa pun yang meminta password, kode OTP, atau token kamu bukan bagian dari layanan ini.</p>
      </div>
    </div>
  </div>`;

  return document({ title: 'Zavedya Panel — aktivasi premium Alight Motion', active: 'beranda', body, script: true });
}
