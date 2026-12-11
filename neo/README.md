# Zavedya Panel — aktivasi premium Alight Motion (NestJS)

Versi NestJS dari panel aktivasi `/root/am`. Tidak ada file `.html`, `.css`, atau `.js` statis:
semua markup, CSS, dan JavaScript halaman dibuat di kode TypeScript (`src/views/*`) dan dikirim
oleh controller NestJS. Logic aktivasi (magic link Firebase + `verifyPurchase`) sama dengan yang
dipakai `/root/am`.

## Jalankan

```bash
npm install
npm run build      # tsc -p tsconfig.json  -> dist/
npm start          # node dist/main.js     -> http://localhost:3400
```

Port diatur lewat `PORT` (default `3400`). Setelah mengubah file di `src/`, jalankan `npm run build`
lalu restart prosesnya — Nest tidak hot-reload `dist/`.

## Halaman & endpoint

| Route | Isi |
| --- | --- |
| `GET /` | Landing + formulir aktivasi (2 langkah) |
| `GET /panduan` | Panduan pemakaian, penyebab gagal, catatan |
| `GET /status` | Status layanan, rekap aktivasi, 10 catatan terakhir (email disamarkan) |
| `POST /api/send-link` | Kirim magic link ke email |
| `POST /api/verify-link` | Verifikasi tautan + aktifkan premium |
| `GET /api/stats` | `{ total, today, month, monthName }` |
| `GET /api/status` | Health check (`{ status: 'online', runtime: 'nestjs' }`) |
| `GET /api/activity` | 20 catatan aktivasi terbaru (JSON) |
| `GET /healthz` | Ping ringan untuk tunnel/monitoring |

## Sumber data aktivitas

`data/activations.jsonl` — satu baris JSON per aktivasi premium yang berhasil:

```json
{"ts":"2026-11-30T07:50:53.163Z","email":"nama@email.com","uid":"...","order":"zavedya-..."}
```

`StatsService` menurunkan `total` / `today` / `month` dari file ini (kunci tanggal pakai waktu lokal
server, bulan mengikuti locale `id-ID`). Tidak ada file counter terpisah, jadi angka tidak pernah
"drift" dari data asli. Baris rusak dilewati, bukan bikin crash.

## Struktur

```
src/
  main.ts                        bootstrap, listen 0.0.0.0:3400
  app.module.ts                  controller + provider
  pages/pages.controller.ts      halaman HTML
  activate/activate.controller.ts  /api/send-link, /api/verify-link
  firebase/firebase.service.ts   identitytoolkit + verifyPurchase (+ extractCode)
  stats/{stats.service,stats.controller}.ts   ledger aktivitas + /api/*
  views/{chrome,styles,home,pages}.ts         markup/CSS/JS sebagai string TS
  common/{html,errors}.ts        escape + pesan error ramah
```

## Catatan

Panel tidak resmi, bukan produk Alight Creative. Tidak pernah meminta password/OTP; yang tercatat
hanya email, uid, order, dan waktu aktivasi.
