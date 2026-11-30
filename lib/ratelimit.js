// Rate limit sederhana di memori: maksimal N request per window per IP / API key.
// Cukup untuk single-instance. Kalau server multi-proses, ganti ke store bersama.

const buckets = new Map()

function clientIp(req) {
  const cf = req.headers['cf-connecting-ip']
  if (cf) return String(cf).trim()
  const xff = req.headers['x-forwarded-for']
  if (xff) return String(xff).split(',')[0].trim()
  return String(req.ip || req.socket?.remoteAddress || '').replace('::ffff:', '')
}

function makeRateLimit({ limit = 5, windowMs = 10 * 60 * 1000, name = 'rl', keyBy = 'ip' } = {}) {
  return function rateLimit(req, res, next) {
    const now = Date.now()
    const id = keyBy === 'key' ? (req.apiKey || clientIp(req)) : clientIp(req)
    const bucketKey = name + ':' + id
    let hits = buckets.get(bucketKey)
    if (!hits) {
      hits = []
      buckets.set(bucketKey, hits)
    }
    // buang timestamp di luar window
    while (hits.length && now - hits[0] > windowMs) hits.shift()

    if (hits.length >= limit) {
      const retryAfter = Math.max(1, Math.ceil((windowMs - (now - hits[0])) / 1000))
      res.setHeader('Retry-After', String(retryAfter))
      res.setHeader('X-RateLimit-Limit', String(limit))
      res.setHeader('X-RateLimit-Remaining', '0')
      return res.status(429).json({
        success: false,
        message: `batas ${limit}x per ${Math.round(windowMs / 60000)} menit tercapai. coba lagi dalam ${Math.ceil(retryAfter / 60)} menit.`,
        retryAfter,
        limit,
        windowMs
      })
    }

    hits.push(now)
    const remaining = limit - hits.length
    req.rateRemaining = remaining
    res.setHeader('X-RateLimit-Limit', String(limit))
    res.setHeader('X-RateLimit-Remaining', String(remaining))
    return next()
  }
}

// sapu bucket lama tiap 10 menit biar memori tidak tumbuh terus
setInterval(() => {
  const now = Date.now()
  for (const [k, arr] of buckets) {
    if (!arr.length || now - arr[arr.length - 1] > 15 * 60 * 1000) buckets.delete(k)
  }
}, 10 * 60 * 1000).unref?.()

module.exports = { makeRateLimit, clientIp }
