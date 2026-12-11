import { useEffect, useState } from 'react'
import Shell from '@/components/Shell'
import Brand from '@/components/Brand'

function Snippet({ id, code }: { id: string; code: string }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
    } catch {}
    setCopied(true)
    setTimeout(() => setCopied(false), 1400)
  }
  return (
    <div className="codewrap">
      <button className="copy" onClick={copy}>{copied ? 'tersalin ✓' : 'copy'}</button>
      <pre className="code" id={id}>{code}</pre>
    </div>
  )
}

export default function Docs() {
  const [base, setBase] = useState('')
  useEffect(() => setBase(window.location.origin), [])

  const API = base + '/api'

  const curl = `# 1) minta magic link
curl -X POST ${API}/send-link \\
  -H "Content-Type: application/json" \\
  -d '{"email":"user@gmail.com"}'

# 2) setelah user kirim tautan dari email, verifikasi
curl -X POST ${API}/verify-link \\
  -H "Content-Type: application/json" \\
  -d '{"email":"user@gmail.com","magicLink":"https://alight-creative.firebaseapp.com/__/auth/links?oobCode=..."}'`

  const node = `const BASE = "${API}";

async function api(path, body) {
  const r = await fetch(BASE + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.success === false) throw new Error(j.message || ("http " + r.status));
  return j;
}

// 1) kirim link ke email user
await api("/send-link", { email: "user@gmail.com" });

// 2) user balas tautan dari email -> aktifkan
const hasil = await api("/verify-link", {
  email: "user@gmail.com",
  magicLink: "https://...oobCode=..."
});
console.log(hasil.data.status, hasil.data.validUntil); // ACTIVE 30 November 2027`

  const bot = `// bot WhatsApp (baileys) — alur 2 langkah
// 1) user: .am user@gmail.com   -> bot minta link
// 2) user: kirim tautan dari email -> bot verifikasi
import axios from "axios";

const AM = axios.create({ baseURL: process.env.AM_BASE + "/api" });
const sesi = new Map(); // jid -> email yang sedang diproses

async function handler(jid, teks) {
  if (teks.startsWith(".am ")) {
    const email = teks.slice(4).trim();
    const { data } = await AM.post("/send-link", { email });
    if (!data.success) return "gagal: " + data.message;
    sesi.set(jid, email);
    return "link sudah dikirim ke " + email + ".\\ncopy tautan dari email, kirim ke sini.";
  }

  if (teks.includes("oobCode=") && sesi.has(jid)) {
    const email = sesi.get(jid);
    const { data } = await AM.post("/verify-link", { email, magicLink: teks.trim() });
    if (!data.success) return "gagal: " + data.message;
    sesi.delete(jid);
    return data.data.status === "ACTIVE"
      ? "premium aktif sampai " + data.data.validUntil
      : "login berhasil, tapi premium belum aktif. coba kirim link baru.";
  }
}`

  const py = `import requests

BASE = "${API}"
H = {"Content-Type": "application/json"}

def send_link(email):
    r = requests.post(BASE + "/send-link", headers=H, json={"email": email}, timeout=30)
    r.raise_for_status()
    return r.json()

def verify_link(email, magic_link):
    r = requests.post(BASE + "/verify-link", headers=H,
                      json={"email": email, "magicLink": magic_link}, timeout=60)
    r.raise_for_status()
    return r.json()

print(send_link("user@gmail.com"))
# print(verify_link("user@gmail.com", "https://...oobCode=..."))`

  const php = `<?php
$base = "${API}";

function am_post($path, $payload) {
  global $base;
  $ch = curl_init($base . $path);
  curl_setopt_array($ch, [
    CURLOPT_POST => true,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_HTTPHEADER => ["Content-Type: application/json"],
    CURLOPT_POSTFIELDS => json_encode($payload),
    CURLOPT_TIMEOUT => 60
  ]);
  $out = curl_exec($ch);
  $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
  curl_close($ch);
  $json = json_decode($out, true);
  if ($code >= 400 || ($json["success"] ?? true) === false) throw new Exception($json["message"] ?? "http " . $code);
  return $json;
}

am_post("/send-link", ["email" => "user@gmail.com"]);
// am_post("/verify-link", ["email" => "user@gmail.com", "magicLink" => "https://..."]);`

  const res = `{
  "success": true,
  "message": "verifikasi berhasil, premium aktif.",
  "data": {
    "status": "ACTIVE",              // ACTIVE | INACTIVE
    "membershipStatus": "PREMIUM_ACTIVE",
    "email": "user@gmail.com",
    "uid": "xxxxxxxxxxxxxxxxxxxx",
    "orderId": "zavedya-a1b2c3d4e5f6",
    "validUntil": "30 November 2027",// masa aktif (tampilkan ke user)
    "idToken": "eyJhbGciOi…",        // token sesi Alight
    "stats": { "total": 128, "today": 4, "month": 61 }
  }
}`

  return (
    <Shell
      variant="docs"
      meta={{
        title: 'Docs & API — am activate by zavedya',
        description:
          'Dokumentasi integrasi API panel aktivasi Alight Motion Premium: endpoint publik, contoh kode (curl, node, python, php, bot WhatsApp), batas request, dan catatan. Tanpa API key.',
        ogImage: '/og-docs.png',
        ogAlt: 'am activate — dokumentasi API & integrasi',
        twitterDescription: 'Endpoint publik & contoh kode siap tempel. Tanpa API key.'
      }}
    >
      <header className="top">
        <div className="bar">
          <Brand href="/" label="docs" />
          <nav>
            <a href="#mulai">Mulai</a>
            <a href="#endpoint">Endpoint</a>
            <a href="#contoh">Contoh</a>
            <a href="#limit">Limit</a>
            <a href="/">Panel →</a>
          </nav>
        </div>
      </header>

      <div className="wrap docs">
        <span className="eyebrow">dokumentasi · integrasi api</span>
        <h1>API &amp; <span className="r">Integrasi</span></h1>
        <p className="lead">
          Integrasi ke bot WhatsApp, website, atau aplikasi sendiri — cukup panggil HTTP API-nya.{' '}
          <b>Tanpa API key, tanpa login</b>: endpoint-nya publik. Base URL:
        </p>
        <p className="mono" style={{ marginTop: 8 }}><b>{base ? API : 'https://…'}</b></p>

        <section className="sect" id="mulai">
          <span className="eyebrow ink">00 · quickstart</span>
          <h2 style={{ marginTop: 12 }}>Dua panggilan</h2>
          <div className="steps3">
            <div><b>01</b><p><code>POST /api/send-link</code> dengan <code>{'{"email":"user@gmail.com"}'}</code> → magic link dikirim ke email user.</p></div>
            <div><b>02</b><p>User buka email, copy tautannya, kirim balik ke bot/app kamu.</p></div>
            <div><b>03</b><p><code>POST /api/verify-link</code> dengan email + tautan → premium aktif.</p></div>
          </div>
          <div className="note"><b>Tanpa API key:</b> semua endpoint di sini publik — tidak ada header auth, tidak ada kredensial yang perlu disimpan. Cukup base URL.</div>
        </section>

        <section className="sect" id="endpoint">
          <span className="eyebrow ink">01 · endpoint</span>
          <h2 style={{ marginTop: 12 }}>Daftar endpoint</h2>
          <table>
            <tbody>
              <tr><th>Endpoint</th><th>Body</th><th>Kegunaan</th></tr>
              <tr>
                <td><span className="meth post">POST</span> <code>/api/send-link</code></td>
                <td className="mono">{'{"email":"user@gmail.com"}'}</td>
                <td>Kirim magic link ke email user. User buka email, copy tautannya, kirim balik ke bot/app kamu.</td>
              </tr>
              <tr>
                <td><span className="meth post">POST</span> <code>/api/verify-link</code></td>
                <td className="mono">{'{"email":"user@gmail.com","magicLink":"https://…"}'}</td>
                <td>Verifikasi tautan + aktifkan premium. Ini yang mencatat aktivasi ke ledger.</td>
              </tr>
              <tr>
                <td><span className="meth get">GET</span> <code>/api/stats</code></td>
                <td className="mono">—</td>
                <td>Statistik aktivasi (total / hari ini / bulan ini). Tidak makan kuota.</td>
              </tr>
              <tr>
                <td><span className="meth get">GET</span> <code>/api/status</code></td>
                <td className="mono">—</td>
                <td>Healthcheck server. Cocok buat monitor uptime.</td>
              </tr>
            </tbody>
          </table>
          <div className="note">
            <b>Kuota email:</b> Pengiriman email pakai layanan gratis yang kuotanya <b>terbatas dan dipakai bareng</b>{' '}
            banyak panel lain — jadi bisa habis sebelum siang. Kalau kena, balasannya{' '}
            <code>{'{"success":false,"message":"Server sedang penuh. Coba lagi nanti ya.","code":"SERVER_FULL"}'}</code>.
          </div>
        </section>

        <section className="sect" id="contoh">
          <span className="eyebrow">02 · contoh</span>
          <h2 style={{ marginTop: 12 }}>Alur &amp; kode</h2>
          <p className="lead">
            Alurnya selalu sama: <b>request link</b> → user ambil tautan dari email → <b>verifikasi tautan</b>. Bot/app kamu cuma perlu dua panggilan itu.
          </p>

          <h3>1 · curl</h3>
          <Snippet id="s-curl" code={curl} />

          <h3>2 · node / javascript</h3>
          <Snippet id="s-node" code={node} />

          <h3>3 · bot whatsapp (baileys) — handler pesan</h3>
          <Snippet id="s-bot" code={bot} />

          <h3>4 · python</h3>
          <Snippet id="s-py" code={py} />

          <h3>5 · php</h3>
          <Snippet id="s-php" code={php} />

          <h3>Bentuk balasan verify-link</h3>
          <Snippet id="s-res" code={res} />
        </section>

        <section className="sect" id="limit">
          <span className="eyebrow ink">03 · batas &amp; catatan</span>
          <h2 style={{ marginTop: 12 }}>Batas &amp; catatan</h2>
          <table>
            <tbody>
              <tr><th>Batas</th><th>Nilai</th></tr>
              <tr><td>Autentikasi</td><td><b>tidak ada</b> — endpoint publik, tanpa API key</td></tr>
              <tr><td>Kuota email magic link</td><td><b>terbatas</b> (pakai layanan gratis, dipakai bareng semua panel) — di luar kendali panel ini</td></tr>
              <tr><td>HTTPS</td><td>wajib (semua URL di sini sudah HTTPS)</td></tr>
            </tbody>
          </table>
          <div className="grid2">
            <div className="card">
              <h4>Praktik aman</h4>
              <ul className="tick">
                <li>Panggil API dari server bot/app kamu, bukan dari frontend publik.</li>
                <li>Simpan email user di sesi bot (map jid → email) sampai tautannya balik.</li>
                <li>Tampilkan <code>data.validUntil</code> ke user sebagai masa aktif.</li>
              </ul>
            </div>
            <div className="card">
              <h4>Jangan</h4>
              <ul className="tick x">
                <li>Jangan spam kirim link — kuota email terbatas &amp; dipakai bareng semua orang.</li>
                <li>Jangan pakai untuk aktivasi massal / akun orang lain.</li>
              </ul>
            </div>
          </div>
        </section>

        <section className="sect" id="error">
          <span className="eyebrow">04 · referensi</span>
          <h2 style={{ marginTop: 12 }}>Status &amp; error</h2>
          <table>
            <tbody>
              <tr><th>Status</th><th>Kode</th><th>Artinya</th></tr>
              <tr><td>200</td><td className="mono">—</td><td>Berhasil. Cek field <code>success: true</code>.</td></tr>
              <tr><td>400</td><td className="mono">—</td><td>Input tidak lengkap / email tidak valid / magic link salah atau kadaluarsa. Baca <code>message</code>.</td></tr>
              <tr><td>400</td><td className="mono">SERVER_FULL</td><td>Kuota email Firebase habis. Coba lagi nanti / besok.</td></tr>
              <tr><td>400</td><td className="mono">INVALID_OOB_CODE / EXPIRED_OOB_CODE</td><td>Tautan salah atau sudah kadaluarsa — minta link baru.</td></tr>
              <tr><td>500</td><td className="mono">—</td><td>Error di server. Coba lagi.</td></tr>
            </tbody>
          </table>
          <div className="note">
            <b>Tips:</b> selalu cek status code sebelum membaca <code>data</code>. Kalau <code>data.status</code> bernilai{' '}
            <code>INACTIVE</code>, login ke email berhasil tetapi premium gagal aktif — biasanya tautan sudah dipakai atau kadaluarsa.
          </div>
        </section>

        <footer className="btm">
          <span>unofficial · reverse engineered · use at your own risk</span>
          <span><b>zavedya</b> · docs</span>
        </footer>
      </div>
    </Shell>
  )
}
