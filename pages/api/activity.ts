import type { NextApiRequest, NextApiResponse } from 'next'

const { getRecentActivity } = require('../../lib/stats')

/**
 * GET /api/activity?after=<iso>
 * Feed aktivasi terbaru untuk toast di halaman utama. Email sudah disensor
 * oleh lib/stats.js. `after` = timestamp terakhir yang sudah dilihat klien.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const after = String(req.query.after || '')
  const items = (await getRecentActivity(20)).filter(
    (it: { ts: string }) => !after || new Date(it.ts) > new Date(after)
  )
  res.status(200).json({ items, now: new Date().toISOString() })
}
