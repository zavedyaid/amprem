/**
 * Cari tanggal kedaluwarsa apa pun yang dikirim server Alight pada respons verifyPurchase.
 * Deteksi kunci yang mengandung expir/valid/until/endTime/renew, nilainya ms epoch atau string tanggal.
 */
export interface ExpiryHit {
  field: string;
  tanggal: string;
  ms?: number;
}

export function cariKedaluwarsa(obj: any, depth = 0): ExpiryHit | null {
  if (!obj || typeof obj !== 'object' || depth > 4) return null;
  const keyRe = /(expir|valid|until|endTime|end_date|renew|periodEnd)/i;

  for (const [k, v] of Object.entries(obj)) {
    if (!keyRe.test(k) || v === 0 || v === null) continue;
    if (typeof v === 'number' && v > 1e12) return { field: k, tanggal: new Date(v).toISOString(), ms: v };
    if (typeof v === 'string' && /\d{4}/.test(v)) return { field: k, tanggal: v };
  }
  for (const v of Object.values(obj)) {
    const found = cariKedaluwarsa(v, depth + 1);
    if (found) return found;
  }
  return null;
}

/** Label tanggal gaya Indonesia (contoh: "3 Juli 2027") dari hasil cariKedaluwarsa. */
export function labelKedaluwarsa(hit: ExpiryHit | null): string | null {
  if (!hit) return null;
  const d = hit.ms ? new Date(hit.ms) : new Date(hit.tanggal);
  if (isNaN(d.getTime())) return null;
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}
