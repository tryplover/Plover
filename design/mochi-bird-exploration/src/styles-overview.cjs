// One row per style: idle, working, nudging, celebrating, plus the 30px mini player on light and dark.
const snap = require('./snap.cjs');
const S = ['base', 'rubberhose', 'midcentury', 'softanime', 'stopmotion', 'picturebook', 'pixel'];
const NAME = { base: 'Baseline (today)', rubberhose: '1930s rubber hose', midcentury: '1950s mid-century', softanime: 'Soft anime film', stopmotion: 'Stop-motion clay and felt', picturebook: 'Picture book', pixel: 'Pixel art' };
const DISC = { idle: '#F3EEE1', working: '#E3ECE4', nudging: '#FBE7D3', celebrating: '#F8E6B0' };
const M = ['idle', 'working', 'nudging', 'celebrating'];
const row = (s) => {
  const st = require('./style_' + s + '.cjs');
  const big = M.map((m, i) => `<svg viewBox="0 0 200 200" width="150" height="150">${st.bird(m, s + 'b' + i)}</svg>`).join('');
  const pill = (dark) => `<div class="pg ${dark ? 'dk' : ''}">${M.map((m, i) => `<span class="face" style="background:${DISC[m]}"><svg viewBox="0 0 100 100" width="34" height="34">${st.face(m, s + (dark ? 'd' : 'l') + i)}</svg></span>`).join('')}</div>`;
  return `<div class="r"><div class="n">${NAME[s]}</div>${big}<div class="pills">${pill(false)}${pill(true)}</div></div>`;
};
const html = `<meta charset=utf-8><style>body{margin:0;background:#E9E4D6;font-family:Nunito,system-ui,sans-serif;color:#2F4236}
#x{padding:22px;display:flex;flex-direction:column;gap:10px;width:1180px}h1{margin:0 0 4px;font-size:28px}
.r{display:flex;align-items:center;gap:6px;background:#F3EEE1;border-radius:16px;padding:6px 12px}.n{width:150px;font-weight:700;font-size:17px}
.pills{display:flex;flex-direction:column;gap:6px;margin-left:8px}.pg{display:flex;gap:6px;background:#fff;border-radius:10px;padding:6px}.pg.dk{background:#1E1F22}
.face{width:30px;height:30px;border-radius:50%;overflow:hidden;display:flex;align-items:center;justify-content:center}</style>
<div id=x><h1>Mochi in six animation styles · idle, working, nudging, celebrating, and the 30px mini player</h1>${S.map(row).join('')}</div>`;
snap(html, '../renders/styles-overview.png', 1240).then(() => console.log('ok'));
