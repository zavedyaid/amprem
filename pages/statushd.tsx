import { useCallback, useEffect, useRef, useState } from 'react'
import Shell from '@/components/Shell'

type Session = {
  code: string
  title: string
  width: number
  height: number
  duration: number
  size: number
  fps: number
  audio: boolean
  wa: string
  job: { state: string; percent: number; quality: string | null; result?: string | null }
  result: string | null
}

type Job = { state: string; percent: number; result?: string | null; error?: string | null }

const fmtBytes = (b: number) => {
  if (!b) return '?'
  if (b >= 1073741824) return (b / 1073741824).toFixed(2) + ' GB'
  if (b >= 1048576) return (b / 1048576).toFixed(1) + ' MB'
  return (b / 1024).toFixed(0) + ' KB'
}

const fmtDur = (s: number) => {
  s = Math.max(0, Math.round(s || 0))
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')
}

export default function StatusHD() {
  const [codeInput, setCodeInput] = useState('')
  const [code, setCode] = useState('')
  const [session, setSession] = useState<Session | null>(null)
  const [title, setTitle] = useState('VIDEO')
  const [sourceUrl, setSourceUrl] = useState('')
  const [resultUrl, setResultUrl] = useState('')
  const [resultBase, setResultBase] = useState('')
  const [wa, setWa] = useState('')
  const [opened, setOpened] = useState(false)
  const [pick, setPick] = useState(false)
  const [progress, setProgress] = useState(false)
  const [done, setDone] = useState(false)
  const [percent, setPercent] = useState(0)
  const [statusText, setStatusText] = useState('Bot lagi proses…')
  const [statusErr, setStatusErr] = useState(false)
  const [codeError, setCodeError] = useState('')
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current)
  }, [])

  const setStatus = (text: string, error = false) => {
    setStatusText(text)
    setStatusErr(error)
  }

  const finish = useCallback((job: Job) => {
    setPick(false)
    setProgress(false)
    setDone(true)
    const base = job.result || ''
    setResultBase(base)
    setResultUrl(base + '&t=' + Date.now())
  }, [])

  const poll = useCallback(
    (c: string) => {
      if (timer.current) clearTimeout(timer.current)
      const tick = async () => {
        try {
          const res = await fetch('/statushd/api/status?code=' + encodeURIComponent(c))
          const job = (await res.json().catch(() => ({}))) as Job & { error?: string }
          if (!res.ok) throw new Error(job.error || 'HTTP ' + res.status)
          if (job.state === 'done' && job.result) return finish(job)
          if (job.state === 'error') {
            setProgress(true)
            setStatus('Render gagal: ' + (job.error || 'tidak diketahui') + ' — coba kualitas lain.', true)
            setPercent(0)
            return
          }
          setProgress(true)
          setPercent(job.percent || 0)
          setStatus(job.state === 'queued' ? 'Antrian render — sebentar lagi…' : 'Bot lagi proses… ' + (job.percent || 0) + '%')
          timer.current = setTimeout(tick, 1500)
        } catch (e) {
          setStatus(String((e as Error).message || e), true)
          timer.current = setTimeout(tick, 3000)
        }
      }
      tick()
    },
    [finish]
  )

  const open = useCallback(
    async (raw: string) => {
      const c = String(raw || '').trim().toUpperCase()
      if (!/^[A-Z0-9]{4,10}$/.test(c)) {
        inputRef.current?.focus()
        return
      }
      setCode(c)
      setCodeError('')
      try {
        const res = await fetch('/statushd/api/session?code=' + encodeURIComponent(c))
        const s = (await res.json().catch(() => ({}))) as Session & { error?: string }
        if (!res.ok) throw new Error(s.error || 'HTTP ' + res.status)
        setSession(s)
        setWa(s.wa)
        localStorage.setItem('statushd:last', c)
        setOpened(true)
        setTitle((s.title || 'VIDEO').toUpperCase())
        setSourceUrl('/statushd/api/source?code=' + encodeURIComponent(c))
        if (s.job && s.job.state === 'done' && s.result) return finish({ ...s.job, result: s.result })
        if (s.job && (s.job.state === 'rendering' || s.job.state === 'queued')) {
          setPick(false)
          return poll(c)
        }
        setPick(true)
      } catch (e) {
        setCodeError(String((e as Error).message || e))
      }
    },
    [finish, poll]
  )

  const start = async (quality: string) => {
    try {
      setPick(false)
      setDone(false)
      setProgress(true)
      setPercent(0)
      setStatus('Menyerahkan ke bot…')
      const res = await fetch('/statushd/api/render', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, quality })
      })
      const j = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) throw new Error(j.error || 'HTTP ' + res.status)
      poll(code)
    } catch (e) {
      setPick(true)
      setProgress(true)
      setStatus(String((e as Error).message || e), true)
    }
  }

  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get('code')
    const saved = fromUrl || localStorage.getItem('statushd:last')
    if (saved) {
      setCodeInput(String(saved).toUpperCase())
      if (fromUrl) open(saved)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const buildWa = (c: string) => 'https://wa.me/' + wa + '?text=' + encodeURIComponent('.statushd ' + c)

  const tags: string[] = []
  if (session) {
    tags.push(session.width + '×' + session.height)
    if (session.duration) tags.push(fmtDur(session.duration))
    tags.push(fmtBytes(session.size))
    if (session.audio) tags.push('audio')
  }

  return (
    <Shell
      variant="statushd"
      meta={{
        title: 'Status HD — ZaveDown',
        description: 'Video dinaikkan ke 1080p/720p 60fps — hasil dikirim balik lewat bot WhatsApp.',
        ogImage: '/og.png',
        ogAlt: 'Status HD — ZaveDown'
      }}
    >
      <div className="hd">
        <div className="wrap">
          <header>
            <div className="mark">HD</div>
            <div>
              <h1>STATUS HD</h1>
              <div className="sub">Video dinaikkan ke 1080p/720p 60fps — hasil dikirim balik lewat bot WhatsApp.</div>
            </div>
          </header>

          {!opened && (
            <div className="card">
              <h2>MASUKKAN KODE</h2>
              <label>Kode dari bot (.statushd)</label>
              <input
                ref={inputRef}
                inputMode="text"
                autoComplete="off"
                placeholder="A1B2C3"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') open(codeInput)
                }}
              />
              <button className="primary block" style={{ marginTop: 12 }} onClick={() => open(codeInput)}>
                Buka video
              </button>
              {codeError && <div className="status-line err" style={{ marginTop: 8 }}>{codeError}</div>}
              <div className="hint">
                Belum punya kode? Upload videonya di app <b>ZaveDown</b> → menu <b>Status HD</b>; kodenya muncul di sana.
                Bisa juga kirim video ke bot dengan caption <b>.statushd</b>.
              </div>
            </div>
          )}

          {opened && (
            <div className="card">
              <h2>{title}</h2>
              <video src={sourceUrl} controls playsInline preload="metadata" />
              <div className="meta">
                {tags.map((t, i) => (
                  <span key={t + i} className={'tag' + (i === 0 ? ' hot' : '')}>{t}</span>
                ))}
              </div>

              {pick && (
                <div>
                  <h2 style={{ marginTop: 14 }}>PILIH KUALITAS</h2>
                  <div className="row">
                    <button className="primary" onClick={() => start('1080p60')}>1080p 60fps</button>
                    <button onClick={() => start('720p60')}>720p 60fps</button>
                  </div>
                  <div className="hint">Upscale 2× (lanczos + hqdn3d + unsharp). Semakin tinggi kualitas, semakin lama render.</div>
                </div>
              )}

              {progress && (
                <div>
                  <div className="bar"><div style={{ width: percent + '%' }} /></div>
                  <div className={'status-line' + (statusErr ? ' err' : '')}>{statusText}</div>
                </div>
              )}

              {done && (
                <div>
                  <h2 style={{ marginTop: 14 }}>SELESAI</h2>
                  <video src={resultUrl} controls playsInline preload="metadata" />
                  <div className="row">
                    <button className="primary" onClick={() => window.open(buildWa(code), '_blank')}>Kirim ke WhatsApp</button>
                    <button onClick={() => { window.location.href = resultBase + '&download=1' }}>Download</button>
                  </div>
                  <div className="hint">Tombol WhatsApp membuka chat bot dengan kode sudah terisi — tinggal tekan kirim.</div>
                </div>
              )}
            </div>
          )}

          <div className="card">
            <h2>BIAR TIDAK KEKOMPRES</h2>
            <ol>
              <li>Tekan <b>Kirim ke WhatsApp</b>, lalu kirim pesan yang sudah terisi ke bot. Bot membalas videonya.</li>
              <li>Di WhatsApp: <b>Setelan → Penyimpanan dan data → Kualitas unggahan media → HD</b>. Ini wajib, kalau tidak WhatsApp menurunkan kualitas.</li>
              <li>Jangan tambah <b>stiker, teks, emoji, atau filter</b> di videonya — semua itu memaksa WhatsApp re-encode.</li>
              <li>Jangan upload ulang dari galeri. Dari chat, <b>tekan lama video → Teruskan → Status</b>.</li>
              <li>Status video dibatasi <b>±60 detik</b>; kalau lebih, potong dulu sebelum kirim ke bot.</li>
            </ol>
          </div>

          <footer>ZaveDown × Rikka-MD · render di server, tanpa aplikasi tambahan.</footer>
        </div>
      </div>
    </Shell>
  )
}
