const express = require('express')
const emailquota = require('../../../lib/emailquota')

const router = express.Router()

// Publik & ringan: dipakai panel buat nampilin peringatan "kuota email habis".
router.get('/', (req, res) => {
  res.json({ success: true, ...emailquota.status() })
})

module.exports = router
