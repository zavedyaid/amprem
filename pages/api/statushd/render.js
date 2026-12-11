const fs = require('node:fs')
const path = require('node:path')
const sd = require('../../../lib/statushd')

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ error: 'method tidak didukung' })
  }
  const body = req.body || {}
  const code = sd.pickCode(body.code)
  if (!code) return res.status(400).json({ error: 'Kode tidak valid' })
  const quality = String(body.quality || '').trim()
  if (!sd.QUALITIES[quality]) {
    return res.status(400).json({ error: 'Pilih 1080p 60fps atau 720p 60fps' })
  }
  const found = sd.sessionOf(code)
  if (!found) return res.status(404).json({ error: 'Kode tidak ditemukan' })
  const { dir, meta } = found
  const source = path.join(dir, 'source.mp4')
  if (!fs.existsSync(source)) return res.status(410).json({ error: 'File sumber sudah dihapus' })

  const stat = fs.statSync(source)
  if (stat.size > sd.MAX_BYTES) {
    return res.status(413).json({ error: `Video terlalu besar (maks ${Math.round(sd.MAX_BYTES / 1048576)} MB)` })
  }
  const info = meta.duration ? meta : await sd.probe(source)
  if (!info?.duration) return res.status(422).json({ error: 'Durasi video tidak terbaca' })
  if (info.duration > sd.MAX_SECONDS) {
    return res.status(413).json({ error: `Durasi maksimal ${Math.round(sd.MAX_SECONDS / 60)} menit` })
  }

  const current = sd.jobState(code, dir)
  if (current.state === 'rendering' || current.state === 'queued') {
    return res.json({ ok: true, job: current })
  }
  if (fs.existsSync(sd.outFileFor(dir, quality))) {
    return res.json({ ok: true, job: { state: 'done', percent: 100, quality } })
  }

  sd.writeJson(path.join(dir, 'render.json'), {
    state: 'queued',
    percent: 0,
    quality,
    error: null,
    startedAt: null,
    finishedAt: null,
  })
  sd.enqueue(code, dir, quality, info)

  return res.json({ ok: true, job: sd.jobState(code, dir) })
}
