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
