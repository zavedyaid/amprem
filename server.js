const express = require('express')
const next = require('next')

const dev = process.env.NODE_ENV !== 'production'
const nextApp = next({ dev })
const handle = nextApp.getRequestHandler()

const PORT = Number(process.env.PORT || 3300)

nextApp.prepare().then(() => {
  const server = express()

  // body parser hanya untuk JSON/urlencoded; upload video statushd (raw stream)
  // tidak tersentuh karena content-type-nya bukan JSON.
  server.use(express.json())
  server.use(express.urlencoded({ extended: true }))

  // Status HD: API upload/render/stream (ffmpeg) tetap di Express.
  // Halaman /statushd sendiri dilayani Next (pages/statushd.tsx).
  server.use('/statushd', require('./app/statushd'))

  // semua halaman & API JSON (/api/*) dilayani Next (pages/, pages/api/)
  server.all('*', (req, res) => handle(req, res))

  server.listen(PORT, () => {
    console.log(`server jalan di http://localhost:${PORT}`)
  })
})
