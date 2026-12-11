import type { NextApiRequest, NextApiResponse } from 'next'

const auth = require('../../lib/auth')
const { friendlyFirebaseError, friendlyCode } = require('../../lib/errors')

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ success: false, message: 'method tidak didukung' })
  }

  const { email } = req.body || {}
  if (!email || !String(email).includes('@') || !String(email).includes('.')) {
    return res.status(400).json({ success: false, message: 'email gak valid.' })
  }

  const em = String(email).trim().toLowerCase()
  const r = await auth.link(em)
  if (!r.ok) {
    return res.status(400).json({ success: false, message: friendlyFirebaseError(r.why), code: friendlyCode(r.why) })
  }
  return res.status(200).json({ success: true, email: em, message: `link dikirim ke ${em}. cek inbox / spam.` })
}
