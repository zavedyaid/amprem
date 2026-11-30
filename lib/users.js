// Akun panel + API key buat integrasi (bot WhatsApp / web / aplikasi).
// Simpan di data/users.json, password pakai scrypt, token pakai HMAC (stateless).

const fs = require('fs')
const path = require('path')
const crypto = require('crypto')

const dataDir = path.join(__dirname, '..', 'data')
const usersFile = path.join(dataDir, 'users.json')
const secretFile = path.join(dataDir, '.secret')

fs.mkdirSync(dataDir, { recursive: true })

function loadSecret() {
  try {
    if (fs.existsSync(secretFile)) {
      const s = fs.readFileSync(secretFile, 'utf8').trim()
      if (s) return s
    }
  } catch {}
  const s = crypto.randomBytes(48).toString('hex')
  try { fs.writeFileSync(secretFile, s, { mode: 0o600 }) } catch {}
  return s
}
const SECRET = loadSecret()

function load() {
  try {
    if (!fs.existsSync(usersFile)) return []
    const raw = fs.readFileSync(usersFile, 'utf8').trim()
    if (!raw) return []
    const j = JSON.parse(raw)
    return Array.isArray(j) ? j : (Array.isArray(j.users) ? j.users : [])
  } catch (e) {
    console.error('gagal baca users.json:', e.message)
    return []
  }
}

function save(users) {
  try {
    fs.writeFileSync(usersFile, JSON.stringify(users, null, 2), 'utf8')
  } catch (e) {
    console.error('gagal tulis users.json:', e.message)
  }
}

function hashPassword(password, salt) {
  const s = salt || crypto.randomBytes(16).toString('hex')
  const hash = crypto.scryptSync(String(password), s, 64).toString('hex')
  return { salt: s, hash }
}

function checkPassword(password, salt, hash) {
  try {
    const h = crypto.scryptSync(String(password), salt, 64).toString('hex')
    return crypto.timingSafeEqual(Buffer.from(h, 'hex'), Buffer.from(hash, 'hex'))
  } catch {
    return false
  }
}

function newApiKey() {
  return 'am_' + crypto.randomBytes(20).toString('hex')
}

// pencarian key ala constant-time: hash dulu lalu bandingkan digest semua akun,
// jadi waktu balasan tidak membocorkan berapa karakter key yang sudah benar.
function keyDigest(k) {
  return crypto.createHash('sha256').update(String(k)).digest()
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// Kuota aktivasi per akun: PER HARI (reset harian). Default 1x/hari per akun —
// aktivasi butuh email magic link, dan kuota email Firebase cuma 5/hari untuk
// seluruh project (dipakai bersama panel lain). Ubah: AM_ACCOUNT_LIMIT.
const ACCOUNT_LIMIT = Number(process.env.AM_ACCOUNT_LIMIT || 1)

function dayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// sisa kuota akun hari ini -> { ok, used, quota, sisa }
function checkQuota(u) {
  const today = dayKey()
  const used = u && u.quotaDay === today ? Number(u.quotaUsed || 0) : 0
  const sisa = Math.max(0, ACCOUNT_LIMIT - used)
  return { ok: sisa > 0, used, quota: ACCOUNT_LIMIT, sisa, day: today }
}

function createUser({ email, password }) {
  const em = String(email || '').trim().toLowerCase()
  if (!EMAIL_RE.test(em)) return { ok: false, message: 'email gak valid.' }
  if (!password || String(password).length < 6) return { ok: false, message: 'password minimal 6 karakter.' }

  const users = load()
  if (users.some(u => u.email === em)) return { ok: false, message: 'email sudah terdaftar, coba masuk.' }

  const { salt, hash } = hashPassword(password)
  const user = {
    id: crypto.randomUUID(),
    email: em,
    salt,
    hash,
    apiKey: newApiKey(),
    createdAt: new Date().toISOString(),
    lastLoginAt: new Date().toISOString(),
    requests: 0,
    quotaUsed: 0
  }
  users.push(user)
  save(users)
  return { ok: true, user }
}

function login({ email, password }) {
  const em = String(email || '').trim().toLowerCase()
  const users = load()
  const u = users.find(x => x.email === em)
  if (!u) return { ok: false, message: 'email / password salah.' }
  if (!checkPassword(password, u.salt, u.hash)) return { ok: false, message: 'email / password salah.' }
  u.lastLoginAt = new Date().toISOString()
  save(users)
  return { ok: true, user: u }
}

const findById = id => load().find(u => u.id === id) || null
const findByEmail = em => load().find(u => u.email === String(em || '').trim().toLowerCase()) || null
const findByApiKey = key => {
  if (typeof key !== 'string' || key.length < 12) return null
  const target = keyDigest(key)
  let hit = null
  // sengaja tidak berhenti di kecocokan pertama (constant-time scan)
  for (const u of load()) {
    if (!u.apiKey) continue
    const d = keyDigest(u.apiKey)
    if (crypto.timingSafeEqual(d, target)) hit = u
  }
  return hit
}

// kuota aktivasi per akun: dipakai endpoint yang mengirim magic link, biar satu
// akun tidak bisa memakai aktivasi massal. Return {ok, used, quota, sisa}.
function consumeQuota(u) {
  const users = load()
  const x = users.find(y => y.id === u.id)
  if (!x) return { ok: false, used: 0, quota: ACCOUNT_LIMIT, sisa: 0 }
  const today = dayKey()
  if (x.quotaDay !== today) { x.quotaDay = today; x.quotaUsed = 0 }
  x.quotaUsed = Number(x.quotaUsed || 0) + 1
  save(users)
  return checkQuota(x)
}

// middleware: akun masih punya kuota aktivasi? (dipakai endpoint yang kirim magic link)
function requireQuota(req, res, next) {
  const q = checkQuota(req.account)
  res.setHeader('X-Quota-Limit', String(q.quota))
  res.setHeader('X-Quota-Remaining', String(q.sisa))
  if (!q.ok) {
    // bukan serangan: jangan dihitung sebagai pelanggaran buat auto-ban IP
    res.locals.skipViolation = true
    return res.status(403).json({
      success: false,
      code: 'ACCOUNT_QUOTA_EXCEEDED',
      message: `kuota aktivasi akun ini sudah habis untuk hari ini (${q.quota}x/hari per akun). Kalau kamu sudah pernah aktivasi, pakai "Aktivasi ulang" — tidak butuh email.`,
      quota: q.quota,
      used: q.used
    })
  }
  return next()
}

// reset kuota satu akun (dipakai scripts/reset-quota.mjs)
function resetQuota(email) {
  const users = load()
  const em = String(email || '').trim().toLowerCase()
  const x = users.find(y => y.email === em)
  if (!x) return null
  x.quotaDay = dayKey()
  x.quotaUsed = 0
  save(users)
  return x
}

const quotaInfo = checkQuota

function rotateApiKey(id) {
  const users = load()
  const u = users.find(x => x.id === id)
  if (!u) return null
  u.apiKey = newApiKey()
  save(users)
  return u
}

function bumpRequests(id) {
  const users = load()
  const u = users.find(x => x.id === id)
  if (!u) return
  u.requests = (u.requests || 0) + 1
  save(users)
}

// token stateless: base64url("uid.exp") + "." + hmac
function signToken(uid) {
  const exp = Date.now() + 30 * 24 * 3600 * 1000
  const body = Buffer.from(uid + '.' + exp).toString('base64url')
  const sig = crypto.createHmac('sha256', SECRET).update(body).digest('base64url')
  return body + '.' + sig
}

function verifyToken(token) {
  try {
    const [body, sig] = String(token || '').split('.')
    if (!body || !sig) return null
    const expect = crypto.createHmac('sha256', SECRET).update(body).digest('base64url')
    if (expect.length !== sig.length) return null
    if (!crypto.timingSafeEqual(Buffer.from(expect), Buffer.from(sig))) return null
    const [uid, exp] = Buffer.from(body, 'base64url').toString().split('.')
    if (!uid || Date.now() > Number(exp)) return null
    return uid
  } catch {
    return null
  }
}

// yang aman dikirim ke klien (termasuk apiKey karena hanya untuk pemilik akun)
function publicUser(u) {
  if (!u) return null
  const q = quotaInfo(u)
  return {
    id: u.id,
    email: u.email,
    apiKey: u.apiKey,
    createdAt: u.createdAt,
    lastLoginAt: u.lastLoginAt,
    requests: u.requests || 0,
    quota: q.quota,
    quotaUsed: q.used,
    quotaSisa: q.sisa
  }
}

// middleware: wajib Bearer token akun
function requireToken(req, res, next) {
  const h = req.headers.authorization || ''
  const token = /^Bearer\s+(.+)$/i.test(h) ? h.replace(/^Bearer\s+/i, '').trim() : (req.query.token || '')
  const uid = verifyToken(token)
  if (!uid) return res.status(401).json({ success: false, message: 'sesi tidak valid, silakan masuk lagi.' })
  const u = findById(uid)
  if (!u) return res.status(401).json({ success: false, message: 'akun tidak ditemukan.' })
  req.account = u
  return next()
}

module.exports = {
  createUser, login, findById, findByEmail, findByApiKey,
  rotateApiKey, bumpRequests, signToken, verifyToken, publicUser, requireToken,
  checkQuota, consumeQuota, quotaInfo, resetQuota, requireQuota, ACCOUNT_LIMIT,
  load: () => load(), dataDir
}
