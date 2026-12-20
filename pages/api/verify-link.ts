import type { NextApiRequest, NextApiResponse } from 'next'

const auth = require('../../lib/auth')
const { friendlyFirebaseError, friendlyCode } = require('../../lib/errors')
const { recordActivation, getStats } = require('../../lib/stats')
const { cariKedaluwarsa, labelKedaluwarsa } = require('../../lib/expiry')

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ success: false, message: 'method tidak didukung' })
  }

  const { email, magicLink } = req.body || {}
  if (!email || !String(email).includes('@')) {
    return res.status(400).json({ success: false, message: 'email wajib diisi.' })
  }
  if (!magicLink || !String(magicLink).trim()) {
    return res.status(400).json({ success: false, message: 'link dari email wajib diisi.' })
  }

  const em = String(email).trim().toLowerCase()
  const v = await auth.auth(em, String(magicLink).trim())
  if (!v.ok) {
    return res.status(400).json({ success: false, message: friendlyFirebaseError(v.why), code: friendlyCode(v.why) })
  }

  const uid = v.uid || v.user?.localId || '-'
  const premium = await auth.pro(v.id)
  const stats = premium.ok
    ? await recordActivation({ email: v.user?.email || em, uid: v.uid, order: premium.order || null })
    : await getStats()

  const now = new Date()
  const until = new Date()
  until.setFullYear(until.getFullYear() + 1)
  const bulan = (d: Date) => {
    const n = d.toLocaleDateString('id-ID', { month: 'long' })
    return n.charAt(0).toUpperCase() + n.slice(1)
  }
  const validUntilLabel = `${until.getDate()} ${bulan(until)} ${until.getFullYear()}`

  // Masa aktif asli datang dari verifyPurchase (expiryTimeMillis), BUKAN dari panel.
  // AM_SHOW_PANEL_ESTIMATE=on -> paksa tampilkan perkiraan panel (untuk debugging).
  const serverMs = cariKedaluwarsa(premium.r)
  const serverLabel = labelKedaluwarsa(serverMs)
  const tampilPerkiraanPanel = /^(1|on|true|yes)$/i.test(String(process.env.AM_SHOW_PANEL_ESTIMATE || ''))
  const displayUntil = tampilPerkiraanPanel ? validUntilLabel : serverLabel || validUntilLabel
  const displaySource = tampilPerkiraanPanel || !serverLabel ? 'panel' : 'server'
  const altUntil = displaySource === 'server' ? validUntilLabel : serverLabel || null
  const validUntilTimestamp = serverMs || until.getTime()

  return res.status(200).json({
    success: true,
    message: premium.ok ? 'verifikasi berhasil, premium aktif.' : 'login berhasil, aktivasi premium gagal.',
    data: {
      stats,
      uid: v.uid,
      email: v.user?.email || em,
      emailVerified: v.user?.emailVerified ?? true,
      displayName: v.user?.displayName || null,
      photoUrl: v.user?.photoUrl || null,
      createdAt: v.user?.createdAt ? new Date(Number(v.user.createdAt)).toISOString() : null,
      lastLoginAt: v.user?.lastLoginAt ? new Date(Number(v.user.lastLoginAt)).toISOString() : now.toISOString(),
      isNewUser: v.baru,
      status: premium.ok ? 'ACTIVE' : 'INACTIVE',
      membershipStatus: premium.ok ? 'PREMIUM_ACTIVE' : 'LOGIN_ONLY',
      planName: 'Alight Motion Pro / Member',
      subscriptionType: 'Yearly VIP License',
      orderId: premium.order || null,
      activatedAt: now.toISOString(),
      validUntil: displayUntil,
      validUntilLabel,
      validUntilTimestamp,
      displayUntil,
      displaySource,
      altUntil,
      panelEstimate: tampilPerkiraanPanel,
      serverExpiry: serverMs ? { ms: serverMs, tanggal: new Date(serverMs).toISOString(), label: serverLabel } : null,
      tokenType: 'Bearer',
      idToken: v.id,
      refreshToken: v.ref,
      premiumResponse: premium.r || null,
      premiumError: premium.ok ? null : (premium.why || 'server Alight tidak mengembalikan data'),
      profile: v.user || null
    }
  })
}
