const fs = require('node:fs')
const path = require('node:path')
const sd = require('../../../lib/statushd')

// Upload video dari app = raw stream → jangan di-parse body parser Next.
export const config = { api: { bodyParser: false } }

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ error: 'method tidak didukung' })
  }

  const code = sd.newCode()
  const dir = sd.dirFor(code)
  fs.mkdirSync(dir, { recursive: true })
  const temp = path.join(dir, 'upload.bin')
  const cleanup = () => {
    try {
      fs.rmSync(dir, { recursive: true, force: true })
    } catch {}
  }

  const declared = Number(req.headers['content-length'] || 0)
  if (declared && declared > sd.MAX_BYTES) {
    cleanup()
    return res.status(413).json({ error: `Video maksimal ${Math.round(sd.MAX_BYTES / 1048576)} MB` })
  }

  let bytes = 0
  let tooBig = false
  const out = fs.createWriteStream(temp)
  const finished = new Promise((resolve, reject) => {
    req.on('data', (chunk) => {
      bytes += chunk.length
      if (bytes > sd.MAX_BYTES && !tooBig) {
        tooBig = true
        req.unpipe(out)
        out.end(() => reject(new Error('too-big')))
      }
    })
    req.on('aborted', () => reject(new Error('aborted')))
    req.on('error', reject)
    out.on('error', reject)
    out.on('finish', resolve)
  })
  req.pipe(out)

  try {
    await finished
  } catch (error) {
    cleanup()
    if (tooBig) return res.status(413).json({ error: `Video maksimal ${Math.round(sd.MAX_BYTES / 1048576)} MB` })
    return res.status(400).json({ error: 'Upload gagal / terputus' })
  }

  if (tooBig || bytes === 0) {
    cleanup()
    return res.status(413).json({ error: 'Video kosong atau terlalu besar' })
  }

  const info = await sd.probe(temp)
  if (!info || !info.width || !info.height) {
    cleanup()
    return res.status(422).json({ error: 'File bukan video yang bisa dibaca' })
  }
  if (info.duration > sd.MAX_SECONDS) {
    cleanup()
    return res.status(413).json({ error: `Durasi maksimal ${Math.round(sd.MAX_SECONDS / 60)} menit` })
  }

  fs.renameSync(temp, path.join(dir, 'source.mp4'))
  const meta = {
    code,
    title: String(req.query.title || info.width + '×' + info.height).slice(0, 80),
    source: 'app',
    createdAt: new Date().toISOString(),
    width: info.width,
    height: info.height,
    duration: info.duration,
    size: bytes,
    fps: info.fps || 0,
    audio: info.audio,
  }
  sd.writeJson(path.join(dir, 'session.json'), meta)
  return res.json({
    code,
    ...meta,
    wa: sd.WA_NUMBER,
    qualities: Object.entries(sd.QUALITIES).map(([key, value]) => ({ key, label: value.label })),
  })
}
