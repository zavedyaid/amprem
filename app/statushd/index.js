/**
 * Status HD — web side.
 *
 * Flow (end to end):
 *   1. In WhatsApp, send/reply a video to the bot with `.statushd`.
 *      The bot stores it in SPOOL/<CODE>/ and replies with the code + this page.
 *   2. Here: preview the video, pick 1080p60 or 720p60.
 *   3. The render queue upscales it with ffmpeg (lanczos + hqdn3d + unsharp)
 *      and reports progress while the bot shows "lagi proses".
 *   4. Result page has a button that opens the WhatsApp chat with
 *      `.statushd <CODE>` prefilled; sending it makes the bot deliver the file.
 *
 * The spool is shared with the bot process through the filesystem
 * (default: /root/am/data/statushd), so no database or extra service is needed.
 */
const express = require('express')
const fs = require('node:fs')
const path = require('node:path')
const { spawn, execFile } = require('node:child_process')
const { promisify } = require('node:util')

const execFileAsync = promisify(execFile)

const SPOOL = process.env.STATUSDH_DIR || path.join(__dirname, '..', '..', 'data', 'statushd')
const WA_NUMBER = process.env.STATUSDH_WA || '84899084251'
const MAX_SECONDS = Number(process.env.STATUSDH_MAX_SECONDS || 300)
const MAX_BYTES = Number(process.env.STATUSDH_MAX_BYTES || 200 * 1024 * 1024)

const QUALITIES = {
  '1080p60': { height: 1080, fps: 60, crf: 23, maxrate: '5M', label: '1080p 60fps' },
  '720p60': { height: 720, fps: 60, crf: 22, maxrate: '3M', label: '720p 60fps' },
}

// "1080p" = sisi pendek: video portrait tetap 1080x1920 (dulu turun ke 608x1080).
const scaleFilter = (side) =>
  `scale=w='if(gte(iw,ih),-2,min(iw,${side}))':h='if(gte(iw,ih),min(ih,${side}),-2)':flags=lanczos`

// AAC dari MediaMuxer app kadang berubah layout jadi LFE+LFE2 di ekor → render mati.
async function audioTailBreak(file) {
  try {
    const { stdout } = await execFileAsync(
      'ffprobe',
      [
        '-v', 'error', '-select_streams', 'a:0', '-show_frames',
        '-show_entries', 'frame=pts_time,pkt_dts_time,channel_layout',
        '-of', 'json', file,
      ],
      { maxBuffer: 32 * 1024 * 1024 },
    )
    const frames = JSON.parse(stdout).frames || []
    for (const f of frames) {
      if (!/lfe|unknown/i.test(String(f.channel_layout || ''))) continue
      const t = Number(f.pts_time || f.pkt_dts_time)
      if (Number.isFinite(t) && t > 1) return t
    }
    return null
  } catch {
    return null
  }
}

const CODE_RE = /^[A-Z0-9]{4,10}$/

/** code -> { state, percent, quality, error, startedAt, finishedAt } */
const jobs = new Map()
let queue = Promise.resolve()

const router = express.Router()

fs.mkdirSync(SPOOL, { recursive: true })

function dirFor(code) {
  return path.join(SPOOL, code)
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}

function writeJson(file, value) {
  const tmp = `${file}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2))
  fs.renameSync(tmp, file)
}

function pickCode(req) {
  const raw = String(req.query.code || req.body?.code || '').trim().toUpperCase()
  if (!CODE_RE.test(raw)) return null
  return raw
}

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
function newCode() {
  for (let attempt = 0; attempt < 20; attempt++) {
    let code = ''
    for (let i = 0; i < 6; i++) code += ALPHABET[Math.floor(Math.random() * ALPHABET.length)]
    if (!fs.existsSync(path.join(SPOOL, code))) return code
  }
  return `S${Date.now().toString(36).toUpperCase().slice(-5)}`
}

function sessionOf(code) {
  const dir = dirFor(code)
  const meta = readJson(path.join(dir, 'session.json'))
  if (!meta) return null
  return { dir, meta }
}

function jobState(code, dir) {
  const persisted = readJson(path.join(dir, 'render.json'))
  const live = jobs.get(code)
  const state = live?.state || persisted?.state || 'idle'
  return {
    state,
    percent: live?.percent ?? persisted?.percent ?? 0,
    quality: live?.quality || persisted?.quality || null,
    error: live?.error || persisted?.error || null,
    startedAt: live?.startedAt || persisted?.startedAt || null,
    finishedAt: live?.finishedAt || persisted?.finishedAt || null,
  }
}

function outFileFor(dir, quality) {
  return path.join(dir, `out-${quality}.mp4`)
}

function latestOut(dir, quality) {
  if (quality && QUALITIES[quality]) {
    const file = outFileFor(dir, quality)
    if (fs.existsSync(file)) return { file, quality }
  }
  for (const q of Object.keys(QUALITIES)) {
    const file = outFileFor(dir, q)
    if (fs.existsSync(file)) return { file, quality: q }
  }
  return null
}

async function probe(file) {
  try {
    const { stdout } = await execFileAsync('ffprobe', [
      '-v', 'error',
      '-print_format', 'json',
      '-show_format',
      '-show_streams',
      file,
    ], { maxBuffer: 4 * 1024 * 1024 })
    const json = JSON.parse(stdout)
    const video = (json.streams || []).find((s) => s.codec_type === 'video') || {}
    const audio = (json.streams || []).some((s) => s.codec_type === 'audio')
    return {
      width: Number(video.width) || 0,
      height: Number(video.height) || 0,
      duration: Number(json.format?.duration) || 0,
      size: Number(json.format?.size) || 0,
      fps: Number(String(video.avg_frame_rate || '0/0').split('/')[0]) || 0,
      audio,
    }
  } catch {
    return null
  }
}

/** Streams a file with Range support (video tags need this to seek). */
function streamFile(res, file, { download = false } = {}) {
  const stat = fs.statSync(file)
  const range = res.req.headers.range
  const name = path.basename(file)
  const headers = {
    'Content-Type': 'video/mp4',
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-store',
    ...(download ? { 'Content-Disposition': `attachment; filename="${name}"` } : {}),
  }

  if (range) {
    const match = /bytes=(\d*)-(\d*)/.exec(range)
    const start = match && match[1] ? Number(match[1]) : 0
    const end = match && match[2] ? Number(match[2]) : stat.size - 1
    if (start >= stat.size) {
      res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` })
      return res.end()
    }
    res.writeHead(206, {
      ...headers,
      'Content-Range': `bytes ${start}-${end}/${stat.size}`,
      'Content-Length': end - start + 1,
    })
    return fs.createReadStream(file, { start, end }).pipe(res)
  }

  res.writeHead(200, { ...headers, 'Content-Length': stat.size })
  return fs.createReadStream(file).pipe(res)
}

async function render(code, dir, quality, meta) {
  const spec = QUALITIES[quality]
  const input = path.join(dir, 'source.mp4')
  const output = outFileFor(dir, quality)
  const temp = `${output}.part.mp4`

  const state = {
    state: 'rendering',
    percent: 0,
    quality,
    startedAt: new Date().toISOString(),
  }
  jobs.set(code, state)
  writeJson(path.join(dir, 'render.json'), state)

  const breakAt = meta.audio ? await audioTailBreak(input) : null
  const limit = breakAt === null ? 0 : Math.max(0, breakAt - 0.2)
  const hasAudio = !!meta.audio && (breakAt === null || limit >= 1)

  const srcShort = Math.min(Number(meta.width) || 0, Number(meta.height) || 0)
  const parts = [scaleFilter(spec.height), 'hqdn3d=1:0.8:6:6']
  if (srcShort > spec.height) parts.push('unsharp=5:5:0.6:5:5:0.3')
  parts.push(`fps=${spec.fps}`)

  return new Promise((resolve) => {
    const args = [
      '-y', '-hide_banner', '-nostdin', '-loglevel', 'error',
      '-i', input,
      '-map', '0:v:0',
    ]
    if (hasAudio) args.push('-map', '0:a:0', '-af', 'aformat=channel_layouts=stereo')
    else args.push('-an')
    args.push(
      '-vf', parts.join(','),
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '23',
      '-maxrate', spec.maxrate, '-bufsize', `${parseInt(spec.maxrate, 10) * 2}M`,
      '-pix_fmt', 'yuv420p',
    )
    if (hasAudio) args.push('-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-ac', '2')
    if (limit > 0) args.push('-t', limit.toFixed(3))
    args.push('-movflags', '+faststart', '-progress', 'pipe:1', '-nostats', temp)

    const child = spawn('ffmpeg', args, { stdio: ['ignore', 'pipe', 'pipe'] })
    let stderr = ''
    const total = Math.min(Number(meta.duration) || 0, limit > 0 ? limit : Infinity) || 1
    const durationUs = Math.max(1, Math.round(total * 1_000_000))

    child.stdout.on('data', (chunk) => {
      for (const line of String(chunk).split('\n')) {
        const m = /out_time_us=(\d+)/.exec(line)
        if (m) {
          const pct = Math.min(99, Math.round((Number(m[1]) / durationUs) * 100))
          if (pct > state.percent) {
            state.percent = pct
            writeJson(path.join(dir, 'render.json'), state)
          }
        }
      }
    })
    child.stderr.on('data', (chunk) => {
      stderr += String(chunk)
      if (stderr.length > 4000) stderr = stderr.slice(-4000)
    })
    child.on('error', (error) => {
      stderr += String(error?.message || error)
    })
    child.on('close', (code_) => {
      const ok = code_ === 0 && fs.existsSync(temp) && fs.statSync(temp).size > 2048
      if (ok) {
        try {
          fs.renameSync(temp, output)
        } catch (error) {
          stderr += String(error?.message || error)
        }
      }
      try {
        if (fs.existsSync(temp)) fs.unlinkSync(temp)
      } catch {}

      const finished = {
        state: ok ? 'done' : 'error',
        percent: ok ? 100 : state.percent,
        quality,
        error: ok ? null : (stderr.trim().split('\n').pop() || 'ffmpeg gagal'),
        startedAt: state.startedAt,
        finishedAt: new Date().toISOString(),
      }
      jobs.set(code, finished)
      writeJson(path.join(dir, 'render.json'), finished)
      resolve(finished)
    })
  })
}

// ────────────────────────────────────────────────────────────── page + api ──

router.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '..', '..', 'public', 'statushd.html'))
})

router.post('/api/upload', async (req, res) => {
  const code = newCode()
  const dir = dirFor(code)
  fs.mkdirSync(dir, { recursive: true })
  const temp = path.join(dir, 'upload.bin')
  const cleanup = () => {
    try {
      fs.rmSync(dir, { recursive: true, force: true })
    } catch {}
  }

  const declared = Number(req.headers['content-length'] || 0)
  if (declared && declared > MAX_BYTES) {
    cleanup()
    return res.status(413).json({ error: `Video maksimal ${Math.round(MAX_BYTES / 1048576)} MB` })
  }

  let bytes = 0
  let tooBig = false
  const out = fs.createWriteStream(temp)
  const finished = new Promise((resolve, reject) => {
    req.on('data', (chunk) => {
      bytes += chunk.length
      if (bytes > MAX_BYTES && !tooBig) {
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
    if (tooBig) return res.status(413).json({ error: `Video maksimal ${Math.round(MAX_BYTES / 1048576)} MB` })
    return res.status(400).json({ error: 'Upload gagal / terputus' })
  }

  if (tooBig || bytes === 0) {
    cleanup()
    return res.status(413).json({ error: 'Video kosong atau terlalu besar' })
  }

  const info = await probe(temp)
  if (!info || !info.width || !info.height) {
    cleanup()
    return res.status(422).json({ error: 'File bukan video yang bisa dibaca' })
  }
  if (info.duration > MAX_SECONDS) {
    cleanup()
    return res.status(413).json({ error: `Durasi maksimal ${Math.round(MAX_SECONDS / 60)} menit` })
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
  writeJson(path.join(dir, 'session.json'), meta)
  return res.json({
    code,
    ...meta,
    wa: WA_NUMBER,
    qualities: Object.entries(QUALITIES).map(([key, value]) => ({ key, label: value.label })),
  })
})

router.get('/api/session', async (req, res) => {
  const code = pickCode(req)
  if (!code) return res.status(400).json({ error: 'Kode tidak valid' })
  const found = sessionOf(code)
  if (!found) return res.status(404).json({ error: 'Kode tidak ditemukan. Kirim video ke bot dulu dengan .statushd' })

  const { dir, meta } = found
  const source = path.join(dir, 'source.mp4')
  if (!fs.existsSync(source)) return res.status(410).json({ error: 'File sudah dihapus dari server' })

  const out = latestOut(dir, null)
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
    wa: WA_NUMBER,
    maxSeconds: MAX_SECONDS,
    qualities: Object.entries(QUALITIES).map(([key, value]) => ({ key, label: value.label })),
    job: jobState(code, dir),
    result: out ? `/statushd/api/result?code=${code}&quality=${out.quality}` : null,
  })
})

router.get('/api/source', (req, res) => {
  const code = pickCode(req)
  if (!code) return res.status(400).end()
  const found = sessionOf(code)
  if (!found) return res.status(404).end()
  const file = path.join(found.dir, 'source.mp4')
  if (!fs.existsSync(file)) return res.status(404).end()
  return streamFile(res, file)
})

router.get('/api/result', (req, res) => {
  const code = pickCode(req)
  if (!code) return res.status(400).end()
  const found = sessionOf(code)
  if (!found) return res.status(404).end()
  const quality = String(req.query.quality || '')
  const out = latestOut(found.dir, quality)
  if (!out) return res.status(404).json({ error: 'Belum ada hasil render' })
  res.setHeader('Content-Type', 'video/mp4')
  return streamFile(res, out.file, { download: req.query.download === '1' })
})

router.post('/api/render', async (req, res) => {
  const code = pickCode(req)
  if (!code) return res.status(400).json({ error: 'Kode tidak valid' })
  const quality = String(req.body?.quality || '').trim()
  if (!QUALITIES[quality]) {
    return res.status(400).json({ error: 'Pilih 1080p 60fps atau 720p 60fps' })
  }
  const found = sessionOf(code)
  if (!found) return res.status(404).json({ error: 'Kode tidak ditemukan' })
  const { dir, meta } = found
  const source = path.join(dir, 'source.mp4')
  if (!fs.existsSync(source)) return res.status(410).json({ error: 'File sumber sudah dihapus' })

  const stat = fs.statSync(source)
  if (stat.size > MAX_BYTES) {
    return res.status(413).json({ error: `Video terlalu besar (maks ${Math.round(MAX_BYTES / 1048576)} MB)` })
  }
  const info = meta.duration ? meta : await probe(source)
  if (!info?.duration) return res.status(422).json({ error: 'Durasi video tidak terbaca' })
  if (info.duration > MAX_SECONDS) {
    return res.status(413).json({ error: `Durasi maksimal ${Math.round(MAX_SECONDS / 60)} menit` })
  }

  const current = jobState(code, dir)
  if (current.state === 'rendering' || current.state === 'queued') {
    return res.json({ ok: true, job: current })
  }
  if (fs.existsSync(outFileFor(dir, quality))) {
    return res.json({ ok: true, job: { state: 'done', percent: 100, quality } })
  }

  const queued = {
    state: 'queued',
    percent: 0,
    quality,
    error: null,
    startedAt: null,
    finishedAt: null,
  }
  jobs.set(code, queued)
  writeJson(path.join(dir, 'render.json'), queued)

  // One render at a time — a 1080p60 upscale already eats the CPU.
  queue = queue
    .then(() => render(code, dir, quality, info))
    .catch((error) => {
      const failed = { state: 'error', percent: 0, quality, error: String(error?.message || error) }
      jobs.set(code, failed)
      writeJson(path.join(dir, 'render.json'), failed)
      return failed
    })

  return res.json({ ok: true, job: jobState(code, dir) })
})

router.get('/api/status', (req, res) => {
  const code = pickCode(req)
  if (!code) return res.status(400).json({ error: 'Kode tidak valid' })
  const found = sessionOf(code)
  if (!found) return res.status(404).json({ error: 'Kode tidak ditemukan' })
  const job = jobState(code, found.dir)
  const out = job.state === 'done' ? latestOut(found.dir, job.quality) : null
  return res.json({
    ...job,
    result: out ? `/statushd/api/result?code=${code}&quality=${out.quality}` : null,
    size: out ? fs.statSync(out.file).size : 0,
  })
})

module.exports = router
