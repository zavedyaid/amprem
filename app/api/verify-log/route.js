const express = require('express')
const fs = require('fs')
const path = require('path')

const router = express.Router()
const logFile = path.join(__dirname, '..', '..', '..', 'data', 'verify-log.jsonl')

// Jawaban mentah verifyPurchase berguna buat debug, tapi isinya data pengguna —
// jadi hanya boleh dibaca dari mesin ini sendiri.
router.get('/', (req, res) => {
  const ip = (req.ip || '').replace('::ffff:', '')
  // dari Cloudflare edge selalu ada cf-connecting-ip -> pasti bukan loopback asli
  const dariEdge = !!req.headers['cf-connecting-ip']
  if (dariEdge || !['127.0.0.1', '::1', 'localhost'].includes(ip)) {
    return res.status(403).json({ success: false, message: 'hanya bisa diakses dari server.' })
  }

  const limit = Math.min(Number(req.query.limit) || 5, 50)
  let rows = []
  try {
    if (fs.existsSync(logFile)) {
      rows = fs
        .readFileSync(logFile, 'utf8')
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .map((l) => {
          try {
            return JSON.parse(l)
          } catch {
            return null
          }
        })
        .filter(Boolean)
    }
  } catch (e) {
    return res.status(500).json({ success: false, message: e.message })
  }

  return res.json({ success: true, jumlah: rows.length, items: rows.slice(-limit) })
})

module.exports = router
