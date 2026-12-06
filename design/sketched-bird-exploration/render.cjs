// usage: node render.cjs <candidate.cjs>...  -> out/<name>.png
const path = require('path');
const { chromium } = require('playwright');
const { MOODS } = require('./lib.cjs');

const g = (c, mood, px, uid) => c.glyph ? `<svg viewBox="0 0 100 100" width="${px}" height="${px}">${c.glyph(mood, uid)}</svg>` : svg(c, mood, px, uid, c.faceViewBox);
const svg = (c, mood, px, uid, vb) =>
  `<svg viewBox="${vb || c.viewBox || '0 0 200 200'}" width="${px}" height="${px}">${c.draw(mood, uid)}</svg>`;

function sheet(c) {
  const moods = MOODS.map(
    (m, i) => `<figure>${svg(c, m, 112, 'm' + i)}<figcaption>${m}</figcaption></figure>`,
  ).join('');
  const pill = (bg, fg, id, mood) =>
    `<div class="pill" style="background:${bg};color:${fg}"><div class="face" style="background:${c.faceBg || '#EEF1EA'}">${g(c, mood, c.glyph ? 30 : 34, id)}</div><b>18:42</b><span>❚❚</span></div>`;
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  body{margin:0;font-family:system-ui,sans-serif;background:#FBF8F1;color:#2F4236;width:1000px}
  .wrap{padding:28px 32px;display:flex;flex-direction:column;gap:20px}
  h1{margin:0;font-size:28px} p{margin:0;font-size:15px;color:#4D5E52;max-width:900px}
  .row{display:flex;gap:28px;align-items:center}
  .hero{background:#fff;border:2px solid #E6DFCF;border-radius:20px;padding:12px}
  figure{margin:0;display:flex;flex-direction:column;align-items:center;gap:2px}
  figcaption{font-size:13px;color:#5E6B60}
  .moods{display:grid;grid-template-columns:repeat(6,1fr);gap:8px;background:#fff;border:2px solid #E6DFCF;border-radius:20px;padding:12px;flex:1}
  .pill{display:inline-flex;align-items:center;gap:10px;border-radius:999px;padding:4px 14px 4px 4px;box-shadow:0 4px 14px rgba(0,0,0,.18);font-size:15px}
  .face{width:30px;height:30px;border-radius:50%;overflow:hidden;display:flex;align-items:center;justify-content:center}
  .page{padding:22px;border-radius:14px;display:flex;gap:20px;align-items:center}
  </style></head><body><div class="wrap">
  <h1>${c.name}</h1><p>${c.idea}</p>
  <div class="row"><div class="hero">${svg(c, 'idle', 260, 'hero')}</div>
  <div class="hero">${svg(c, 'celebrating', 260, 'hero2')}</div></div>
  <div class="moods">${moods}</div>
  <div class="page" style="background:#fff;border:1px solid #ddd;flex-wrap:wrap">${MOODS.map((m,i)=>`<figure>${pill('#fff','#2F4236','g'+i,m)}<figcaption>${m}</figcaption></figure>`).join('')}</div>
  <div class="row">
   <div class="page" style="background:#fff;border:1px solid #ddd">${pill('#fff', '#2F4236', 'p1', 'idle')}${pill('#fff', '#2F4236', 'p2', 'focus')}<span style="font-size:13px">actual on-page size (30px face)</span></div>
   <div class="page" style="background:#1E1F22">${pill('#2A2C30', '#EDEDED', 'p3', 'idle')}${c.icon ? `<svg viewBox="0 0 100 100" width="16" height="16">${c.icon()}</svg><svg viewBox="0 0 100 100" width="32" height="32">${c.icon()}</svg>` : g(c, 'idle', 16, 'fav') + g(c, 'idle', 32, 'fav2')}<span style="font-size:13px;color:#ccc">dark page · 16/32px icon</span></div>
  </div></div></body></html>`;
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1000, height: 800 }, deviceScaleFactor: Number(process.env.DSF || 1) });
  for (const f of process.argv.slice(2)) {
    const file = path.resolve(f);
    delete require.cache[file];
    const c = require(file);
    await page.setContent(sheet(c));
    await page.waitForTimeout(150);
    const out = path.join(__dirname, 'out', path.basename(f, '.cjs') + '.png');
    await page.screenshot({ path: out, fullPage: true });
    console.log(out);
  }
  await browser.close();
})();
