const express = require('express')
const auth = require('../../../lib/auth')
const { friendlyFirebaseError } = require('../../../lib/errors')
const { completeActivation } = require('../../../lib/activate')

const router = express.Router()

// Aktivasi jalur normal: verifikasi magic link dari email, lalu pasang premium.
// Bentuk respons & tanggal diurus lib/activate.js (dipakai bareng dengan /api/relink).
router.post('/', async (req, res) => {
  const { email, magicLink } = req.body
  if (!email || !email.includes('@')) {
    return res.status(400).json({ success: false, message: 'email wajib diisi.' })
  }
  if (!magicLink || !magicLink.trim()) {
    return res.status(400).json({ success: false, message: 'link dari email wajib diisi.' })
  }

  const em = email.trim().toLowerCase()
  const v = await auth.auth(em, magicLink.trim())
  if (!v.ok) {
    return res.status(400).json({ success: false, message: friendlyFirebaseError(v.why), code: v.why })
  }

  const premium = await auth.pro(v.id)
  const data = completeActivation({
    idToken: v.id,
    refreshToken: v.ref,
    uid: v.uid || v.user?.localId || '-',
    email: em,
    user: v.user,
    baru: v.baru,
    premium,
    sumber: 'magic-link'
  })

  return res.json({
    success: true,
    message: premium.ok ? 'verifikasi berhasil, premium aktif.' : 'login berhasil, aktivasi premium gagal.',
    data
  })
})

module.exports = router
