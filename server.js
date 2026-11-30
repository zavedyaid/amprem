const express = require('express')
const path = require('path')
const apiRoutes = require('./app/api/route')
const security = require('./lib/security')

const app = express()
const PORT = Number(process.env.PORT || 3300)

// Di belakang Cloudflare tunnel: pakai X-Forwarded-For / CF-Connecting-IP biar req.ip benar.
app.set('trust proxy', true)
app.disable('x-powered-by')

// 1) header keamanan 2) tolak IP yang sudah diblokir 3) blokir path sampah/scanner
app.use(security.securityHeaders)
app.use(security.banCheck)
app.use(security.guard)
// setiap balasan 401/403/429 dihitung -> IP yang terlalu sering gagal otomatis diblokir
app.use(security.failureWatcher)

app.use(require('cors')({ origin: true, methods: ['GET', 'POST'], maxAge: 600 }))
// body kecil aja: isinya cuma email + magic link
app.use(express.json({ limit: '16kb' }))
app.use(express.urlencoded({ extended: false, limit: '16kb' }))

app.use(express.static(path.join(__dirname, 'public'), {
  etag: true,
  lastModified: true,
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.html') || filePath.endsWith('.css') || filePath.endsWith('.js')) {
      res.setHeader('Cache-Control', 'no-cache, must-revalidate')
    }
  }
}))

// halaman akun & login/register
app.get(['/akun', '/login'], (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'akun.html'))
})

// halaman dokumentasi integrasi API
app.get(['/docs', '/dokumentasi'], (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'docs.html'))
})

// halaman preset player: engine AM jalan di BROWSER user (realtime, seperti referensi)
app.get(['/preset', '/render'], (req, res) => {
  res.setHeader('Content-Security-Policy', PLAYER_CSP)
  res.sendFile(path.join(__dirname, 'public', 'am-player.html'))
})

// Player in-browser (engine Alight Motion jalan di browser user, realtime 60fps).
// Butuh 'unsafe-eval' (runtime Vue di vendor/nanovg) + blob: media — CSP khusus halaman ini saja.
const PLAYER_CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob:",
  "media-src 'self' data: blob: https:",
  "connect-src 'self' https: blob: data:",
  "worker-src 'self' blob:",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'"
].join('; ')
app.get(['/player', '/am-player'], (req, res) => {
  res.setHeader('Content-Security-Policy', PLAYER_CSP)
  res.sendFile(path.join(__dirname, 'public', 'am-player.html'))
})

// preset contoh yang di-auto-load app player (mis. /preset/Beraksi.xml)
app.get('/preset/:file', (req, res) => {
  const name = path.basename(String(req.params.file || ''))
  if (!/^[A-Za-z0-9._-]+\.xml$/.test(name)) return res.status(404).end()
  res.sendFile(path.join(__dirname, 'public', 'samples', name), (err) => {
    if (err && !res.headersSent) res.status(404).end()
  })
})

// media contoh (dipakai saat media preset tidak ketemu) — proxy + cache dari resolver
const axios = require('axios')
const fsMod = require('fs')
const cryptoMod = require('crypto')
const SAMPLE_DIR = path.join(__dirname, 'data', 'preset-cache', 'samplemedia')
try { fsMod.mkdirSync(SAMPLE_DIR, { recursive: true }) } catch {}
app.get('/samplemedia/:file', async (req, res) => {
  const name = path.basename(String(req.params.file || ''))
  if (!/^[A-Za-z0-9._-]+\.(webp|png|jpg|jpeg|gif|mp4|webm)$/i.test(name)) return res.status(404).end()
  const f = path.join(SAMPLE_DIR, cryptoMod.createHash('sha256').update(name).digest('hex').slice(0, 32) + path.extname(name))
  try { if (fsMod.statSync(f).size > 0) { res.setHeader('Cache-Control', 'public, max-age=86400'); return res.sendFile(f) } } catch {}
  const up = (process.env.AM_XML_RESOLVER || 'https://am.zervida.my.id') + '/samplemedia/' + encodeURIComponent(name)
  const tmp = f + '.' + process.pid + '.part'
  try {
    const r = await axios.get(up, { responseType: 'stream', timeout: 60000, maxContentLength: 64 * 1024 * 1024, headers: { 'user-agent': 'Mozilla/5.0 (am-panel)' } })
    await new Promise((ok, no) => { const ws = fsMod.createWriteStream(tmp); r.data.pipe(ws); ws.on('finish', ok); ws.on('error', no); r.data.on('error', no) })
    fsMod.renameSync(tmp, f)
    res.setHeader('Cache-Control', 'public, max-age=86400')
    return res.sendFile(f)
  } catch (e) {
    try { fsMod.rmSync(tmp, { force: true }) } catch {}
    return res.status(e.response && e.response.status === 404 ? 404 : 502).end()
  }
})

app.use('/api', apiRoutes)

// JSON error handler: body rusak / payload kebesaran balas JSON rapi, bukan HTML stack.
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err)
  const status = err.status || err.statusCode || 500
  if (status === 413) {
    return res.status(413).json({ success: false, message: 'payload lewat batas (maks 16kb).' })
  }
  if (err.type === 'entity.parse.failed' || status === 400) {
    return res.status(400).json({ success: false, message: 'body json gak valid.' })
  }
  console.error('[error]', err.message)
  return res.status(status >= 400 && status < 600 ? status : 500).json({ success: false, message: 'terjadi kesalahan di server.' })
})

app.listen(PORT, () => {
  console.log(`server jalan di http://localhost:${PORT}`)
})
