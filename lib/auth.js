const axios = require('axios')
const crypto = require('crypto')

const idt = 'https://www.googleapis.com/identitytoolkit/v3/relyingparty'
const vfy = 'https://us-central1-alight-creative.cloudfunctions.net/verifyPurchase'

// ── pool key Firebase ────────────────────────────────────────────────────────
// Beberapa API key (semua project alight-creative) = beberapa jatah kuota email.
// Dipakai bergantian: begitu satu kena QUOTA_EXCEEDED, langsung pindah ke key
// berikutnya; key yang habis di-"cooldown" sampai reset (besok) biar gak dicoba lagi.
// Sumber: env AM_FIREBASE_KEYS (dipisah koma). Tiap entri: "key" atau "key@referer"
// (key web butuh referer alight-creative.firebaseapp.com). Fallback: AM_FIREBASE_KEY.
function parseKeys(raw) {
  return String(raw || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean)
    .map(entry => {
      const at = entry.indexOf('@')
      return at > 0
        ? { key: entry.slice(0, at), referer: entry.slice(at + 1) }
        : { key: entry, referer: null }
    })
}

const KEYS = parseKeys(process.env.AM_FIREBASE_KEYS || process.env.AM_FIREBASE_KEY)
if (!KEYS.length) {
  console.warn('[auth] AM_FIREBASE_KEYS / AM_FIREBASE_KEY kosong — kirim & verif magic link gak akan jalan.')
}

const cool = new Map() // key -> epoch ms sampai kapan di-skip
const now = () => Date.now()
const untilTomorrow = () => { const d = new Date(); d.setUTCHours(24, 0, 0, 0); return d.getTime() - now() }
const mask = k => k.slice(0, 6) + '…' + k.slice(-4)

// key yang belum cooldown; kalau semua cooldown, balikin array kosong biar caller bisa lapor "habis".
function liveKeys() {
  const t = now()
  return KEYS.filter(k => (cool.get(k.key) || 0) <= t)
}
const activeKey = () => liveKeys()[0] || KEYS[0]

const dip = () => `${crypto.randomInt(1, 255)}.${crypto.randomInt(0, 255)}.${crypto.randomInt(0, 255)}.${crypto.randomInt(1, 255)}`

const sp = h => ({
  ...h,
  'x-forwarded-for': dip(),
  'x-real-ip': dip(),
  'client-ip': dip(),
  'x-client-ip': dip(),
  'x-originating-ip': dip(),
  'x-cluster-client-ip': dip()
})

const h1 = {
  'content-type': 'application/json',
  'x-android-package': 'com.alightcreative.motion',
  'x-android-cert': 'ECA6BF91B8715A6F810ED0BBFC65B6CD578F52A8',
  'user-agent': 'dalvik/2.1.0 (linux; u; android 15; 23127pn0cc build/bp1a.250505.005)'
}

const h2 = {
  'content-type': 'application/json; charset=utf-8',
  'user-agent': 'okhttp/3.12.1',
  'accept-encoding': 'gzip'
}

// header tambahan buat key web yang dibatasi referer
const keyHeaders = k => (k.referer ? { referer: k.referer, origin: k.referer.replace(/\/$/, '') } : {})

const bad = e => {
  const d = e.response?.data
  return d ? (typeof d === 'object' ? JSON.stringify(d) : String(d)) : e.message
}
const isQuota = s => /QUOTA_EXCEEDED|Exceeded daily quota/i.test(s || '')
const isBlocked = s => /REFERRER_BLOCKED|API_KEY_HTTP_REFERRER_BLOCKED|forbidden/i.test(s || '')

function code(raw) {
  if (!raw) return null
  let s = String(raw).replace(/&amp;/g, '&')
  try { s = decodeURIComponent(s) } catch {}
  try {
    const u = new URL(s)
    let c = u.searchParams.get('oobCode')
    if (!c) {
      const n = u.searchParams.get('link') || u.searchParams.get('q') || u.searchParams.get('url')
      if (n) { try { c = new URL(n).searchParams.get('oobCode') } catch {} }
    }
    if (c) return c.replace(/[^a-zA-Z0-9_-]/g, '')
  } catch {}
  const m = s.match(/oobCode=([a-zA-Z0-9_-]+)/i)
  if (m) return m[1]
  const t = raw.trim()
  if (/^[a-zA-Z0-9_-]{10,}$/.test(t) && !t.includes('://')) return t
  return null
}

// satu percobaan kirim oobCode (email sign-in) pakai satu key
async function oob(k, email) {
  try {
    await axios.post(`${idt}/getOobConfirmationCode?key=${k.key}`, {
      requestType: 6,
      email: email,
      androidInstallApp: true,
      canHandleCodeInApp: true,
      continueUrl: 'https://alightcreative.com?ui_sid=0366624874&ui_sd=0',
      iosBundleId: 'com.alightcreative.motion',
      androidPackageName: 'com.alightcreative.motion',
      androidMinimumVersion: '585',
      clientType: 'CLIENT_TYPE_ANDROID'
    }, { headers: sp({ ...h1, ...keyHeaders(k) }) })
    return { ok: true }
  } catch (e) { return { ok: false, why: bad(e) } }
}

// kirim magic link — coba tiap key di pool sampai ada yang berhasil
async function link(email) {
  const pool = liveKeys()
  if (!pool.length) return { ok: false, why: 'QUOTA_EXCEEDED : Exceeded daily quota for email sign-in.' }
  let last = ''
  for (const k of pool) {
    const r = await oob(k, email)
    if (r.ok) return { ok: true, key: mask(k.key) }
    last = r.why
    if (isQuota(r.why)) { cool.set(k.key, now() + untilTomorrow()); continue }   // habis -> skip sampai besok
    if (isBlocked(r.why)) { cool.set(k.key, now() + 24 * 3600 * 1000); continue } // referer salah -> skip lama
    return { ok: false, why: r.why } // error lain (email invalid dll) -> berhenti, jangan buang kuota
  }
  return { ok: false, why: last }
}

async function info(idToken) {
  const k = activeKey()
  try {
    const b = await axios.post(`${idt}/getAccountInfo?key=${k.key}`, { idToken }, { headers: sp({ ...h1, ...keyHeaders(k) }) })
    return { ok: true, user: b.data?.users?.[0] || null }
  } catch (e) {
    return { ok: false, why: bad(e), user: null }
  }
}

async function auth(email, raw) {
  const c = code(raw)
  if (!c) return { ok: false, why: 'code gak ada' }
  const k = activeKey()
  try {
    const a = await axios.post(`${idt}/emailLinkSignin?key=${k.key}`, {
      email: email, oobCode: c, clientType: 'CLIENT_TYPE_ANDROID'
    }, { headers: sp({ ...h1, ...keyHeaders(k) }) })
    const u = (await info(a.data.idToken)).user
    return {
      ok: true, email: email,
      id: a.data.idToken, ref: a.data.refreshToken,
      uid: a.data.localId, baru: !!a.data.isNewUser, user: u
    }
  } catch (e) { return { ok: false, why: bad(e) } }
}

// Token & produk bisa diganti lewat env tanpa menyentuh kode.
const productId = process.env.AM_PRODUCT_ID || 'am.full.sub.annual.19q4'
const skuType = process.env.AM_SKU_TYPE || 'subs'
const purchaseToken =
  process.env.AM_PURCHASE_TOKEN ||
  'mmgaobamlahbbeccfplmbkbb.AO-J1OzqG0or_GJJIx-ms8GrTm-jaglCRfhQSRPUZKpl2YspYS-oN7_94uv8RC5vQbvd_Ios2pPDStZ2n7F0hLE3FiOU7HS3R6Fquulv5xLXFECSv4ctElw'

async function pro(id) {
  const o = 'zavedya-' + crypto.randomBytes(6).toString('hex')
  const b = {
    data: {
      productId: productId,
      token: purchaseToken,
      skuType: skuType,
      orderId: o
    }
  }
  const h = {
    ...h2,
    authorization: 'Bearer ' + id,
    'firebase-instance-id-token': 'cSDnCyp3T-uwp07z3tL86T:APA91bFkmvvsHw5nnqa1SBFci-99DRsKClLiETdRrVcJjS5yBx1v_FbCb1d8WhBuea_zmwnYBktyTIzcRhN4b6uNOUur9wPc0gKXmJDoZic0LhNq5V2s0xI'
  }
  try {
    const r = await axios.post(vfy, b, { headers: sp(h) })
    // 200 belum tentu premium: cek isi respons, jangan cuma status HTTP.
    // Sukses: { result: { status: "success", valid: true, expiryTimeMillis: <ms> } }.
    // Gagal: expiryTimeMillis 0 / valid false / body error -> jangan bilang "premium aktif".
    const detail = r.data?.result ?? r.data
    const exp = Number(detail?.expiryTimeMillis) || 0
    const expMs = exp > 0 && exp < 1e11 ? exp * 1000 : exp
    const granted = expMs > Date.now() && detail?.valid !== false
    return granted
      ? { ok: true, order: o, r: r.data }
      : { ok: false, why: typeof r.data === 'string' ? r.data : JSON.stringify(r.data), r: r.data }
  } catch (e) { return { ok: false, why: bad(e) } }
}

async function re(ref) {
  const k = activeKey()
  try {
    const r = await axios.post(`https://securetoken.googleapis.com/v1/token?key=${k.key}`, {
      grant_type: 'refresh_token', refresh_token: ref
    })
    return { ok: true, id: r.data.id_token, ref: r.data.refresh_token }
  } catch (e) { return { ok: false, why: bad(e) } }
}

module.exports = { link, auth, info, pro, re, code, keyCount: () => KEYS.length, liveCount: () => liveKeys().length }
