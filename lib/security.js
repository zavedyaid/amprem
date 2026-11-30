// Pertahanan dasar panel: header keamanan, blokir bot/scan, dan auto-ban IP.
// Semua state di memori (cukup untuk single instance). Bisa diatur lewat env:
//   AM_BAN_AFTER   = jumlah kegagalan (401/403/429) sebelum IP diblokir   (default 15)
//   AM_BAN_WINDOW_MS = jendela hitung kegagalan                           (default 10 menit)
//   AM_BAN_MS      = lama blokir setelah kena                               (default 30 menit)
//   AM_BAD_UA      = tambahan regex user-agent yang diblokir (pisah koma)

const { clientIp } = require('./ratelimit')

const BAN_AFTER = Number(process.env.AM_BAN_AFTER || 15)
const BAN_WINDOW = Number(process.env.AM_BAN_WINDOW_MS || 10 * 60 * 1000)
const BAN_TIME = Number(process.env.AM_BAN_MS || 30 * 60 * 1000)

// ---------- 1. header keamanan (manual, setara helmet, tanpa dependency) ----------
function securityHeaders(req, res, next) {
  res.removeHeader('X-Powered-By')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none')
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=(), payment=(), usb=()')
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin')
  res.setHeader('Content-Security-Policy', [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data:",
    "connect-src 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "object-src 'none'"
  ].join('; '))
  if (req.secure || req.headers['cf-visitor'] || String(req.headers['x-forwarded-proto'] || '').includes('https')) {
    res.setHeader('Strict-Transport-Security', 'max-age=15552000; includeSubDomains')
  }
  next()
}

// ---------- 2. filter path sampah + user-agent tool penyerang ----------
// Panel ini cuma punya /, /akun, /login, /docs, /api/*, og.png. Selain itu = scanner.
const BAD_PATH = /(?:\.(?:php|asp|aspx|jsp|cgi|pl|env|ini|sql|bak|old|orig|swp|save|git|svn|yml|yaml|log|jsonl|lock|conf|config|sh|zip|tar|gz)(?:$|\?))|(?:\/(?:wp-admin|wp-login|wp-content|wp-includes|xmlrpc\.php|phpmyadmin|adminer|\.git|\.env|\.ssh|\.aws|vendor\/phpunit|actuator|cgi-bin|boaform|hnap1|GponForm|shell|eval|solr|jenkins|druid|telescope|\.DS_Store)\b)/i

const BAD_UA = new RegExp([
  'sqlmap', 'nikto', 'nmap', 'masscan', 'zgrab', 'acunetix', 'nessus', 'openvas',
  'dirbuster', 'dirb', 'gobuster', 'wfuzz', 'ffuf', 'hydra', 'medusa', 'havij',
  'nuclei', 'xray', 'wpscan', 'arachni', 'whatweb', 'zmeu', 'morfeus', 'brute',
  String(process.env.AM_BAD_UA || '').split(',').map(s => s.trim()).filter(Boolean).join('|')
].filter(Boolean).join('|'), 'i')

function guard(req, res, next) {
  const url = req.originalUrl || req.url || ''
  if (BAD_PATH.test(url)) {
    return res.status(404).type('text/plain').send('not found')
  }
  const ua = String(req.headers['user-agent'] || '')
  if (BAD_UA.test(ua)) {
    hit(req, 'bad-ua')
    return res.status(403).json({ success: false, message: 'request diblokir.' })
  }
  return next()
}

// ---------- 3. auto-ban IP ----------
const state = new Map() // ip -> { count, first, until, strikes }

function hit(req, reason) {
  const ip = clientIp(req)
  const now = Date.now()
  let s = state.get(ip)
  if (!s || now - s.first > BAN_WINDOW) s = { count: 0, first: now, until: 0, strikes: 0 }
  if (s.until > now) { state.set(ip, s); return s }         // sudah dibanned, jangan diperpanjang
  s.count++
  if (s.count >= BAN_AFTER) {
    s.until = now + BAN_TIME
    s.strikes++
    s.count = 0
    s.first = now
    console.warn(`[security] ip ${ip} diblokir ${Math.round(BAN_TIME / 60000)} menit (${reason}, strike #${s.strikes})`)
  }
  state.set(ip, s)
  return s
}

function banCheck(req, res, next) {
  const ip = clientIp(req)
  const s = state.get(ip)
  if (s && s.until > Date.now()) {
    const retry = Math.ceil((s.until - Date.now()) / 1000)
    res.setHeader('Retry-After', String(retry))
    return res.status(403).json({
      success: false,
      message: `ip kamu diblokir sementara karena aktivitas mencurigakan. coba lagi dalam ${Math.ceil(retry / 60)} menit.`,
      retryAfter: retry
    })
  }
  return next()
}

// Hitung 401/403/429 sebagai pelanggaran -> kalau terlalu sering, IP-nya dibanned.
function failureWatcher(req, res, next) {
  res.on('finish', () => {
    if (!res.locals || !res.locals.skipViolation) {
      if ([401, 403, 429].includes(res.statusCode)) hit(req, 'status-' + res.statusCode)
    }
  })
  next()
}

function report() {
  const now = Date.now()
  const items = []
  let banned = 0
  for (const [ip, s] of state) {
    const aktif = s.until > now
    if (aktif) banned++
    items.push({ ip, banned: aktif, sisaDetik: aktif ? Math.ceil((s.until - now) / 1000) : 0, kegagalan: s.count, strike: s.strikes, terakhir: new Date(s.first).toISOString() })
  }
  items.sort((a, b) => Number(b.banned) - Number(a.banned) || b.strike - a.strike)
  return {
    aturan: { banSetelah: BAN_AFTER, jendelaMenit: Math.round(BAN_WINDOW / 60000), lamaBlokirMenit: Math.round(BAN_TIME / 60000) },
    ipTerpantau: items.length,
    ipDiblokir: banned,
    items: items.slice(0, 25)
  }
}

module.exports = { securityHeaders, guard, banCheck, failureWatcher, hit, report }
