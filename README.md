<div align="center">

# ⚡ AM Premium Activate

**aktivator premium Alight Motion — unofficial**

*rebuild dari 0 · by ZaveDyaID · tanpa iklan · tanpa tracking*

**site:** [am.zavedya.id](https://am.zavedya.id) · **api docs:** [am.zavedya.id/docs](https://am.zavedya.id/docs)

<img src="https://img.shields.io/badge/unofficial-yes-orange" alt="">
<img src="https://img.shields.io/badge/rebuild-dari%200-brightgreen" alt="">
<img src="https://img.shields.io/badge/node-18%2B-green" alt="">

<a href="https://whatsapp.com/channel/0029Vb6hVYK8V0tkiz4bKs0N"><img src="https://img.shields.io/badge/Join%20Channel%20Neo-25D366?logo=whatsapp&logoColor=white" alt="Join Channel Neo"></a>

</div>

> ⚠️ **Peringatan** — ini bukan produk resmi Alight Creative. Seluruh kode ditulis ulang **dari 0 oleh ZaveDyaID**, hasil riset independen (bukan fork, bukan copas). Semua merek dagang milik pemiliknya. Pakai dengan risiko sendiri.

---

## isi repo

| path | isinya |
|---|---|
| `am.js` | CLI aktivator (mode terminal) |
| `server.js` | panel web Express (aktivasi + halaman publik) |
| `app/` | route API: aktivasi, akun, v1 (bot), security |
| `lib/` | auth, users, quota, rate limit, security |
| `public/` | halaman web: aktivasi, akun, docs |

## fitur

| fitur | keterangan |
|---|---|
| magic link login | masuk cuma pakai email — tanpa password, tanpa google |
| premium auto-aktif | langsung nempel ke akun setelah link diverifikasi |
| relink | aktivasi ulang dari sesi tersimpan, tanpa email baru |
| CLI + web | dua mode, pilih sesuai selera |
| akun & API key | panel terkunci; API key buat bot / integrasi |
| stealth header | request nyamar sebagai app android asli |

## jalankan

### mode CLI
```
node am.js
```
menu: `1` kirim link · `2` verifikasi link · `3` relink · `4` lihat sesi.

### mode web
```bash
npm install
node server.js
```
buka `http://localhost:3300`, ikuti 3 langkah.

## endpoint API

buat bot / aplikasi (butuh API key dari halaman **/akun**):

| method | path | fungsi |
|---|---|---|
| `POST` | `/api/v1/send-link` | kirim magic link ke email |
| `POST` | `/api/v1/verify-link` | verifikasi + aktifkan premium |
| `GET` | `/api/v1/stats` | statistik aktivasi |

```bash
curl -X POST https://<host>/api/v1/send-link \
  -H "X-API-Key: ***" \
  -H "Content-Type: application/json" \
  -d '{"email":"user@gmail.com"}'
```

batas: **5 req / 10 menit per key**, kuota **1 aktivasi / akun / hari** (relink bebas kuota). Dokumentasi lengkap: **/docs**.

## relink (tanpa email)

Kuota email magic link Firebase cuma **5/hari per project** dan dipakai bareng panel lain — kalau habis, pakai sesi tersimpan:

```
POST /api/relink        (wajib login panel)
{ "refreshToken": "<refresh token sesi Alight>" }
```

## keamanan

Panel wajib login, rate limit per IP & per key, kuota harian, IP gagal berulang diblokir sementara, path/UA scanner ditolak, API key dibanding constant-time.

---

<div align="center">

**by ZaveDyaID** — riset independen, tidak berafiliasi dengan Alight Creative / Google.
penyalahgunaan (akun orang lain, massal, komersial) bukan tanggung jawab pembuat.

</div>
