<div align="center">

# ⚡ AM Premium Activate

### aktivator premium Alight Motion — unofficial

`rebuild dari 0` · `by ZaveDyaID` · `no ads` · `no tracking`

<br>

[![site](https://img.shields.io/badge/site-am.zavedya.id-7c3aed?style=for-the-badge)](https://am.zavedya.id)
[![docs](https://img.shields.io/badge/docs-%2Fdocs-2563eb?style=for-the-badge)](https://am.zavedya.id/docs)
[![next](https://img.shields.io/badge/next.js-16-black?style=for-the-badge&logo=nextdotjs)](https://nextjs.org)
[![react](https://img.shields.io/badge/react-19-61dafb?style=for-the-badge&logo=react)](https://react.dev)
[![node](https://img.shields.io/badge/node-18%2B-16a34a?style=for-the-badge&logo=nodedotjs)](https://nodejs.org)

<br>

![unofficial](https://img.shields.io/badge/status-unofficial-orange)
![from scratch](https://img.shields.io/badge/from%20scratch-yes-brightgreen)
![no ads](https://img.shields.io/badge/ads-none-lightgrey)
![no tracking](https://img.shields.io/badge/tracking-none-lightgrey)

<br>

<a href="https://whatsapp.com/channel/0029Vb6hVYK8V0tkiz4bKs0N"><img src="https://img.shields.io/badge/Join%20Channel%20Neo-25D366?style=for-the-badge&logo=whatsapp&logoColor=white" alt="Join Channel Neo"></a>

</div>

<br>

> ### ⚠️ Peringatan
> Ini **bukan produk resmi Alight Creative**. Seluruh kode ditulis **dari 0 oleh ZaveDyaID** — hasil riset independen, bukan fork, bukan copas. Semua merek dagang milik pemiliknya. Pakai dengan risiko sendiri.

---

## 🧱 Stack

Website panel-nya **React + Next.js**, jalan di atas **Node.js** murni (`node:http`) sebagai custom server:

| lapisan | teknologi |
|---|---|
| framework | Next.js 16 (pages router) |
| UI | React 19 + TypeScript |
| server | Node.js `http` murni + Next request handler (`server.js`) |
| styling | CSS global, tanpa framework UI |

Tidak ada file HTML statis: semua halaman di `pages/*.tsx`, semua API di `pages/api/*.js`.

```
am/
├── server.js              # custom server: node http + next handler
├── pages/
│   ├── index.tsx          # panel aktivasi
│   ├── docs.tsx           # dokumentasi API
│   └── api/               # semua endpoint API (send-link, verify-link, stats, ...)
├── components/            # komponen React
├── lib/                   # logika bersama (auth, stats, expiry, ...)
├── public/                # ikon & gambar statis
├── am.js                  # CLI
└── neo/                   # panel NestJS terpisah (neo.zavedya.id)
```

---

## 🎯 Fitur

- 📧 **Magic link login** — masuk cuma pakai email, tanpa password, tanpa Google
- ✅ **Premium auto-aktif** — langsung nempel ke akun setelah link diverifikasi
- 🔁 **Relink** — aktivasi ulang dari sesi tersimpan, tanpa email baru
- 🖥️ **CLI + Web** — dua mode, pilih sesuai selera
- 🔑 **Akun & API key** — panel terkunci, tapi API key tersedia buat bot / integrasi
- 🥷 **Stealth header** — request nyamar sebagai app Android asli

---

## ⚡ Quick Start

<details open>
<summary><b>🖥️ Mode CLI</b></summary>

```bash
node am.js
```

| menu | aksi |
|:---:|---|
| `1` | kirim magic link ke email |
| `2` | paste link dari email → premium aktif |
| `3` | aktivasi ulang dari sesi tersimpan |
| `4` | lihat sesi tersimpan |

</details>

<details open>
<summary><b>🌐 Mode Web (Next.js)</b></summary>

```bash
npm install
npm run dev      # development
# atau
npm run build && npm start   # production
```

buka `http://localhost:3300` — ikuti 3 langkah di layar.

</details>

<details open>
<summary><b>☁️ Deploy ke Vercel</b></summary>

Repo ini sudah siap Vercel (Next.js + `pages/api/*`, tanpa custom server):

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/zavedyaid/amprem)

Atau manual:

```bash
vercel --prod
```

Set env minimal di dashboard Vercel (lihat `.env.example`):

| env | wajib | isi |
|---|:---:|---|
| `AM_FIREBASE_KEY` | ✅ | API key Firebase project alight-creative |
| `AM_FIREBASE_KEYS` | opsional | pool key dipisah koma (`key` atau `key@referer`) |
| `AM_PRODUCT_ID` | opsional | default `am.full.sub.annual.19q4` |
| `AM_SKU_TYPE` | opsional | default `subs` |
| `AM_PURCHASE_TOKEN` | opsional | token purchase Play Store |
| `AM_SHOW_PANEL_ESTIMATE` | opsional | `on` = tampilkan perkiraan 1 tahun panel |
| `S3_ENDPOINT` | ✅* | endpoint S3 (mis. `https://s3.zavedya.id`) — ledger aktivasi |
| `S3_BUCKET` | ✅* | bucket S3 |
| `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY` | ✅* | kredensial S3 |
| `S3_REGION` / `S3_FORCE_PATH_STYLE` | opsional | default `us-east-1` / path-style |
| `AM_LEDGER_KEY` | opsional | default `am/activations.jsonl` |

\* wajib di Vercel biar ledger aktivasi awet (tanpa ini cuma nulis ke `/tmp` yang hilang tiap cold start). File `data/activations.jsonl` lokal tetap dipakai kalau env S3 kosong.

</details>

---

## 🔌 API

Butuh API key (bikin di halaman **/akun**):

```bash
curl -X POST https://<host>/api/v1/send-link \
  -H "X-API-Key: ***" \
  -H "Content-Type: application/json" \
  -d '{"email":"user@gmail.com"}'
```

| method | endpoint | fungsi |
|:---:|---|---|
| `POST` | `/api/v1/send-link` | kirim magic link ke email |
| `POST` | `/api/v1/verify-link` | verifikasi + aktifkan premium |
| `GET` | `/api/v1/stats` | statistik aktivasi |
| `GET` | `/api/status` | healthcheck server |

**Batas:** 5 request / 10 menit per key · kuota 1 aktivasi / akun / hari. Dokumentasi lengkap → **/docs**.

---

## 🔁 Relink (tanpa email)

Kuota email magic link Firebase cuma **5/hari per project** dan dipakai bareng panel lain. Kalau habis, pakai sesi tersimpan:

```http
POST /api/relink        (wajib login panel)
{ "refreshToken": "<refresh token sesi Alight>" }
```

---

## 🛡️ Keamanan

> Panel wajib login · rate limit per IP & per key · kuota harian · IP gagal berulang diblokir sementara · path/UA scanner ditolak · API key dibandingkan **constant-time**.

---

<div align="center">

**by ZaveDyaID**

riset independen · tidak berafiliasi dengan Alight Creative / Google
penyalahgunaan (akun orang lain, massal, komersial) bukan tanggung jawab pembuat.

</div>
