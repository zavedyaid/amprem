/** Klien kecil untuk backend Express (server.js) yang melayani semua /api/*. */

export type Stats = {
  success?: boolean
  total: number
  today: number
  month: number
  monthName: string
  timestamp?: string
}

export type ActivityItem = { ts: string; email: string; order: string | null }
export type ActivityResponse = { items: ActivityItem[]; now: string }

export type VerifyData = {
  status: 'ACTIVE' | 'INACTIVE'
  email: string
  uid: string
  orderId: string | null
  validUntil: string
  validUntilLabel?: string
  validUntilTimestamp?: number
  displayUntil?: string
  displaySource?: 'server' | 'panel'
  altUntil?: string | null
  serverExpiry?: { ms: number; tanggal: string; label: string } | null
  idToken: string
  premiumResponse?: unknown
  premiumError?: string | null
}

export type ApiResult<T> = { ok: true; data: T } | { ok: false; message: string; code?: string; status: number }

async function get<T>(path: string, init?: RequestInit): Promise<ApiResult<T>> {
  try {
    const r = await fetch(path, init)
    const j = (await r.json().catch(() => ({}))) as Record<string, unknown>
    if (!r.ok || j.success === false) {
      return { ok: false, message: String(j.message || j.error || 'http ' + r.status), code: j.code as string | undefined, status: r.status }
    }
    // endpoint lama flat ({success,...}); verify-link bungkus di {success,message,data}
    return { ok: true, data: ((j.data ?? j) as T) }
  } catch {
    return { ok: false, message: 'server gak nyambung', status: 0 }
  }
}

export const getStats = () => get<Stats>('/api/stats')
export const getStatus = () => get<{ status: string; timestamp: string }>('/api/status')
export const getActivity = (after?: string | null) =>
  get<ActivityResponse>('/api/activity' + (after ? '?after=' + encodeURIComponent(after) : ''))

export const sendLink = (email: string) =>
  get<{ email: string; message: string }>('/api/send-link', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email })
  })

export const verifyLink = (email: string, magicLink: string) =>
  get<VerifyData>('/api/verify-link', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, magicLink })
  })

export const fmt = (n: number) => Number(n || 0).toLocaleString('id-ID')
