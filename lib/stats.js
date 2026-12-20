const fs = require('fs');
const path = require('path');

const dataDir = path.join(process.env.VERCEL ? '/tmp' : process.cwd(), 'data');
const logFile = path.join(dataDir, 'activations.jsonl');

if (!fs.existsSync(dataDir)) {
  try {
    fs.mkdirSync(dataDir, { recursive: true });
  } catch (e) {
    console.error('Failed to create data directory:', e);
  }
}

// Kunci tanggal pakai waktu lokal server, biar cocok dengan label bulan (id-ID).
function dayKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}

function monthKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function getMonthName() {
  const n = new Date().toLocaleDateString('id-ID', { month: 'long' });
  return n.charAt(0).toUpperCase() + n.slice(1);
}

// Sumber kebenaran: log aktivasi asli (data/activations.jsonl), satu baris per aktivasi sukses.
function readLedger() {
  let raw = '';
  try {
    if (!fs.existsSync(logFile)) return [];
    raw = fs.readFileSync(logFile, 'utf8');
  } catch (err) {
    console.error('Error reading activations log:', err);
    return [];
  }
  const rows = [];
  for (const line of raw.split('\n')) {
    const t = line.trim();
    if (!t) continue;
    try {
      const o = JSON.parse(t);
      if (o && typeof o === 'object') rows.push(o);
    } catch {
      // baris rusak / separuh tertulis — lewati saja, jangan crash
    }
  }
  return rows;
}

function getStats() {
  const rows = readLedger();
  const today = dayKey();
  const month = monthKey();

  let todayCount = 0;
  let monthCount = 0;
  for (const r of rows) {
    const d = new Date(r.ts);
    if (isNaN(d.getTime())) continue;
    if (dayKey(d) === today) todayCount++;
    if (monthKey(d) === month) monthCount++;
  }

  return {
    total: rows.length,
    today: todayCount,
    month: monthCount,
    monthName: getMonthName()
  };
}

// Catat satu aktivasi premium sukses, balikin stats terbaru.
function recordActivation(entry = {}) {
  const row = {
    ts: entry.ts || new Date().toISOString(),
    email: entry.email || null,
    uid: entry.uid || null,
    order: entry.order || null
  };
  try {
    fs.appendFileSync(logFile, JSON.stringify(row) + '\n', 'utf8');
  } catch (err) {
    console.error('Error writing activations log:', err);
  }
  return getStats();
}

// Sensor email buat ditampilkan publik: "re***@gmail.com".
function maskEmail(email) {
  if (!email || typeof email !== 'string' || !email.includes('@')) return 'seseorang'
  const [local, domain] = email.split('@')
  const head = local.slice(0, 2)
  return `${head}${'*'.repeat(Math.max(2, Math.min(6, local.length - 2)))}@${domain}`
}

// Aktivasi terbaru (terurut lama->baru) buat feed notifikasi. Email disensor.
function getRecentActivity(limit = 10) {
  const rows = readLedger()
    .filter(r => r && r.ts)
    .sort((a, b) => new Date(a.ts) - new Date(b.ts))
  return rows.slice(-Math.max(1, Math.min(limit, 50))).map(r => ({
    ts: r.ts,
    email: maskEmail(r.email),
    order: r.order || null
  }))
}

module.exports = {
  getStats,
  recordActivation,
  readLedger,
  getRecentActivity,
  maskEmail
};
