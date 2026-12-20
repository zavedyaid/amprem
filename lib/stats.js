const fs = require('fs');
const path = require('path');
const { S3Client, GetObjectCommand, PutObjectCommand } = require('@aws-sdk/client-s3');

const dataDir = path.join(process.env.VERCEL ? '/tmp' : process.cwd(), 'data');
const logFile = path.join(dataDir, 'activations.jsonl');

if (!fs.existsSync(dataDir)) {
  try {
    fs.mkdirSync(dataDir, { recursive: true });
  } catch (e) {
    console.error('Failed to create data directory:', e);
  }
}

// Ledger disimpan di S3 (cdn.zavedya.id / s3.zavedya.id) biar awet di Vercel serverless.
// Env sama dengan app cdn: S3_ENDPOINT, S3_REGION, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY.
const ledgerKey = process.env.AM_LEDGER_KEY || 'am/activations.jsonl';
const s3Ready = Boolean(
  process.env.S3_BUCKET && process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY
);
const s3 = s3Ready
  ? new S3Client({
      endpoint: process.env.S3_ENDPOINT || undefined,
      region: process.env.S3_REGION || 'us-east-1',
      forcePathStyle: process.env.S3_FORCE_PATH_STYLE !== 'false',
      credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY_ID,
        secretAccessKey: process.env.S3_SECRET_ACCESS_KEY
      }
    })
  : null;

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

function parseRows(raw) {
  const rows = [];
  for (const line of String(raw || '').split('\n')) {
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

async function bodyToString(body) {
  if (!body) return '';
  if (typeof body.transformToString === 'function') return body.transformToString();
  const chunks = [];
  for await (const c of body) chunks.push(Buffer.from(c));
  return Buffer.concat(chunks).toString('utf8');
}

function readLocal() {
  try {
    if (!fs.existsSync(logFile)) return '';
    return fs.readFileSync(logFile, 'utf8');
  } catch (err) {
    console.error('Error reading activations log:', err);
    return '';
  }
}

// Sumber kebenaran: log aktivasi asli, satu baris per aktivasi sukses.
async function readLedgerRaw() {
  if (s3) {
    try {
      const r = await s3.send(new GetObjectCommand({ Bucket: process.env.S3_BUCKET, Key: ledgerKey }));
      return await bodyToString(r.Body);
    } catch (err) {
      if (err?.name !== 'NoSuchKey' && err?.$metadata?.httpStatusCode !== 404) {
        console.error('S3 read ledger gagal:', err?.message || err);
      }
      return readLocal();
    }
  }
  return readLocal();
}

async function readLedger() {
  return parseRows(await readLedgerRaw());
}

async function writeLedgerRaw(raw) {
  if (s3) {
    await s3.send(
      new PutObjectCommand({
        Bucket: process.env.S3_BUCKET,
        Key: ledgerKey,
        Body: raw,
        ContentType: 'application/x-ndjson'
      })
    );
    return;
  }
  fs.writeFileSync(logFile, raw, 'utf8');
}

async function getStats() {
  const rows = await readLedger();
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

// Sensor email buat ditampilkan publik: "re***@gmail.com".
function maskEmail(email) {
  if (!email || typeof email !== 'string' || !email.includes('@')) return 'seseorang'
  const [local, domain] = email.split('@')
  const head = local.slice(0, 2)
  return `${head}${'*'.repeat(Math.max(2, Math.min(6, local.length - 2)))}@${domain}`
}

// Catat satu aktivasi premium sukses, balikin stats terbaru.
async function recordActivation(entry = {}) {
  const row = {
    ts: entry.ts || new Date().toISOString(),
    email: maskEmail(entry.email),
    uid: entry.uid || null,
    order: entry.order || null
  };
  const raw = await readLedgerRaw();
  const next = raw && !raw.endsWith('\n') ? raw + '\n' + JSON.stringify(row) + '\n' : raw + JSON.stringify(row) + '\n';
  try {
    await writeLedgerRaw(next);
  } catch (err) {
    console.error('Error writing activations ledger:', err?.message || err);
  }
  return getStats();
}

// Aktivasi terbaru (terurut lama->baru) buat feed notifikasi. Email disensor.
async function getRecentActivity(limit = 10) {
  const rows = (await readLedger())
    .filter(r => r && r.ts)
    .sort((a, b) => new Date(a.ts) - new Date(b.ts));
  return rows.slice(-Math.max(1, Math.min(limit, 50))).map(r => ({
    ts: r.ts,
    email: maskEmail(r.email),
    order: r.order || null
  }));
}

module.exports = {
  getStats,
  recordActivation,
  readLedger,
  getRecentActivity,
  maskEmail,
  s3Ready,
  ledgerKey
};
