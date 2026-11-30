// Catat kalau kuota email magic link Firebase habis (project alight-creative,
// paket gratis cuma 5 email/hari dan dipakai bersama semua panel), supaya panel
// bisa ngasih tahu user lebih awal — mereka tidak buang percobaan cuma buat lihat error.
// Dicatat per hari (waktu lokal server); otomatis dianggap "segar" lagi besok.

const fs = require('fs')
const path = require('path')

const file = path.join(__dirname, '..', 'data', 'email-quota.json')

function dayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function baca() {
  try {
    const j = JSON.parse(fs.readFileSync(file, 'utf8'))
    if (j && j.day === dayKey()) return j
  } catch {}
  return null
}

// dipanggil dari route send-link saat Firebase balas QUOTA_EXCEEDED
function markExhausted(why) {
  const j = { day: dayKey(), at: new Date().toISOString(), why: String(why || '').slice(0, 300) }
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, JSON.stringify(j, null, 2), 'utf8')
  } catch (e) {
    console.error('gagal menulis email-quota.json:', e.message)
  }
  return j
}

function status() {
  const j = baca()
  return {
    exhausted: !!j,
    day: dayKey(),
    since: j ? j.at : null,
    keterangan: j
      ? 'kuota email magic link Firebase habis untuk hari ini (batas gratis 5 email/hari per project, dipakai bersama).'
      : 'belum ada laporan kuota habis hari ini.'
  }
}

// penanda dari luar (mis. error Firebase apa pun yang dikenali)
const isQuotaError = (why) => /QUOTA_EXCEEDED|Exceeded daily quota|quota for email/i.test(String(why || ''))

module.exports = { markExhausted, status, isQuotaError, dayKey }
