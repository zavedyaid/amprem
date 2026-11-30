const express = require('express')
const { getRecentActivity } = require('../../../lib/stats')

const router = express.Router()

// Feed aktivasi buat notifikasi live di web.
// ?after=<ISO> -> hanya yang lebih baru dari itu. Email sudah disensor.
router.get('/', (req, res) => {
  const limit = Number(req.query.limit) || 10
  let items = getRecentActivity(limit)
  const after = req.query.after
  if (after) {
    const a = new Date(after).getTime()
    if (!isNaN(a)) items = items.filter(i => new Date(i.ts).getTime() > a)
  }
  res.json({ success: true, now: new Date().toISOString(), count: items.length, items })
})

module.exports = router
