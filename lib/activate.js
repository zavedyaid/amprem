// Satu tempat buat menyelesaikan aktivasi premium: dipakai verify-link (dari magic link)
// dan relink (dari sesi tersimpan / refresh token). Logika tanggal & bentuk respons
// sengaja disatukan biar dua jalur itu tidak pernah beda hasil.

const fs = require('fs')
const path = require('path')
const { recordActivation, getStats } = require('./stats')

// Jawaban mentah verifyPurchase disimpan supaya kegagalan diam-diam kelihatan.
const logFile = path.join(__dirname, '..', 'data', 'verify-log.jsonl')

function logVerify(entry) {
  try {
    fs.mkdirSync(path.dirname(logFile), { recursive: true })
    fs.appendFileSync(logFile, JSON.stringify(entry) + '\n', 'utf8')
  } catch (e) {
    console.error('gagal menulis verify-log:', e.message)
  }
}

// Cari tanggal kedaluwarsa apa pun yang dikirim server Alight (ms epoch atau string tanggal).
function cariKedaluwarsa(obj, depth = 0) {
  if (!obj || typeof obj !== 'object' || depth > 4) return null
  const keyRe = /(expir|valid|until|endTime|end_date|renew|periodEnd)/i
  for (const [k, v] of Object.entries(obj)) {
    if (keyRe.test(k)) {
      if (typeof v === 'number' && v > 1e12) return { field: k, tanggal: new Date(v).toISOString(), ms: v }
      if (typeof v === 'string' && /\d{4}/.test(v)) return { field: k, tanggal: v }
    }
  }
  for (const v of Object.values(obj)) {
    const found = cariKedaluwarsa(v, depth + 1)
    if (found) return found
  }
  return null
}

// Label tanggal gaya Indonesia (contoh: "3 Juli 2027").
function labelKedaluwarsa(hit) {
  if (!hit) return null
  const d = hit.ms ? new Date(hit.ms) : new Date(hit.tanggal)
  if (isNaN(d.getTime())) return null
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
}

// AM_SHOW_PANEL_ESTIMATE=on -> panel menampilkan hitungannya sendiri (hari ini + 1 tahun),
// bukan tanggal asli dari Alight. Default: tampilkan tanggal asli.
const tampilPerkiraanPanel = /^(1|on|true|yes)$/i.test(String(process.env.AM_SHOW_PANEL_ESTIMATE || ''))

/**
 * @param {object} p
 * @param {string} p.idToken       id token Alight (dari magic link atau refresh)
 * @param {string} p.refreshToken  refresh token — dikirim ke klien supaya bisa aktivasi ulang tanpa email
 * @param {string} p.uid
 * @param {string} p.email
 * @param {object} p.user          profil dari getAccountInfo
 * @param {boolean} p.baru         akun baru?
 * @param {object} p.premium       hasil lib/auth.pro(): {ok, order, r, why}
 * @param {string} p.sumber        'magic-link' | 'sesi'
 * @returns {object} data respons yang sama untuk kedua jalur
 */
function completeActivation({ idToken, refreshToken, uid, email, user, baru, premium, sumber = 'magic-link' }) {
  const serverExpiry = cariKedaluwarsa(premium.r)
  const stats = premium.ok
    ? recordActivation({ email: user?.email || email, uid, order: premium.order || null })
    : getStats()

  const now = new Date()
  const until = new Date()
  until.setFullYear(until.getFullYear() + 1)

  const monthName = now.toLocaleDateString('id-ID', { month: 'long' })
  const billingMonth = monthName.charAt(0).toUpperCase() + monthName.slice(1)
  const untilMonth = until.toLocaleDateString('id-ID', { month: 'long' })
  const validUntilLabel = `${until.getDate()} ${untilMonth} ${until.getFullYear()}`

  const serverLabel = labelKedaluwarsa(serverExpiry)
  const displayUntil = tampilPerkiraanPanel ? validUntilLabel : serverLabel || validUntilLabel
  const displaySource = tampilPerkiraanPanel || !serverLabel ? 'panel' : 'server'
  const altUntil = displaySource === 'server' ? validUntilLabel : serverLabel

  logVerify({
    ts: new Date().toISOString(),
    email: user?.email || email,
    uid,
    ok: premium.ok,
    why: premium.why || null,
    sumber,
    fieldKedaluwarsa: serverExpiry,
    tampilPerkiraanPanel,
    displayUntil,
    displaySource,
    altUntil,
    response: premium.r || null
  })

  return {
    stats,
    uid,
    email: user?.email || email,
    emailVerified: user?.emailVerified ?? true,
    displayName: user?.displayName || null,
    photoUrl: user?.photoUrl || null,
    createdAt: user?.createdAt ? new Date(Number(user.createdAt)).toISOString() : null,
    lastLoginAt: user?.lastLoginAt ? new Date(Number(user.lastLoginAt)).toISOString() : now.toISOString(),
    isNewUser: baru,
    status: premium.ok ? 'ACTIVE' : 'INACTIVE',
    membershipStatus: premium.ok ? 'PREMIUM_ACTIVE' : 'LOGIN_ONLY',
    planName: 'Alight Motion Pro / Member',
    subscriptionType: 'Yearly VIP License',
    orderId: premium.order || null,
    activatedAt: now.toISOString(),
    validUntil: until.toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' }),
    validUntilTimestamp: until.getTime(),
    validUntilLabel: validUntilLabel,
    billingMonth: billingMonth,
    serverExpiry: serverExpiry,
    serverExpiryLabel: serverLabel,
    displayUntil: displayUntil,
    displaySource: displaySource,
    altUntil: altUntil,
    panelEstimate: tampilPerkiraanPanel,
    tokenType: 'Bearer',
    idToken,
    // dipakai panel buat "aktivasi ulang tanpa email" — simpan di browser, jangan disebar
    refreshToken,
    sumber,
    premiumResponse: premium.ok ? premium.r : null,
    premiumError: premium.ok ? null : premium.why,
    profile: user || null
  }
}

module.exports = { completeActivation, cariKedaluwarsa, labelKedaluwarsa, logVerify, tampilPerkiraanPanel }
