// Endpoint yang dibutuhkan player in-browser (engine AM jalan di browser user).
// App-nya memanggil origin kita sendiri, jadi kita sediakan + cache di sini.
// Resolver XML AM tidak punya API publik, jadi (sama seperti library am-render)
// kita pakai resolver upstream, tapi hasilnya di-cache lokal supaya tidak bolak-balik.
const express = require('express');
const axios = require('axios');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const router = express.Router();

const UPSTREAM = process.env.AM_XML_RESOLVER || 'https://am.zervida.my.id';
const CACHE_DIR = path.join(__dirname, '..', '..', '..', 'data', 'preset-cache');
const TTL_MS = Number(process.env.AM_XML_CACHE_TTL_MS || 7 * 24 * 3600 * 1000);
try { fs.mkdirSync(CACHE_DIR, { recursive: true }); } catch {}

const keyFor = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 32);

async function cachedJson(name, url) {
  const f = path.join(CACHE_DIR, name);
  try {
    const st = fs.statSync(f);
    if (Date.now() - st.mtimeMs < TTL_MS) return JSON.parse(fs.readFileSync(f, 'utf8'));
  } catch {}
  const r = await axios.get(url, {
    timeout: Number(process.env.AM_XML_TIMEOUT_MS || 60000),
    maxContentLength: 64 * 1024 * 1024,
    headers: { 'user-agent': 'Mozilla/5.0 (am-panel preset player)' }
  });
  try { fs.writeFileSync(f, JSON.stringify(r.data)); } catch {}
  return r.data;
}

// GET /api/project-xml?url=<link share Alight Motion> -> { url, xml }
router.get('/project-xml', async (req, res) => {
  const url = String(req.query.url || '').trim();
  if (!/^https?:\/\//i.test(url)) {
    return res.status(400).json({ success: false, message: 'url tidak valid.' });
  }
  try {
    const data = await cachedJson('xml-' + keyFor(url) + '.json', UPSTREAM + '/api/project-xml?url=' + encodeURIComponent(url));
    if (!data || !data.xml) {
      return res.status(502).json({ success: false, message: 'resolver tidak mengembalikan XML preset.' });
    }
    return res.json(data);
  } catch (e) {
    return res.status(502).json({ success: false, message: 'gagal resolve preset: ' + (e.message || e) });
  }
});

// daftar media contoh (dipakai saat media preset tidak ketemu)
router.get('/sample-media', async (req, res) => {
  try { return res.json(await cachedJson('sample-media.json', UPSTREAM + '/api/sample-media')); }
  catch { return res.json({ samples: [] }); }
});

// daftar preset contoh di server
router.get('/presets', async (req, res) => {
  try { return res.json(await cachedJson('presets.json', UPSTREAM + '/api/presets')); }
  catch { return res.json({ images: [] }); }
});

// media preset (gambar/video/font) — di-proxy + di-cache supaya tidak bolak-balik
const MEDIA_DIR = path.join(CACHE_DIR, 'media');
try { fs.mkdirSync(MEDIA_DIR, { recursive: true }); } catch {}

router.get('/link/:pid/media/:name', async (req, res) => {
  const pid = String(req.params.pid || '');
  const name = String(req.params.name || '');
  const user = String(req.query.user || '');
  if (!pid || !name) return res.status(400).json({ success: false, message: 'parameter kurang.' });
  const ext = (path.extname(name) || '').slice(0, 8).replace(/[^.a-z0-9]/gi, '');
  const file = path.join(MEDIA_DIR, keyFor(pid + '|' + user + '|' + name) + ext);
  try {
    const st = fs.statSync(file);
    if (st.size > 0) {
      res.setHeader('Cache-Control', 'public, max-age=86400');
      return res.sendFile(file);
    }
  } catch {}
  const upstream = UPSTREAM + '/api/link/' + encodeURIComponent(pid) + '/media/' + encodeURIComponent(name) + '?user=' + encodeURIComponent(user);
  const tmp = file + '.' + process.pid + '.part';
  try {
    const r = await axios.get(upstream, {
      responseType: 'stream',
      timeout: Number(process.env.AM_MEDIA_TIMEOUT_MS || 120000),
      maxContentLength: 256 * 1024 * 1024,
      headers: { 'user-agent': 'Mozilla/5.0 (am-panel preset player)' }
    });
    await new Promise((resolve, reject) => {
      const ws = fs.createWriteStream(tmp);
      r.data.pipe(ws);
      ws.on('finish', resolve); ws.on('error', reject); r.data.on('error', reject);
    });
    fs.renameSync(tmp, file);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.sendFile(file);
  } catch (e) {
    try { fs.rmSync(tmp, { force: true }); } catch {}
    const status = e.response && e.response.status ? e.response.status : 502;
    return res.status(status === 404 ? 404 : 502).json({ success: false, message: 'media gagal diambil.' });
  }
});

module.exports = router;
