import { esc } from '../common/html';
import { styles } from './styles';

export interface PageMeta {
  title: string;
  active: 'beranda' | 'aktivasi' | 'panduan' | 'status';
  body: string;
  script?: boolean;
}

const nav = (active: string) => {
  const item = (key: string, href: string, icon: string, label: string) =>
    `<a href="${href}" class="${active === key ? 'on' : ''}"><i>${icon}</i>${label}</a>`;
  return `
<div class="bottomnav"><div>
  ${item('beranda', '/', '◆', 'Beranda')}
  ${item('aktivasi', '/#form', '⚡', 'Aktivasi')}
  ${item('panduan', '/panduan', '❖', 'Panduan')}
  ${item('status', '/status', '◉', 'Status')}
</div></div>`;
};

export function document(p: PageMeta): string {
  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#fbfbf9">
<meta name="description" content="Panel aktivasi Alight Motion Premium oleh Zavedya — gratis, tanpa password, tanpa keahlian teknis.">
<title>${esc(p.title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap">
<style>${styles}</style>
</head>
<body>
<div class="wrap">
  <div class="top">
    <div class="mark">am</div>
    <div class="brand">
      <b>Zavedya Panel</b>
      <span>aktivasi premium · unofficial</span>
    </div>
    <div class="topnav">
      <a href="/">Beranda</a>
      <a href="/panduan">Panduan</a>
      <a href="/status">Status</a>
    </div>
  </div>
${p.body}
  <footer>
    <b>zavedya</b> · panel tidak resmi, dibuat untuk belajar · diperbarui ${esc(new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }))}<br>
    Layanan ini tidak pernah meminta password, kode OTP, maupun kredensial akun kamu.
  </footer>
</div>
${nav(p.active)}
${p.script ? `<script>${clientJs}</script>` : ''}
</body>
</html>`;
}

// Seluruh logika interaktif dikirim sebagai string dari sini — tidak ada file .js statis.
const clientJs = `
const $ = (id) => document.getElementById(id);
const fmt = (n) => Number(n || 0).toLocaleString('id-ID');

const count = (el, to) => {
  if (!el) return;
  const dur = 620, t0 = performance.now();
  const step = (t) => {
    const k = Math.min(1, (t - t0) / dur);
    el.textContent = fmt(Math.round(to * (1 - Math.pow(1 - k, 3))));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
};

const say = (el, text, ok) => {
  if (!el) return;
  el.textContent = text;
  el.className = 'msg show ' + (ok ? 'ok' : 'err');
};

const paintStats = (s) => {
  if (!s) return;
  count($('st-total'), s.total || 0);
  count($('st-today'), s.today || 0);
  count($('st-month'), s.month || 0);
  const mn = $('st-month-name');
  if (mn && s.monthName) mn.textContent = s.monthName;
};

fetch('/api/stats').then((r) => r.json()).then((j) => paintStats(j)).catch(() => {});
fetch('/api/status').then((r) => r.json()).then((j) => {
  if (!j || j.status !== 'online') return;
  $('srv-dot').classList.add('on');
  $('srv-txt').textContent = 'layanan online';
}).catch(() => { $('srv-txt').textContent = 'layanan offline'; });

const sendBtn = $('b-send');
if (sendBtn) {
  sendBtn.addEventListener('click', async () => {
    const email = ($('f-email').value || '').trim();
    if (!email.includes('@') || !email.includes('.')) return say($('m-send'), 'Tulis email yang benar dulu ya (contoh: nama@gmail.com).', false);
    sendBtn.disabled = true;
    say($('m-send'), 'mengirim tautan…', true);
    try {
      const r = await fetch('/api/send-link', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email })
      });
      const j = await r.json();
      if (!j.success) throw new Error(j.message || 'gagal mengirim tautan.');
      say($('m-send'), j.message || 'tautan sudah dikirim, cek inbox atau spam.', true);
      $('p-link').classList.remove('hide');
      $('f-link').focus();
    } catch (e) {
      say($('m-send'), e.message || 'gagal mengirim tautan.', false);
    } finally {
      sendBtn.disabled = false;
    }
  });
}

const verifyBtn = $('b-verify');
if (verifyBtn) {
  verifyBtn.addEventListener('click', async () => {
    const email = ($('f-email').value || '').trim();
    const magicLink = ($('f-link').value || '').trim();
    if (!email.includes('@')) return say($('m-link'), 'Email belum diisi di langkah pertama.', false);
    if (!magicLink) return say($('m-link'), 'Tempel dulu tautan dari email kamu.', false);
    verifyBtn.disabled = true;
    say($('m-link'), 'memverifikasi tautan…', true);
    try {
      const r = await fetch('/api/verify-link', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, magicLink })
      });
      const j = await r.json();
      if (!j.success) throw new Error(j.message || 'verifikasi gagal.');
      const d = j.data || {};
      const set = (id, v) => { const el = $(id); if (el) el.textContent = v == null || v === '' ? '-' : v; };
      set('r-email', d.email);
      set('r-uid', d.uid);
      set('r-order', d.orderId);
      // Masa aktif yang ditampilkan ditentukan server (AM_SHOW_PANEL_ESTIMATE).
      set('r-until', d.displayUntil || d.serverExpiryLabel || d.validUntilLabel || d.validUntil);
      if (d.altUntil && d.altUntil !== ($('r-until') ? $('r-until').textContent : '')) {
        $('r-panel-row').classList.remove('hide');
        const lbl = $('r-panel-lbl');
        if (lbl) lbl.textContent = d.displaySource === 'server' ? 'perkiraan panel' : 'asli dari Alight';
        set('r-panel', d.altUntil);
      }
      set('r-raw', JSON.stringify(d.premiumResponse || { error: d.premiumError || null }, null, 2));
      set('r-tok', d.idToken);
      const st = $('r-status');
      if (st) {
        st.textContent = d.membershipStatus === 'PREMIUM_ACTIVE' ? '✓ premium aktif' : 'login saja';
        st.className = 'chip' + (d.membershipStatus === 'PREMIUM_ACTIVE' ? '' : ' off');
      }
      $('p-result').classList.remove('hide');
      $('p-result').scrollIntoView({ behavior: 'smooth', block: 'center' });
      paintStats(d.stats);
    } catch (e) {
      say($('m-link'), e.message || 'verifikasi gagal.', false);
    } finally {
      verifyBtn.disabled = false;
    }
  });
}

const copyBtn = $('b-copy');
if (copyBtn) {
  copyBtn.addEventListener('click', async () => {
    const tok = ($('r-tok').textContent || '').trim();
    try {
      await navigator.clipboard.writeText(tok);
      copyBtn.textContent = 'tersalin ✓';
      setTimeout(() => { copyBtn.textContent = 'salin token'; }, 1600);
    } catch {
      copyBtn.textContent = 'gagal salin';
    }
  });
}
`;
