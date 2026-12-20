import type { NextApiRequest, NextApiResponse } from 'next'

// lib/stats.js masih CommonJS (dipakai juga oleh bot/panel lain)
const { getStats } = require('../../lib/stats')

export default async function handler(_req: NextApiRequest, res: NextApiResponse) {
  const stats = await getStats()
  res.status(200).json({
    success: true,
    total: stats.total,
    today: stats.today,
    month: stats.month,
    monthName: stats.monthName,
    timestamp: new Date().toISOString()
  })
}
