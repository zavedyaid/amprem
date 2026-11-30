const express = require('express')
const auth = require('../../../lib/auth')
const { friendlyFirebaseError } = require('../../../lib/errors')
const { completeActivation } = require('../../../lib/activate')

const router = express.Router()

// Aktivasi ulang TANPA kirim email baru — pakai refresh token sesi Alight yang
// disimpan browser setelah aktivasi pertama. Ini jalur penyelamat waktu kuota
// email magic link Firebase habis (paket gratis cuma 5 email/hari per project).
router.post('/', async (req, res) => {
  const refreshToken = String(req.body?.refreshToken || '').trim()
  if (refreshToken.length < 20) {
    return res.status(400).json({ success: false, message: 'sesi tersimpan tidak ditemukan atau tidak valid.' })
  }

  const r = await auth.re(refreshToken)
  if (!r.ok) {
    return res.status(400).json({
      success: false,
      message: 'sesi tersimpan sudah tidak berlaku (kedaluwarsa / dibatalkan). Silakan aktivasi lewat email lagi.',
      code: r.why
    })
  }

  const info = await auth.info(r.id)
  const user = info.user || null
  const premium = await auth.pro(r.id)

  const data = completeActivation({
    idToken: r.id,
    refreshToken: r.ref,
    uid: user?.localId || '-',
    email: user?.email || '',
    user,
    baru: false,
    premium,
    sumber: 'sesi'
  })

  return res.json({
    success: true,
    message: premium.ok
      ? 'aktivasi ulang berhasil (tanpa email), premium aktif.'
      : 'sesi masih valid, tapi premium belum aktif di server Alight.',
    data
  })
})

module.exports = router
