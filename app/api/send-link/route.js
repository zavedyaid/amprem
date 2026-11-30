const express = require('express')
const auth = require('../../../lib/auth')
const { friendlyFirebaseError } = require('../../../lib/errors')
const emailquota = require('../../../lib/emailquota')
const users = require('../../../lib/users')

const router = express.Router()

router.post('/', async (req, res) => {
  const { email } = req.body
  if (!email || !email.includes('@') || !email.includes('.')) {
    return res.status(400).json({ success: false, message: 'email gak valid.' })
  }
  const em = email.trim().toLowerCase()
  const r = await auth.link(em)
  if (!r.ok) {
    // catat kalau kuota email Firebase habis, biar panel bisa ngingetin user lain
    if (emailquota.isQuotaError(r.why)) emailquota.markExhausted(r.why)
    return res.status(400).json({ success: false, message: friendlyFirebaseError(r.why), code: r.why })
  }

  // kuota akun baru dipotong kalau email benar-benar terkirim (bukan tiap percobaan)
  let sisa = null
  if (req.account) {
    const q = users.consumeQuota(req.account)
    sisa = q.sisa
    res.setHeader('X-Quota-Limit', String(q.quota))
    res.setHeader('X-Quota-Remaining', String(q.sisa))
  }
  return res.json({
    success: true,
    email: em,
    sisaKuota: sisa,
    message: `link dikirim ke ${em}. cek inbox / spam.`
      + (sisa === null ? '' : ` (sisa kuota aktivasi akun: ${sisa})`)
  })
})

module.exports = router