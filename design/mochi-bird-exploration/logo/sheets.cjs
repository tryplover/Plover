// Logo sheets: renders/logo-options.png and renders/logo-sizes.png.
// cd design/mochi-bird-exploration/logo && NODE_PATH=$(npm root -g) node sheets.cjs
const fs = require('fs'), path = require('path');
const {C, MARKS, OPTIONS, lockup} = require('./marks.cjs');
const {FAV, favSvg} = require('./favicon.cjs');

const font = n => fs.readFileSync(path.join(__dirname, `../../brand/fonts/${n}.woff2`)).toString('base64');
const FONTS = `@font-face{font-family:Lexend;src:url(data:font/woff2;base64,${font('lexend')})}@font-face{font-family:Nunito;src:url(data:font/woff2;base64,${font('nunito')});font-weight:200 1000}`;
const src = s => 'data:image/svg+xml;base64,' + Buffer.from(s).toString('base64');
const img = (s, w, h = '') => `<img src="${src(s)}" width="${w}"${h ? ` height="${h}"` : ''}>`;
// a true 1x raster (canvas at the CSS size), shown pixel for pixel on the 2x screenshot
const px = (s, n, show = n) => `<canvas class="px" data-src="${src(s)}" width="${n}" height="${n}" style="width:${show}px;height:${show}px"></canvas>`;
const RASTER = `<script>window.done=Promise.all([...document.querySelectorAll('canvas.px')].map(c=>new Promise(r=>{const i=new Image();i.onload=()=>{c.getContext('2d').drawImage(i,0,0,c.width,c.height);r()};i.src=c.dataset.src})))</script>`;
const CSS = `${FONTS}body{margin:0;background:${C.cream};font-family:Lexend;color:${C.ink}}#x{padding:40px;display:inline-flex;flex-direction:column;gap:18px;background:${C.cream}}
h1{font-size:30px;margin:0;font-weight:500}p.sub{margin:0 0 6px;font-size:16px;color:#5a6a5f}canvas.px{image-rendering:pixelated}
.card{background:#FAF6EC;border:1.5px solid ${C.sand};border-radius:20px;padding:22px 26px;display:flex;gap:28px;align-items:center}
.lab{width:220px;flex:none}.lab b{display:block;font-size:20px;font-weight:600;margin-bottom:6px}.lab span{font-size:14px;line-height:1.45;color:#4b5b50}
.big{display:flex;flex-direction:column;align-items:center;gap:8px;font-size:13px;color:#5a6a5f}.lk{display:flex;flex-direction:column;gap:18px}
.tag{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:${C.sage};font-weight:600}`;

const page = (body, w) => `<meta charset=utf-8><style>${CSS}</style><div id=x style="width:${w}px">${body}</div>${RASTER}`;

async function shoot(html, out, width) {
  // snap.cjs does not wait for the canvas rasters; do it here with the same Playwright
  const pw = require('playwright'), f = path.join(require('os').tmpdir(), `logo-${Date.now()}.html`);
  fs.writeFileSync(f, html);
  const b = await pw.chromium.launch(), p = await b.newPage({deviceScaleFactor: 2, viewport: {width, height: 900}});
  await p.goto('file://' + f); await p.evaluate(() => window.done); await p.evaluate(() => document.fonts.ready);
  await p.locator('#x').screenshot({path: out}); await b.close(); fs.unlinkSync(f);
}

// ---------- sheet 1: options ----------
function optionsSheet() {
  const cards = OPTIONS.map(({key, name, cap}) => `<div class=card><div class=lab><b>${name}</b><span>${cap}</span></div>
   <div class=big>${img(MARKS[key](true), 230)}With line</div><div class=big>${img(MARKS[key](false), 230)}Flat, no line</div>
   <div class=lk><div class=tag>Lockup · with line</div>${img(lockup(key, true), '', 92)}<div class=tag>Lockup · flat</div>${img(lockup(key, false), '', 92)}</div></div>`).join('');
  return page(`<h1>plover logo with Mochi · options</h1><p class=sub>Each option shows Mochi with the brown line and as flat shapes. The lockup puts the symbol next to the "plover" name.</p>${cards}
  <p class=sub style="margin-top:8px">The flat version has no brown line. On a sage square it needs no edge. On cream, a sand edge keeps the cream bird visible. Amber is on the beak only.</p>`, 1640);
}

// ---------- sheet 2: sizes ----------
const SIZES = [128, 48, 32, 16];
function sizesSheet() {
  const cell = (s, bg) => `<div style="background:${bg};border-radius:16px;padding:16px 20px;display:flex;align-items:center;gap:22px">${SIZES.map(n => px(s, n)).join('')}${px(s, 16, 64)}</div>`;
  const rows = OPTIONS.flatMap(({key, name}) => [true, false].map(line => {
    const light = MARKS[key](line, true), dark = MARKS[key](line, false);
    return `<div style="display:flex;gap:16px;align-items:center"><div class=lab style="width:200px"><b style="font-size:16px">${name.split(' · ')[0]} · ${line ? 'line' : 'flat'}</b><span>${name.split(' · ')[1]}</span></div>${cell(light, C.cream)}${cell(dark, C.deep)}</div>`;
  })).join('');
  const head = `<div style="display:flex;gap:16px;font-size:13px;color:#5a6a5f"><span style="width:200px"></span><span style="width:${128 + 48 + 32 + 16 + 64 + 22 * 4 + 40}px">On cream #F3EEE1 · 128, 48, 32, 16 px · 16 px zoomed 4x</span><span>On deep ink #243329 · same sizes</span></div>`;

  const favs = Object.entries(FAV).map(([k, f]) => `<div class=big style="gap:10px"><div style="display:flex;gap:18px;align-items:center;background:${C.cream};padding:14px;border-radius:12px">${px(favSvg(k), 16)}${px(favSvg(k), 16, 128)}</div>
    <div style="display:flex;gap:18px;align-items:center;background:${C.deep};padding:14px;border-radius:12px">${px(favSvg(k), 16)}${px(favSvg(k), 16, 128)}</div><b style="color:${C.ink};font-size:14px">${f.name}</b><span style="max-width:300px;text-align:center">${f.cap}</span></div>`).join('');

  const fav = favSvg('main');
  const ctx = context(fav);
  return page(`<h1>plover logo with Mochi · sizes</h1><p class=sub>Each mark is drawn as a real bitmap at each size, then shown pixel for pixel. Judge the 16 px images.</p>${head}${rows}
  <h1 style="margin-top:18px">16 px favicon, drawn by hand</h1><p class=sub>The scaled marks blur at 16 px. These are drawn pixel by pixel on a 16 × 16 grid.</p><div style="display:flex;gap:40px">${favs}</div>
  <h1 style="margin-top:18px">In context</h1><p class=sub>Recommended: L2 flat, with the F1 favicon. Here they are in real places, at real size.</p>${ctx}`, 1500);
}

function context(fav) {
  const lk = lockup('L2', false), lkD = lockup('L2', false, true);
  const tab = (bg, fg, tabBg, bar) => `<div style="background:${bg};border-radius:12px;overflow:hidden;width:640px;font-family:system-ui,Lexend;font-size:12.5px">
   <div style="display:flex;gap:2px;padding:8px 10px 0">
    <div style="background:${tabBg};color:${fg};border-radius:9px 9px 0 0;padding:8px 12px;display:flex;gap:8px;align-items:center;width:190px">${px(fav, 16)}<span>plover · One step at a time</span></div>
    <div style="color:${fg};opacity:.7;padding:8px 12px;display:flex;gap:8px;align-items:center;width:160px"><span style="width:16px;height:16px;border-radius:4px;background:#8a8f94"></span>Inbox (3)</div>
    <div style="color:${fg};opacity:.7;padding:8px 12px;display:flex;gap:8px;align-items:center;width:150px"><span style="width:16px;height:16px;border-radius:50%;background:#6c8db8"></span>Docs</div></div>
   <div style="background:${tabBg};padding:7px 10px;display:flex;gap:10px;align-items:center">
    <span style="color:${fg};opacity:.6">‹ › ⟳</span><div style="flex:1;background:${bar};color:${fg};border-radius:16px;padding:6px 14px">plover.app</div>
    <span style="width:16px;height:16px;border-radius:4px;background:#9aa0a6"></span>${px(fav, 16)}<span style="width:16px;height:16px;border-radius:50%;background:#9aa0a6"></span><span style="color:${fg};opacity:.6">⋮</span></div></div>`;
  const site = (bg, fg, l) => `<div style="background:${bg};border-radius:14px;width:640px;padding:20px 26px;display:flex;align-items:center;color:${fg}">${img(l, '', 34)}<span style="flex:1"></span><span style="font-size:15px;margin-left:26px">How it works</span><span style="font-size:15px;margin-left:26px">FAQ</span><span style="font-size:15px;margin-left:26px;background:${C.sage};color:${C.cream};padding:8px 16px;border-radius:10px">Get Plover</span></div>`;
  const popup = (bg, card, fg, l) => `<div style="background:${bg};border-radius:14px;width:340px;padding:16px 18px;color:${fg};box-shadow:0 2px 10px #2f423622">
    <div style="display:flex;align-items:center;gap:10px">${img(l, '', 26)}<span style="flex:1"></span><span style="font-size:18px;opacity:.7">⚙</span></div>
    <div style="background:${card};border-radius:14px;padding:14px 16px;margin-top:14px"><div style="font-size:13px;opacity:.75">Now</div><div style="font-size:16px;margin-top:2px">Draft the intro</div><div style="font-size:28px;font-weight:500;margin-top:6px">18:42</div></div></div>`;
  return `<div style="display:grid;grid-template-columns:auto auto;gap:22px 30px;align-items:start">
   <div class=lk><div class=tag>Browser tab and toolbar · Chrome light</div>${tab('#DEE1E6', '#202124', '#FFFFFF'.replace('FFFFFF', 'F8F9FA'), '#E8EAED')}</div>
   <div class=lk><div class=tag>Browser tab and toolbar · Chrome dark</div>${tab('#202124', '#E8EAED', '#35363A', '#202124')}</div>
   <div class=lk><div class=tag>Website header · light</div>${site('#FAF6EC', C.ink, lk)}</div>
   <div class=lk><div class=tag>Website header · dark</div>${site(C.deep, C.cream, lkD)}</div>
   <div class=lk><div class=tag>Popup header · light and dark</div><div style="display:flex;gap:20px">${popup('#FAF6EC', '#EFE8D8', C.ink, lk)}${popup(C.deep, C.ink, C.cream, lkD)}</div></div></div>`;
}

(async () => {
  const R = path.join(__dirname, '../renders');
  const which = process.argv[2] || 'all';
  if (which !== 'sizes') await shoot(optionsSheet(), path.join(R, 'logo-options.png'), 1720);
  if (which !== 'options') await shoot(sizesSheet(), path.join(R, 'logo-sizes.png'), 1580);
  console.log('done');
})();
