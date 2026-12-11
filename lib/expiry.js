// lib/expiry.js — baca masa aktif premium dari respons verifyPurchase.
// Server Alight mengembalikan { result: { status, valid, expiryTimeMillis } } (ms).
// Jangan pernah tampilkan "sekarang + 1 tahun" sebagai masa aktif: itu cuma perkiraan panel.

const toMs = (v) => {
  const n = Number(v)
  if (!Number.isFinite(n) || n <= 0) return null
  return n < 1e11 ? Math.round(n * 1000) : Math.round(n) // detik dari server lama -> ms
}

// Telusuri objek respons sedalam apa pun; pakai field apa pun yang namanya mengandung "expiry".
function cariKedaluwarsa(obj, depth = 0) {
  if (obj == null || depth > 6) return null
  if (typeof obj === 'string') {
    const m = obj.match(/"expiryTimeMillis"\s*:\s*"?(\d+)/)
    return m ? toMs(m[1]) : null
  }
  if (typeof obj !== 'object') return null
  if (!Array.isArray(obj)) {
    for (const [k, v] of Object.entries(obj)) {
      if (/expir/i.test(k)) {
        const ms = toMs(v)
        if (ms) return ms
      }
    }
  }
  for (const v of Object.values(obj)) {
    const ms = cariKedaluwarsa(v, depth + 1)
    if (ms) return ms
  }
  return null
}

const bulanId = (d) => {
  const n = d.toLocaleDateString('id-ID', { month: 'long' })
  return n.charAt(0).toUpperCase() + n.slice(1)
}

// 1814627568734 -> "3 Juli 2027"
function labelKedaluwarsa(ms) {
  const v = toMs(ms)
  if (!v) return null
  const d = new Date(v)
  return `${d.getDate()} ${bulanId(d)} ${d.getFullYear()}`
}

module.exports = { cariKedaluwarsa, labelKedaluwarsa, toMs }
