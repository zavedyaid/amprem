const express = require('express')
const path = require('path')
const apiRoutes = require('./app/api/route')

const app = express()
const PORT = 3300

app.use(require('cors')())
app.use(express.json())
app.use(express.urlencoded({ extended: true }))
app.use(express.static(path.join(__dirname, 'public'), {
  etag: true,
  lastModified: true,
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.html') || filePath.endsWith('.css') || filePath.endsWith('.js')) {
      res.setHeader('Cache-Control', 'no-cache, must-revalidate')
    }
  }
}))

app.use('/api', apiRoutes)

// Status HD: web page + render queue (ffmpeg) for the WhatsApp bot's .statushd
app.use('/statushd', require('./app/statushd'))

// halaman dokumentasi API
app.get('/docs', (req, res) => res.sendFile(path.join(__dirname, 'public', 'docs.html')))

app.listen(PORT, () => {
  console.log(`server jalan di http://localhost:${PORT}`)
})
