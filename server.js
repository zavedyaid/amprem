/**
 * am panel — Next.js custom server (Node http murni).
 * Semua halaman di pages/*.tsx, semua API di pages/api/*.js.
 * Tanpa express, tanpa file html statis.
 */
const http = require('node:http')
const next = require('next')

const dev = process.env.NODE_ENV !== 'production'
const PORT = Number(process.env.PORT || 3300)
const HOST = process.env.HOST || '0.0.0.0'

const app = next({ dev, dir: __dirname })
const handle = app.getRequestHandler()

app.prepare().then(() => {
  const server = http.createServer((req, res) => handle(req, res))
  server.listen(PORT, HOST, () => {
    console.log(`server jalan di http://${HOST}:${PORT}`)
  })
})
