/**
 * Status HD core: spool, queue, ffmpeg render, streaming.
 * Dipakai pages/api/statushd/* (Next). Halaman: pages/statushd.tsx.
 *
 * SPOOL memakai process.cwd() (bukan __dirname) karena modul ini ikut
 * di-bundle webpack Next → __dirname menunjuk ke folder build, bukan repo.
 */
const fs = require('node:fs')
const path = require('node:path')
const { spawn, execFile } = require('node:child_process')
const { promisify } = require('node:util')

const execFileAsync = promisify(execFile)

const SPOOL = process.env.STATUSDH_DIR || path.join(process.env.VERCEL ? '/tmp' : process.cwd(), 'data', 'statushd')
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

try { fs.mkdirSync(SPOOL, { recursive: true }) } catch {}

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

function pickCode(raw) {
  const code = String(raw || '').trim().toUpperCase()
  if (!CODE_RE.test(code)) return null
  return code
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
function streamFile(req, res, file, { download = false } = {}) {
  const stat = fs.statSync(file)
  const range = req.headers.range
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

function enqueue(code, dir, quality, meta) {
  queue = queue
    .then(() => render(code, dir, quality, meta))
    .catch((error) => {
      const failed = { state: 'error', percent: 0, quality, error: String(error?.message || error) }
      jobs.set(code, failed)
      writeJson(path.join(dir, 'render.json'), failed)
      return failed
    })
  return queue
}

module.exports = {
  SPOOL,
  WA_NUMBER,
  MAX_SECONDS,
  MAX_BYTES,
  QUALITIES,
  pickCode,
  newCode,
  dirFor,
  readJson,
  writeJson,
  sessionOf,
  jobState,
  outFileFor,
  latestOut,
  probe,
  streamFile,
  render,
  enqueue,
}
