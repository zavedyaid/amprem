export const styles = `
:root {
  --paper: #fbfbf9;
  --ink: #14161a;
  --ink-2: #3b4048;
  --muted: #757b85;
  --faint: #a6abb4;
  --line: #e5e6e2;
  --line-2: #d6d8d2;
  --card: #ffffff;
  --acc: #0f9f6e;
  --acc-deep: #0a7b54;
  --acc-soft: #e8f7f0;
  --acc-line: #bfe8d6;
  --danger: #cf4a4a;
  --danger-soft: #fdeeee;
  --r: 20px;
  --r-sm: 12px;
  --shadow: 0 1px 2px rgba(16, 20, 24, .05), 0 14px 34px -22px rgba(16, 20, 24, .28);
  --sans: 'Plus Jakarta Sans', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif;
  --mono: ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace;
}
* { margin: 0; padding: 0; box-sizing: border-box }
html { -webkit-text-size-adjust: 100% }
body {
  font-family: var(--sans);
  background: var(--paper);
  color: var(--ink);
  line-height: 1.62;
  font-size: 15px;
  min-height: 100vh;
  -webkit-font-smoothing: antialiased;
}
body::before {
  content: ''; position: fixed; inset: 0; z-index: -1; pointer-events: none;
  background-image:
    linear-gradient(to right, rgba(20, 22, 26, .045) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(20, 22, 26, .045) 1px, transparent 1px);
  background-size: 52px 52px;
  mask-image: radial-gradient(130% 80% at 50% 0%, #000 30%, transparent 100%);
  -webkit-mask-image: radial-gradient(130% 80% at 50% 0%, #000 30%, transparent 100%);
}
.wrap { width: 100%; max-width: 720px; margin: 0 auto; padding: 18px 18px 120px }

/* ---------- header ---------- */
.top {
  display: flex; align-items: center; gap: 11px;
  padding: 10px 0 18px; margin-bottom: 6px;
}
.mark {
  width: 40px; height: 40px; border-radius: 13px; flex: 0 0 auto;
  display: grid; place-items: center; font-weight: 800; font-size: 15px; letter-spacing: -.03em;
  color: #fff; background: linear-gradient(150deg, #1dbf85, var(--acc-deep));
  box-shadow: 0 10px 22px -12px rgba(15, 159, 110, .8);
}
.brand { flex: 1; min-width: 0 }
.brand b { display: block; font-size: 15px; font-weight: 800; letter-spacing: -.01em }
.brand span { display: block; color: var(--muted); font-size: 11.5px }
.topnav { display: flex; gap: 6px; flex: 0 0 auto }
.topnav a {
  color: var(--ink-2); text-decoration: none; font-size: 12.5px; font-weight: 600;
  border: 1px solid var(--line); background: #fff; border-radius: 999px; padding: 6px 12px;
}
.topnav a:hover { border-color: var(--line-2); color: var(--ink) }

/* ---------- section badge ---------- */
.sec { margin: 34px 0 0 }
.badge-sec {
  display: inline-flex; align-items: center; gap: 8px; margin-bottom: 10px;
  font-size: 11.5px; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: var(--acc-deep);
}
.badge-sec i {
  font-style: normal; font-family: var(--mono); font-size: 11px; font-weight: 700;
  background: var(--acc-soft); border: 1px solid var(--acc-line); color: var(--acc-deep);
  border-radius: 7px; padding: 2px 7px;
}
h1 { font-size: clamp(27px, 7.2vw, 38px); line-height: 1.14; letter-spacing: -.028em; font-weight: 800 }
h2 { font-size: clamp(21px, 5.4vw, 27px); line-height: 1.2; letter-spacing: -.022em; font-weight: 800; margin-bottom: 8px }
h3 { font-size: 15.5px; font-weight: 700; letter-spacing: -.01em }
.lead { color: var(--ink-2); font-size: 15px; margin-top: 10px; max-width: 58ch }
.sub { color: var(--muted); font-size: 13px; margin-top: 8px }
.byline { color: var(--muted); font-size: 12px; margin-top: 8px; letter-spacing: .02em }

/* ---------- buttons ---------- */
.cta { display: flex; flex-wrap: wrap; gap: 9px; margin-top: 18px }
.btn {
  display: inline-flex; align-items: center; gap: 8px; cursor: pointer;
  font: inherit; font-size: 13.5px; font-weight: 700; letter-spacing: -.01em;
  border-radius: 13px; padding: 12px 18px; border: 1px solid transparent;
  background: var(--acc); color: #fff; text-decoration: none;
  box-shadow: 0 12px 26px -16px rgba(15, 159, 110, .95);
  transition: transform .12s ease, background .16s ease, box-shadow .16s ease;
}
.btn:hover { background: var(--acc-deep) }
.btn:active { transform: translateY(1px) }
.btn.ghost {
  background: #fff; color: var(--ink-2); border-color: var(--line-2); box-shadow: var(--shadow);
}
.btn.ghost:hover { border-color: var(--acc-line); color: var(--acc-deep); background: #fff }
.btn.mini { padding: 8px 12px; font-size: 12.5px; border-radius: 10px }
.btn.block { width: 100%; justify-content: center }
.btn:disabled { opacity: .5; cursor: not-allowed; transform: none }

/* ---------- status line ---------- */
.statusline { display: flex; align-items: center; gap: 8px; margin-top: 16px; font-size: 12.5px; color: var(--muted) }
.dot { width: 8px; height: 8px; border-radius: 50%; background: var(--faint); flex: 0 0 auto }
.dot.on { background: var(--acc); box-shadow: 0 0 0 0 rgba(15, 159, 110, .45); animation: pulse 2.2s ease-out infinite }
@keyframes pulse { 0% { box-shadow: 0 0 0 0 rgba(15,159,110,.45) } 70% { box-shadow: 0 0 0 8px rgba(15,159,110,0) } 100% { box-shadow: 0 0 0 0 rgba(15,159,110,0) } }

/* ---------- cards ---------- */
.card {
  background: var(--card); border: 1px solid var(--line); border-radius: var(--r);
  padding: 22px; box-shadow: var(--shadow);
}
.card + .card { margin-top: 12px }
.grid2 { display: grid; gap: 12px; grid-template-columns: 1fr 1fr }
.grid4 { display: grid; gap: 12px; grid-template-columns: repeat(4, 1fr) }
.grid2.stretch { align-items: stretch }

/* ---------- stats strip ---------- */
.stats { display: grid; grid-template-columns: 1.2fr 1fr 1fr; gap: 0; padding: 18px 20px; margin-top: 14px }
.stats > div { min-width: 0 }
.stats > div + div { border-left: 1px solid var(--line); padding-left: 16px }
.stats .lbl { color: var(--muted); font-size: 10.5px; letter-spacing: .1em; text-transform: uppercase; font-weight: 600 }
.stats .num {
  font-size: clamp(20px, 5.6vw, 26px); font-weight: 800; letter-spacing: -.03em; margin-top: 4px;
  font-variant-numeric: tabular-nums;
}
.stats .num.hi { color: var(--acc-deep) }
.stats .note { color: var(--faint); font-size: 11px }

/* ---------- form ---------- */
label { display: block; font-size: 11.5px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--muted); margin-bottom: 7px }
input, textarea {
  width: 100%; font: inherit; font-size: 14.5px; color: var(--ink);
  background: #fcfcfb; border: 1px solid var(--line-2); border-radius: var(--r-sm);
  padding: 13px 14px; outline: none; transition: border-color .16s, box-shadow .16s, background .16s;
}
textarea { min-height: 92px; resize: vertical; font-family: var(--mono); font-size: 12.5px; line-height: 1.5 }
input::placeholder, textarea::placeholder { color: var(--faint) }
input:focus, textarea:focus { background: #fff; border-color: var(--acc); box-shadow: 0 0 0 4px rgba(15, 159, 110, .13) }
.field + .field { margin-top: 14px }
.row { display: flex; gap: 9px; align-items: center; margin-top: 14px }
.row .grow { flex: 1 }
.msg {
  display: none; font-size: 13px; border-radius: var(--r-sm); padding: 11px 13px; margin-top: 12px;
  border: 1px solid var(--line); background: #fcfcfb; color: var(--ink-2);
}
.msg.show { display: block }
.msg.ok { background: var(--acc-soft); border-color: var(--acc-line); color: var(--acc-deep) }
.msg.err { background: var(--danger-soft); border-color: #f3cccc; color: var(--danger) }
.hint { color: var(--muted); font-size: 12.5px; margin-top: 10px }
.hide { display: none !important }

/* ---------- steps / mini cards ---------- */
.mini { background: #fdfdfc; border: 1px solid var(--line); border-radius: var(--r-sm); padding: 15px }
.mini .n { font-family: var(--mono); font-size: 11px; font-weight: 700; color: var(--acc-deep); letter-spacing: .08em }
.mini h3 { margin: 6px 0 4px }
.mini p { color: var(--muted); font-size: 12.5px; line-height: 1.55 }

/* ---------- steps (numbered flow) ---------- */
.flow { display: grid; gap: 10px; margin-top: 14px }
.flow .step { display: flex; gap: 14px; align-items: flex-start; background: #fff; border: 1px solid var(--line); border-radius: var(--r-sm); padding: 15px 16px }
.flow .step b { font-family: var(--mono); font-size: 12px; color: var(--acc-deep); background: var(--acc-soft); border: 1px solid var(--acc-line); border-radius: 8px; padding: 3px 8px; flex: 0 0 auto }
.flow .step p { color: var(--muted); font-size: 13px; margin-top: 3px }

/* ---------- faq ---------- */
details.faq { background: #fff; border: 1px solid var(--line); border-radius: var(--r-sm); padding: 0; overflow: hidden }
details.faq + details.faq { margin-top: 10px }
details.faq summary {
  list-style: none; cursor: pointer; display: flex; gap: 12px; align-items: center;
  padding: 15px 16px; font-weight: 700; font-size: 14.5px; letter-spacing: -.01em;
}
details.faq summary::-webkit-details-marker { display: none }
details.faq summary i { font-style: normal; font-family: var(--mono); font-size: 11.5px; color: var(--muted); flex: 0 0 auto }
details.faq summary span.q { flex: 1 }
details.faq summary em { font-style: normal; color: var(--muted); font-size: 18px; line-height: 1; transition: transform .18s ease }
details.faq[open] summary em { transform: rotate(45deg); color: var(--acc-deep) }
details.faq .a { padding: 0 16px 16px 47px; color: var(--ink-2); font-size: 13.5px }

/* ---------- result ---------- */
.kv { display: flex; gap: 12px; justify-content: space-between; align-items: baseline; padding: 9px 0; border-bottom: 1px dashed var(--line); font-size: 13.5px }
.kv:last-of-type { border-bottom: 0 }
.kv b { color: var(--muted); font-weight: 600; font-size: 11.5px; letter-spacing: .06em; text-transform: uppercase; flex: 0 0 auto }
.kv span { font-family: var(--mono); font-size: 12.5px; text-align: right; word-break: break-all }
.tok {
  font-family: var(--mono); font-size: 11.5px; line-height: 1.5; color: var(--ink-2);
  background: #fcfcfb; border: 1px solid var(--line); border-radius: var(--r-sm); padding: 11px 12px;
  max-height: 116px; overflow: auto; word-break: break-all;
}
.chip {
  display: inline-flex; align-items: center; gap: 7px; font-size: 11.5px; font-weight: 700; letter-spacing: .06em;
  text-transform: uppercase; color: var(--acc-deep); background: var(--acc-soft);
  border: 1px solid var(--acc-line); border-radius: 999px; padding: 5px 11px;
}
.chip.off { color: var(--danger); background: var(--danger-soft); border-color: #f3cccc }

/* ---------- notice / footer ---------- */
.notice { display: flex; gap: 12px; align-items: flex-start; background: var(--acc-soft); border: 1px solid var(--acc-line); border-radius: var(--r-sm); padding: 15px 16px; margin-top: 20px }
.notice b { color: var(--acc-deep); font-size: 13px }
.notice p { color: var(--ink-2); font-size: 13px; margin-top: 2px }
footer { margin-top: 34px; padding-top: 18px; border-top: 1px solid var(--line); color: var(--muted); font-size: 12px; line-height: 1.7 }
footer b { color: var(--ink-2) }

/* ---------- bottom nav ---------- */
.bottomnav {
  position: fixed; left: 0; right: 0; bottom: 0; z-index: 20; display: none;
  background: rgba(255, 255, 255, .92); backdrop-filter: blur(14px) saturate(150%);
  -webkit-backdrop-filter: blur(14px) saturate(150%);
  border-top: 1px solid var(--line); padding: 8px 8px calc(8px + env(safe-area-inset-bottom));
}
.bottomnav div { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px }
.bottomnav a {
  display: grid; place-items: center; gap: 2px; text-decoration: none;
  color: var(--muted); font-size: 10.5px; font-weight: 600; padding: 6px 0; border-radius: 11px;
}
.bottomnav a i { font-style: normal; font-size: 16px; line-height: 1 }
.bottomnav a.on { color: var(--acc-deep); background: var(--acc-soft) }

@media (max-width: 620px) {
  .wrap { padding: 12px 14px 108px }
  .card { padding: 18px; border-radius: 18px }
  .grid2, .grid4 { grid-template-columns: 1fr }
  .stats { padding: 15px 16px }
  .stats > div + div { padding-left: 12px }
  .bottomnav { display: block }
  .topnav { display: none }
  h1 { letter-spacing: -.02em }
}
@media (prefers-reduced-motion: reduce) {
  * { animation: none !important; transition: none !important }
}
`;
