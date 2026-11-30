const express = require('express')
const security = require('../../../lib/security')
const users = require('../../../lib/users')

const router = express.Router()

// Status pertahanan panel — isinya IP pengunjung, jadi hanya dari mesin ini.
router.get('/', (req, res) => {
  const ip = (req.ip || '').replace('::ffff:', '')
  const dariEdge = !!req.headers['cf-connecting-ip']
  if (dariEdge || !['127.0.0.1', '::1', 'localhost'].includes(ip)) {
    return res.status(403).json({ success: false, message: 'hanya bisa diakses dari server.' })
  }
  const r = security.report()
  return res.json({
    success: true,
    timestamp: new Date().toISOString(),
    batas: {
      rateLimitPanel: '5 request / 10 menit per ip',
      rateLimitApi: '5 request / 10 menit per api key',
      login: '8 percobaan / 10 menit per ip',
      register: '3 akun / jam per ip',
      kuotaAktivasi: `${users.ACCOUNT_LIMIT} aktivasi / akun / hari`
    },
    autoBan: r.aturan,
    ipTerpantau: r.ipTerpantau,
    ipDiblokir: r.ipDiblokir,
    items: r.items
  })
})

module.exports = router
