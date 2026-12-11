import { useCallback, useEffect, useRef, useState } from 'react'
import Shell from '@/components/Shell'
import Brand from '@/components/Brand'
import {
  ActivityItem,
  Stats,
  VerifyData,
  fmt,
  getActivity,
  getStats,
  getStatus,
  sendLink,
  verifyLink
} from '@/lib/api'

type ToastItem = ActivityItem & { id: number; out?: boolean }

function timeAgo(iso: string) {
  const s = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000))
  if (s < 60) return 'baru saja'
  const m = Math.floor(s / 60)
  if (m < 60) return m + ' menit lalu'
  const h = Math.floor(m / 60)
  if (h < 24) return h + ' jam lalu'
  return Math.floor(h / 24) + ' hari lalu'
}

/** Angka statistik yang naik halus dari 0 ke nilai baru. */
function CountUp({ value }: { value?: number }) {
  const [shown, setShown] = useState(0)
  const target = value ?? 0
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      if (value === undefined) return
    }
    const dur = 750
    const t0 = performance.now()
    let raf = 0
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / dur)
      setShown(Math.round(target * (1 - Math.pow(1 - k, 3))))
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target, value])
  if (value === undefined) return <>–</>
  return <>{fmt(shown)}</>
}

export default function Home() {
  const [stats, setStats] = useState<Stats | null>(null)
  const [online, setOnline] = useState(false)
  const [srvText, setSrvText] = useState('…')
  const [step, setStep] = useState(1)
  const [email, setEmail] = useState('')
  const [sentTo, setSentTo] = useState('-')
  const [magicLink, setMagicLink] = useState('')
  const [msg1, setMsg1] = useState<{ text: string; ok: boolean } | null>(null)
  const [msg2, setMsg2] = useState<{ text: string; ok: boolean } | null>(null)
  const [busy1, setBusy1] = useState(false)
  const [busy2, setBusy2] = useState(false)
  const [result, setResult] = useState<VerifyData | null>(null)
  const [copied, setCopied] = useState(false)
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const lastAct = useRef<string | null>(null)
  const primed = useRef(false)
  const toastId = useRef(0)

  const loadStats = useCallback(async () => {
    const r = await getStats()
    if (r.ok) setStats(r.data)
  }, [])

  useEffect(() => {
    loadStats()
    getStatus().then((r) => {
      if (r.ok && r.data.status === 'online') {
        setOnline(true)
        setSrvText('API online')
      } else {
        setSrvText('offline')
      }
    })
  }, [loadStats])

  const pushToasts = useCallback((items: ActivityItem[]) => {
    const next = items.map((it) => ({ ...it, id: ++toastId.current }))
    setToasts((t) => [...t, ...next].slice(-4))
    for (const it of next) {
      setTimeout(() => setToasts((t) => t.map((x) => (x.id === it.id ? { ...x, out: true } : x))), 7000)
      setTimeout(() => setToasts((t) => t.filter((x) => x.id !== it.id)), 7320)
    }
  }, [])

  useEffect(() => {
    let stopped = false
    const poll = async () => {
      const r = await getActivity(lastAct.current)
      if (stopped || !r.ok) return
      const items = r.data.items || []
      if (!primed.current) {
        lastAct.current = items.length ? items[items.length - 1].ts : r.data.now
        primed.current = true
        return
      }
      if (items.length) {
        lastAct.current = items[items.length - 1].ts
        pushToasts(items)
        loadStats()
      }
    }
    poll()
    const id = setInterval(poll, 15000)
    const onVisible = () => {
      if (!document.hidden) poll()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      stopped = true
      clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [pushToasts, loadStats])

  // animasi tekan untuk semua tombol ber-class .btn (sama seperti versi HTML)
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const b = (e.target as Element | null)?.closest?.('.btn') as HTMLElement | null
      if (!b || (b as HTMLButtonElement).disabled) return
      b.classList.remove('tap')
      void b.offsetWidth
      b.classList.add('tap')
      setTimeout(() => b.classList.remove('tap'), 260)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [])

  const submitEmail = async () => {
    if (!email.includes('@')) return setMsg1({ text: 'email gak valid', ok: false })
    setBusy1(true)
    const r = await sendLink(email.trim())
    if (r.ok) {
      setMsg1({ text: 'link terkirim, cek email', ok: true })
      setSentTo(email.trim())
      setTimeout(() => setStep(2), 700)
    } else {
      setMsg1({ text: r.message || 'gagal', ok: false })
    }
    setBusy1(false)
  }

  const submitLink = async () => {
    if (!magicLink.trim()) return setMsg2({ text: 'link kosong', ok: false })
    setBusy2(true)
    const r = await verifyLink(sentTo, magicLink.trim())
    if (r.ok) {
      setResult(r.data)
      setStep(3)
    } else {
      setMsg2({ text: r.message || 'gagal', ok: false })
    }
    setBusy2(false)
  }

  const copyToken = () => {
    navigator.clipboard.writeText(result?.idToken || '')
    setCopied(true)
    setTimeout(() => setCopied(false), 1400)
  }

  const reset = () => {
    setMagicLink('')
    setStep(1)
  }

  const until =
    result?.validUntil || '-'
  const altUntil = (result as (VerifyData & { altUntil?: string }) | null)?.altUntil
  const raw = result ? JSON.stringify(result.premiumResponse || { error: result.premiumError || null }, null, 2) : '-'

  const stepClass = (i: number) => (i < step ? 'done' : i === step ? 'on' : '')

  return (
    <Shell
      meta={{
        title: 'am activate — Alight Motion Premium · by zavedya',
        description:
          'Aktifkan Alight Motion Premium gratis lewat magic link email. Tanpa password, tanpa perlu paham coding. Unofficial by zavedya.',
        ogImage: '/og.png',
        ogAlt: 'am activate — Aktifkan Alight Motion Premium, by zavedya',
        twitterDescription: 'Aktifkan Alight Motion Premium gratis lewat magic link email. Tanpa password, tanpa coding.'
      }}
    >
      <header className="top">
        <div className="bar">
          <Brand href="#top" label="activate" />
          <nav className="links">
            <a href="#form">Aktivasi</a>
            <a href="#panduan">Panduan</a>
            <a href="#faq">FAQ</a>
            <a href="/docs">Docs API</a>
          </nav>
          <a className="btn mdocs" href="/docs">Docs</a>
          <div className={`status${online ? ' online' : ''}`}>
            <i className="dot" />
            <span>{srvText}</span>
          </div>
        </div>
      </header>

      <div className="wrap" id="top">
        <section className="hero">
          <div>
            <span className="eyebrow">Layanan gratis · unofficial · oleh zavedya</span>
            <h1>
              Aktifkan Alight Motion <span className="r">Premium</span>
            </h1>
            <p className="lead">
              Magic link dikirim ke email kamu. Tanpa password, tanpa perlu paham coding — cukup tempel tautan, selesai.
            </p>
            <div className="cta">
              <a className="btn pri" href="#form">
                Mulai aktivasi <span className="arw">→</span>
              </a>
              <a className="btn" href="#panduan">Baca panduan</a>
            </div>
            <div className="foot-meta">
              <span>● <b>Tanpa</b> password</span>
              <span>● <b>Gratis</b> dipakai</span>
              <span>● <b>Reverse</b> engineered</span>
            </div>
          </div>

          <aside className="term">
            <div className="tbar">
              Activity ledger{' '}
              <span className="live">
                <i className="dot" />
                live
              </span>
            </div>
            <div className="trow">
              <span className="k">Total aktivasi</span>
              <span className="v hi"><CountUp value={stats?.total} /></span>
            </div>
            <div className="trow">
              <span className="k">Hari ini</span>
              <span className="v"><CountUp value={stats?.today} /></span>
            </div>
            <div className="trow">
              <span className="k">Bulan ini</span>
              <span className="v"><CountUp value={stats?.month} /></span>
            </div>
            <div className="tfoot">
              <span>{stats?.monthName || ''}</span>
            </div>
          </aside>
        </section>

        <section className="sect" id="form">
          <span className="eyebrow">01 · aktivasi</span>

          <div className="steps">
            <div className={stepClass(1)}>01 · email</div>
            <div className={stepClass(2)}>02 · link</div>
            <div className={stepClass(3)}>03 · done</div>
          </div>

          <div className={`panel${step === 1 ? '' : ' hide'}`}>
            <h3><span className="badge-n">01</span> Masukkan email</h3>
            <p className="hint">Link login dikirim ke email, tanpa password.</p>
            <label>Email</label>
            <input
              type="email"
              placeholder="nama@email.com"
              autoComplete="email"
              spellCheck={false}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <div className="btnrow">
              <button className="btn pri" onClick={submitEmail} disabled={busy1}>
                {busy1 ? 'mengirim...' : 'Kirim link →'}
              </button>
            </div>
            {msg1 && <div className={`msg ${msg1.ok ? 'ok' : 'err'}`}>{msg1.text}</div>}
          </div>

          <div className={`panel${step === 2 ? '' : ' hide'}`}>
            <h3><span className="badge-n">02</span> Tempel link</h3>
            <p className="hint">
              Link terkirim ke <span style={{ fontWeight: 700 }}>{sentTo}</span>. Copy link dari email, paste di sini.
            </p>
            <label>Link verifikasi</label>
            <input
              type="text"
              placeholder="https://... atau oobCode"
              spellCheck={false}
              value={magicLink}
              onChange={(e) => setMagicLink(e.target.value)}
            />
            <div className="btnrow">
              <button className="btn" onClick={() => setStep(1)}>← kembali</button>
              <button className="btn pri grow" onClick={submitLink} disabled={busy2}>
                {busy2 ? 'verifikasi...' : 'Verifikasi →'}
              </button>
            </div>
            {msg2 && <div className={`msg ${msg2.ok ? 'ok' : 'err'}`}>{msg2.text}</div>}
          </div>

          <div className={`panel${step === 3 ? '' : ' hide'}`}>
            {result?.status === 'ACTIVE' ? (
              <div className="plan-badge">✓ Premium active · VIP yearly</div>
            ) : (
              <div className="plan-badge" style={{ color: 'var(--acc)', borderColor: 'var(--acc)' }}>✗ Premium belum aktif</div>
            )}
            <h3 style={{ color: 'var(--acc)' }}>{result?.status === 'ACTIVE' ? 'Aktivasi berhasil' : 'Login berhasil, premium gagal'}</h3>
            <p className="hint">
              {result?.status === 'ACTIVE'
                ? 'Detail akun di bawah, token bisa dicopy.'
                : 'Akun email-nya kebaca, tapi server Alight gak ngasih masa aktif. Lihat respons server di bawah.'}
            </p>
            <div className="kv"><b>Email</b><span className="em">{result?.email || '-'}</span></div>
            <div className="kv"><b>UID</b><span>{result?.uid || '-'}</span></div>
            <div className="kv"><b>Order</b><span>{result?.orderId || '-'}</span></div>
            <div className="kv"><b>Masa aktif</b><span>{until}{result?.displaySource === 'panel' ? ' (perkiraan)' : ''}</span></div>
            {altUntil && altUntil !== until && (
              <div className="kv"><b>Perkiraan panel</b><span>{altUntil}</span></div>
            )}
            <div style={{ marginTop: 16 }}>
              <label>ID token</label>
              <div className="tok">{result?.idToken || '-'}</div>
              <div className="btnrow">
                <button className="btn tiny" onClick={copyToken}>{copied ? 'copied' : 'Copy token'}</button>
                <button className="btn tiny" onClick={reset}>Aktivasi lain</button>
              </div>
            </div>
            <details style={{ marginTop: 16 }}>
              <summary>Detail respons server</summary>
              <div className="tok" style={{ marginTop: 10 }}>{raw}</div>
            </details>
          </div>
        </section>

        <section className="sect" id="panduan">
          <span className="eyebrow">02 · persiapan awal</span>
          <h2 style={{ marginTop: 14 }}>Sebelum mulai</h2>
          <p className="sub">
            Siapkan beberapa hal sederhana ini dulu. Kamu tidak perlu memahami coding atau API untuk memakai panel ini.
          </p>
          <div className="cards">
            <div className="card">
              <div className="ic">@</div>
              <h3>Email aktif</h3>
              <p>Pakai alamat email yang benar-benar bisa kamu buka dan cek inbox-nya.</p>
            </div>
            <div className="card">
              <div className="ic">~</div>
              <h3>Koneksi stabil</h3>
              <p>Proses memanggil server, jadi pastikan jaringanmu jalan normal.</p>
            </div>
            <div className="card">
              <div className="ic">#</div>
              <h3>Formulir panel</h3>
              <p>Kirim permintaan tautan lewat form di atas — cukup sekali klik.</p>
            </div>
            <div className="card">
              <div className="ic r">✓</div>
              <h3>Email dikirim</h3>
              <p>Tautan masuk ke Inbox / Spam. Balasan biasanya di bawah 1 menit.</p>
            </div>
          </div>
        </section>

        <section className="sect" id="faq">
          <span className="eyebrow">03 · penjelasan singkat</span>
          <h2 style={{ marginTop: 14 }}>Pertanyaan umum</h2>
          <p className="sub">Hal yang paling sering ditanyakan soal panel ini.</p>
          <div className="cards">
            <div className="card">
              <span className="n">01.</span>
              <h3>Website ini apa?</h3>
              <p>Alat bantu mengaktifkan Alight Motion Premium lewat link verifikasi yang dikirim ke email kamu.</p>
            </div>
            <div className="card">
              <span className="n">02.</span>
              <h3>Apakah gratis?</h3>
              <p>Ya. Gratis dipakai dan tidak untuk diperjualbelikan.</p>
            </div>
            <div className="card">
              <span className="n">03.</span>
              <h3>Perlu paham coding?</h3>
              <p>Tidak. Cukup isi email, tempel link, lalu tunggu proses selesai.</p>
            </div>
            <div className="card">
              <span className="n">04.</span>
              <h3>Berapa lama prosesnya?</h3>
              <p>Hitungan detik. Yang paling lama biasanya menunggu email masuk.</p>
            </div>
          </div>
        </section>

        <section className="sect">
          <span className="eyebrow">04 · langkah akhir</span>
          <h2 style={{ marginTop: 14 }}>Setelah aktivasi berhasil</h2>
          <p className="sub">Panel sudah bilang aktif — sekarang pastikan di aplikasimu.</p>
          <div className="after">
            <div className="stepc"><b>01</b><div><h3>Gunakan email yang sama</h3><p>Pastikan akun/email di Alight Motion sama seperti yang kamu pakai di panel ini.</p></div></div>
            <div className="stepc"><b>02</b><div><h3>Buka Alight Motion</h3><p>Buka aplikasi di HP kamu seperti biasa.</p></div></div>
            <div className="stepc"><b>03</b><div><h3>Login akun</h3><p>Masuk dengan metode akun/email yang sesuai.</p></div></div>
            <div className="stepc"><b>04</b><div><h3>Cek status membership</h3><p>Lihat status premium pada profil aplikasi.</p></div></div>
            <div className="stepc"><b>05</b><div><h3>Muat ulang jika perlu</h3><p>Kalau belum berubah, logout/login atau tunggu sebentar lalu cek lagi.</p></div></div>
          </div>
          <div className="callout">
            <b>!</b>
            <span>Panel ini tidak akan pernah meminta password, token, atau credential apa pun dari kamu.</span>
          </div>
        </section>

        <section className="sect">
          <span className="eyebrow ink">05 · catatan</span>
          <h2 style={{ marginTop: 14 }}>Disclaimer</h2>
          <p className="sub">Pakai dengan sadar. Ini layanan tidak resmi.</p>
          <div className="cards">
            <div className="card">
              <div className="ic r">!</div>
              <h3>Layanan unofficial</h3>
              <p>Bukan website resmi Alight Motion atau Alight Creative. Dibuat oleh zavedya.</p>
            </div>
            <div className="card">
              <div className="ic r">!</div>
              <h3>Gratis &amp; tidak dijual</h3>
              <p>Disediakan gratis untuk pengguna dan tidak untuk diperjualbelikan.</p>
            </div>
            <div className="card">
              <div className="ic r">!</div>
              <h3>Ketersediaan layanan</h3>
              <p>Tergantung API dan layanan pihak ketiga. Sistem bisa berubah atau berhenti sewaktu-waktu.</p>
            </div>
            <div className="card">
              <div className="ic r">!</div>
              <h3>Risiko sendiri</h3>
              <p>Reverse engineered. Gunakan dengan bijak, tanpa jaminan apa pun.</p>
            </div>
          </div>
        </section>

        <div className="ctabar">
          <div className="t">
            <h2>Sudah siap?</h2>
            <p>Cukup isi email, tempel tautan dari inbox, dan premium kamu aktif.</p>
          </div>
          <a className="btn" href="#form">
            Mulai aktivasi <span className="arw">→</span>
          </a>
        </div>

        <div className="footnav">
          <div>
            <h4>Alur &amp; panduan</h4>
            <a href="#form">Mulai aktivasi</a>
            <a href="#panduan">Sebelum mulai</a>
            <a href="#faq">Pertanyaan umum</a>
          </div>
          <div>
            <h4>Informasi</h4>
            <a href="#form">Status &amp; hasil</a>
            <a href="/docs">Dokumentasi API</a>
          </div>
        </div>
        <footer className="btm">
          <span>unofficial · reverse engineered · use at your own risk</span>
          <span><b>zavedya</b> · diperbarui November 2026</span>
        </footer>
      </div>

      <div className="toasts">
        {toasts.map((t) => (
          <div key={t.id} className={`toast${t.out ? ' out' : ''}`}>
            <i className="tdot" />
            <div className="tt">
              <b>{t.email}</b> aktivasi berhasil
              <small>{timeAgo(t.ts)} · premium aktif</small>
            </div>
          </div>
        ))}
      </div>
    </Shell>
  )
}
