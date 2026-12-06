// 30px pill row at 2x (typical laptop screen), for close inspection
const path = require('path');
const { chromium } = require('playwright');
const { MOODS } = require('./lib.cjs');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 760, height: 200 }, deviceScaleFactor: 2 });
  for (const f of process.argv.slice(2)) {
    const c = require(path.resolve(f));
    const g = (m, id) => `<svg viewBox="0 0 100 100" width="30" height="30">${c.glyph(m, id)}</svg>`;
    const row = (bg, fg) => `<div style="display:flex;gap:14px;padding:14px;background:${bg}">${MOODS.map((m, i) => `<div style="display:flex;flex-direction:column;align-items:center;gap:4px;font:11px system-ui;color:${fg}"><div style="display:inline-flex;align-items:center;gap:8px;background:${bg === '#fff' ? '#fff' : '#2A2C30'};border-radius:99px;padding:3px 12px 3px 3px;box-shadow:0 3px 10px rgba(0,0,0,.2);font-weight:700;font-size:14px">${g(m, bg.slice(1) + i)}18:42</div>${m}</div>`).join('')}</div>`;
    await p.setContent(`<body style="margin:0">${row('#fff', '#333')}${row('#1E1F22', '#ccc')}</body>`);
    const out = path.join(__dirname, 'out', path.basename(f, '.cjs') + '_pills2x.png');
    await p.screenshot({ path: out, fullPage: true });
    console.log(out);
  }
  await b.close();
})();
