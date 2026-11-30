const express = require('express')
const users = require('../../../lib/users')
const { makeRateLimit } = require('../../../lib/ratelimit')
const sendLinkRoute = require('../send-link/route')
const verifyLinkRoute = require('../verify-link/route')
const statsRoute = require('../stats/route')

const router = express.Router()

// Wajib API key: header X-API-Key, Authorization: Bearer <key>, atau ?apikey=<key>
function requireApiKey(req, res, next) {
  const h = req.headers.authorization || ''
  const key =
    req.headers['x-api-key'] ||
    (/^Bearer\s+(.+)$/i.test(h) ? h.replace(/^Bearer\s+/i, '').trim() : '') ||
    req.query.apikey
  if (!key) {
    res.setHeader('WWW-Authenticate', 'Bearer realm="am-activate"')
    return res.status(401).json({ success: false, code: 'API_KEY_MISSING', message: 'api key wajib. kirim header X-API-Key. lihat /docs' })
  }
  const u = users.findByApiKey(String(key).trim())
  if (!u) {
    res.setHeader('WWW-Authenticate', 'Bearer realm="am-activate"')
    return res.status(401).json({ success: false, code: 'API_KEY_INVALID', message: 'api key tidak valid atau sudah diganti.' })
  }
  req.apiKey = u.apiKey
  req.account = u
  users.bumpRequests(u.id)
  return next()
}

// Kuota aktivasi per akun (5x, total) dicek sebelum rate limit. Potongan barunya
// dilakukan di route send-link hanya kalau email benar-benar terkirim.
function quota(req, res, next) {
  const q = users.checkQuota(req.account)
  res.setHeader('X-Quota-Limit', String(q.quota))
  res.setHeader('X-Quota-Remaining', String(q.sisa))
  if (!q.ok) {
    return res.status(403).json({
      success: false,
      code: 'ACCOUNT_QUOTA_EXCEEDED',
      message: `kuota aktivasi akun ini sudah habis (${q.quota}x per akun).`,
      quota: q.quota,
      used: q.used
    })
  }
  req.quota = q
  return next()
}

// limit per API key: 5x / 10 menit
const rl = makeRateLimit({ limit: Number(process.env.AM_RATE_LIMIT || 5), windowMs: Number(process.env.AM_RATE_WINDOW_MS || 600000), name: 'v1', keyBy: 'key' })

router.use(requireApiKey)

router.get('/', (req, res) => {
  const q = users.quotaInfo(req.account)
  res.json({
    success: true,
    message: 'am activate — integration api',
    docs: '/docs',
    account: req.account.email,
    limits: { rate: '5 request / 10 menit per api key', quota: `${q.quota} aktivasi / akun` },
    quota: { limit: q.quota, used: q.used, sisa: q.sisa },
    endpoints: [
      { method: 'POST', path: '/api/v1/send-link', body: { email: 'user@gmail.com' } },
      { method: 'POST', path: '/api/v1/verify-link', body: { email: 'user@gmail.com', magicLink: 'https://...' } },
      { method: 'GET', path: '/api/v1/stats' }
    ]
  })
})

// Kuota akun (1x/hari) dicek sebelum rate limit. Potongan barunya dilakukan di
// route send-link hanya kalau email benar-benar terkirim.
router.use('/send-link', quota, rl, sendLinkRoute)
router.use('/verify-link', rl, verifyLinkRoute)
router.use('/stats', statsRoute)

module.exports = router
