export function esc(v: unknown): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function fmt(n: unknown): string {
  return Number(n || 0).toLocaleString('id-ID');
}

export function monthName(d = new Date()): string {
  const n = d.toLocaleDateString('id-ID', { month: 'long' });
  return n.charAt(0).toUpperCase() + n.slice(1);
}

export function tanggal(d: Date): string {
  const m = d.toLocaleDateString('id-ID', { month: 'long' });
  return `${d.getDate()} ${m} ${d.getFullYear()}`;
}
