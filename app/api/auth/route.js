const express = require('express')
const users = require('../../../lib/users')

const router = express.Router()

// POST /api/auth/register { email, password }
router.post('/register', (req, res) => {
  const { email, password } = req.body || {}
  const r = users.createUser({ email, password })
  if (!r.ok) return res.status(400).json({ success: false, message: r.message })
  return res.json({
    success: true,
    message: 'akun dibuat. simpan api key kamu baik-baik.',
    token: users.signToken(r.user.id),
    user: users.publicUser(r.user)
  })
})

// POST /api/auth/login { email, password }
router.post('/login', (req, res) => {
  const { email, password } = req.body || {}
  const r = users.login({ email, password })
  if (!r.ok) return res.status(401).json({ success: false, message: r.message })
  return res.json({
    success: true,
    message: 'berhasil masuk.',
    token: users.signToken(r.user.id),
    user: users.publicUser(r.user)
  })
})

// GET /api/auth/me
router.get('/me', users.requireToken, (req, res) => {
  res.json({ success: true, user: users.publicUser(req.account) })
})

// POST /api/auth/rotate -> ganti api key
router.post('/rotate', users.requireToken, (req, res) => {
  const u = users.rotateApiKey(req.account.id)
  res.json({ success: true, message: 'api key baru dibuat. yang lama langsung mati.', user: users.publicUser(u) })
})

module.exports = router
