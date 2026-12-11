const sd = require('../../../lib/statushd')

export default function handler(req, res) {
  const code = sd.pickCode(req.query.code)
  if (!code) return res.status(400).end()
  const found = sd.sessionOf(code)
  if (!found) return res.status(404).end()
  const quality = String(req.query.quality || '')
  const out = sd.latestOut(found.dir, quality)
  if (!out) return res.status(404).json({ error: 'Belum ada hasil render' })
  res.setHeader('Content-Type', 'video/mp4')
  return sd.streamFile(req, res, out.file, { download: req.query.download === '1' })
}
