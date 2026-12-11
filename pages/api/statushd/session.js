const fs = require('node:fs')
const path = require('node:path')
const sd = require('../../../lib/statushd')

export default function handler(req, res) {
  const code = sd.pickCode(req.query.code)
  if (!code) return res.status(400).json({ error: 'Kode tidak valid' })
  const found = sd.sessionOf(code)
  if (!found) return res.status(404).json({ error: 'Kode tidak ditemukan. Kirim video ke bot dulu dengan .statushd' })

  const { dir, meta } = found
  const source = path.join(dir, 'source.mp4')
  if (!fs.existsSync(source)) return res.status(410).json({ error: 'File sudah dihapus dari server' })

  const out = sd.latestOut(dir, null)
  const stat = fs.statSync(source)
  return res.json({
    code,
    title: meta.title || meta.fileName || 'Video',
    createdAt: meta.createdAt || null,
    width: meta.width || 0,
    height: meta.height || 0,
    duration: meta.duration || 0,
    size: stat.size,
    fps: meta.fps || 0,
    audio: meta.audio !== false,
    wa: sd.WA_NUMBER,
    maxSeconds: sd.MAX_SECONDS,
    qualities: Object.entries(sd.QUALITIES).map(([key, value]) => ({ key, label: value.label })),
    job: sd.jobState(code, dir),
    result: out ? `/statushd/api/result?code=${code}&quality=${out.quality}` : null,
  })
}
