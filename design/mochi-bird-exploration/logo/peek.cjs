// L1b and L1c again, larger, with Mochi's own uneven brush line (V4, as in src/pose.cjs).
// node peek.cjs  ->  plover-L1{b,c}-peek{1..4}.svg and renders/logo-peek.png
const fs = require('fs'), path = require('path');
const {C, MARKS, svg, lockup} = require('./marks.cjs');
const {line, cat, ring, poly, taper, bump} = require('../src/mochi.cjs');
const CREAM = C.cream, R = Math.PI / 180;
const {favSvg} = require('./favicon.cjs');
let uid = 0;
const F = (p, f) => `<path d="${poly(p)}" fill="${f}"/>`;
// one brush stroke: swells in the middle and fades at the ends; loose adds a second, uneven swell
const stroke = (p, m, loose = 0) => line(p, q => m * taper(q.t) * (1 + loose * Math.sin(q.t * 11 + .6)), C.brown, false);

function head({eyes, look: [lx, ly], loose}) {
  const id = 'p' + (uid++), k = loose ? 1 : 0;
  // loose: the outline itself is a little lopsided, as if drawn in one go
  const hd = ring(0, 0, 57, 49, t => 1 + .14 * bump(t, 28, 32) + .14 * bump(t, 152, 32) + k * (.02 * Math.sin(2 * t * R + .9) + .013 * Math.sin(3 * t * R + 2) + .007 * Math.sin(5 * t * R)));
  const cap = k ? 'M-100 -80H100V-1C66 -3 40 -13 12 -17C-10 -20 -30 -11 -44 -8C-60 -4 -80 -4 -100 -6Z' : 'M-100 -80H100V-4C60 -2 28 -16 0 -16C-28 -16 -60 -2 -100 -4Z';
  let o = F(hd, CREAM) + `<clipPath id="${id}"><path d="${poly(hd)}"/></clipPath><path clip-path="url(#${id})" d="${cap}" fill="${C.sand}"/>`;
  o += stroke([...hd.slice(68), ...hd.slice(0, 14)], 7, k * .2) + stroke(hd.slice(10, 72), 4.2, k * .25);
  for (const q of [-1, 1]) {
    const x = q * 26 + lx, y = 14 + ly + k * q * .8;
    o += `<ellipse cx="${q * 34 + lx * .4}" cy="${28 + ly * .3}" rx="6.5" ry="3.8" fill="${C.blush}"/>`;
    o += eyes === 'happy' ? stroke(Array.from({length: 41}, (_, i) => { const u = i / 20 - 1; return [x + u * 7.5, y - 3 + 6 * u * u]; }), 4) : `<ellipse cx="${x}" cy="${y}" rx="3.9" ry="8.2" fill="${C.brown}"/>`;
  }
  const bk = cat([[-5, 17], [0, 15], [5, 17], [4, 24], [0, 29], [-4, 24]].map(([x, y]) => [x + lx * .8, y + ly * .6]), true);
  return o + F(bk, C.amber) + line(bk, q => 2.4 * (.5 + .5 * Math.abs(q.ny)), C.brown);
}

// hand-drawn square: a soft superellipse with a slow wobble
const sq = (r, wob) => Array.from({length: 720}, (_, i) => {
  const t = i * .5 * R, s = v => Math.sign(v) * Math.abs(v) ** .42, m = 1 + wob * (.011 * Math.sin(2 * t + .5) + .009 * Math.sin(3 * t + 1.7) + .004 * Math.sin(7 * t));
  return [128 + r * s(Math.cos(t)) * m, 128 + r * s(Math.sin(t)) * m];
});
function mark(key, {loose, hand, border}) {
  const id = 'q' + (uid++), p = PLACE[key], pts = sq(border ? 120 : 125, .65);
  const shape = hand ? `<path d="${poly(pts)}"/>` : '<rect width="256" height="256" rx="56"/>';
  const b = border ? line(pts, q => 8 + 3 * Math.sin(q.t * 12.5664 + 1) + 1.2 * Math.sin(q.t * 31.416), C.brown) : '';
  return svg('0 0 256 256', `<clipPath id="${id}">${shape}</clipPath><g clip-path="url(#${id})"><rect width="256" height="256" fill="${C.sage}"/><g transform="${p.at}">${head({...p, loose})}</g></g>${b}`);
}
const PLACE = {
  L1b: {at: 'translate(149 148) rotate(-12) scale(2.1)', eyes: 'happy', look: [-7, -1]},
  L1c: {at: 'translate(212 138) rotate(-15) scale(2.3)', eyes: 'open', look: [-3, -2]},
  // version 1 with both eyes open and in view
  E1: {at: 'translate(149 148) rotate(-12) scale(2.1)', eyes: 'open', look: [-7, -1]},
  E2: {at: 'translate(166 166) rotate(-20) scale(2.15)', eyes: 'open', look: [-10, -4]},
  E3: {at: 'translate(184 138) rotate(-15) scale(2.3)', eyes: 'open', look: [-10, -2]},
};
const EYES = [['E1', 'A · Corner, open eyes', 'same place as before'], ['E2', 'B · Deeper in the corner', 'more tilt, more of a peek'], ['E3', 'C · From the side', 'L1c, moved in to show both eyes']];
const VARS = [
  ['1 · Mochi brush', 'the same line as Mochi', {}],
  ['2 · Looser', 'the head is uneven too', {loose: 1}],
  ['3 · Looser + soft square', 'the square is hand-drawn', {loose: 1, hand: 1}],
  ['4 · Brush border', 'a brown line round the square', {loose: 1, hand: 1, border: 1}],
];
module.exports = {mark, VARS};

if (require.main === module) (async () => {
  const src = s => 'data:image/svg+xml;base64,' + Buffer.from(s).toString('base64');
  const px = s => [48, 32, 16].map(n => `<canvas data-src="${src(s)}" width=${n * 2} height=${n * 2} style="width:${n}px;height:${n}px"></canvas>`).join('');
  const font = fs.readFileSync(path.join(__dirname, '../../brand/fonts/lexend.woff2')).toString('base64');
  const cell = (s, n, d) => `<figure><img width=230 src="${src(s)}"><div class=px>${px(s)}</div><div class="px dk">${px(s)}</div><b>${n}</b><small>${d}</small></figure>`;
  const row = key => `<h2>${key} · ${key === 'L1b' ? 'Peek from the corner' : 'Peek from the side'}</h2><div class=row>${cell(MARKS[key](true), 'Before', 'even line, small bird')}${VARS.map(([n, d, o], i) => {
    const s = mark(key, o); fs.writeFileSync(path.join(__dirname, `plover-${key}-peek${i + 1}.svg`), s); return cell(s, n, d);
  }).join('')}</div>`;
  const eyes = `<h2>Mochi brush · both eyes</h2><div class=row>${cell(mark('L1b', {}), 'Before', 'L1b version 1, closed eyes')}${EYES.map(([k, n, d]) => { const s = mark(k, {}); fs.writeFileSync(path.join(__dirname, `plover-${k}.svg`), s); return cell(s, n, d); }).join('')}</div>`;
  // the owner's choice (2026-12-06): B, as the logo, the lockups and the 16 px icon
  MARKS.E2 = () => mark('E2', {});
  const save = (n, s) => (fs.writeFileSync(path.join(__dirname, `plover-mochi-${n}.svg`), s), src(s));
  const logo = save('logo', MARKS.E2()), lkL = save('lockup', lockup('E2', true)), lkD = save('lockup-dark', lockup('E2', true, true)), fav = save('16', favSvg('corner'));
  const panel = (bg, fg, lk) => `<figure style="width:auto;background:${bg};color:${fg};padding:28px 36px"><div style="display:flex;gap:48px;align-items:center"><img width=200 src="${logo}"><img height=92 src="${lk}"><div><img width=128 height=128 src="${fav}"><div style="margin-top:14px"><img width=16 height=16 src="${fav}"></div></div></div></figure>`;
  const chosen = `<h2>The chosen logo · logo, with the name, 16 px icon (enlarged and real size)</h2>${panel(C.cream, C.ink, lkL)}<div style="height:16px"></div>${panel(C.deep, C.cream, lkD)}`;
  // the face is brand cream, so on cream pages the corner vanishes: two ways to keep the edge
  const over = x => MARKS.E2().replace('</svg>', x + '</svg>');
  const rim = over(`<rect x="5" y="5" width="246" height="246" rx="51" fill="none" stroke="${C.sage}" stroke-width="10"/>`);
  const brim = over(`<rect x="4" y="4" width="248" height="248" rx="52" fill="none" stroke="${C.brown}" stroke-width="8"/>`);
  fs.writeFileSync(path.join(__dirname, 'plover-mochi-logo-rim.svg'), rim);
  const edge = `<style>figure{background:${C.cream}}</style><h2>B on a cream page</h2><div class=row>${cell(MARKS.E2(), 'B', 'the corner disappears')}${cell(rim, 'B1 · Green edge', 'a thin sage edge')}${cell(brim, 'B2 · Brown edge', 'a thin brown edge')}</div>`;
  const html = body => `<meta charset=utf-8><style>@font-face{font-family:Lexend;src:url(data:font/woff2;base64,${font})}body{margin:0;background:${C.cream};font-family:Lexend;color:${C.ink}}#x{padding:32px;display:inline-block}h2{margin:8px 0 14px;font-weight:500}.row{display:flex;gap:16px;margin-bottom:20px}figure{margin:0;background:#FAF6EC;border:1.5px solid ${C.sand};border-radius:20px;padding:20px 16px;width:240px;text-align:center}.px{display:flex;gap:16px;justify-content:center;align-items:center;margin-top:10px;padding:10px;border-radius:12px}.dk{background:${C.deep}}b{display:block;margin-top:12px;font-weight:600}small{color:#4b5b50}</style><div id=x>${body}</div><script>window.done=Promise.all([...document.querySelectorAll('canvas')].map(c=>new Promise(r=>{const i=new Image();i.onload=()=>{c.getContext('2d').drawImage(i,0,0,c.width,c.height);r()};i.src=c.dataset.src})))</script>`;
  const {chromium} = require('../../../extension/node_modules/@playwright/test');
  const b = await chromium.launch(process.env.PW_CHROMIUM_PATH ? {executablePath: process.env.PW_CHROMIUM_PATH} : {}), p = await b.newPage({deviceScaleFactor: 2, viewport: {width: 1600, height: 900}});
  for (const [body, out] of [[row('L1b') + row('L1c'), 'logo-peek'], [eyes, 'logo-peek-eyes'], [chosen, 'logo-chosen'], [edge, 'logo-edge']]) {
    await p.setContent(html(body)); await p.evaluate(() => window.done); await p.evaluate(() => document.fonts.ready);
    await p.locator('#x').screenshot({path: path.join(__dirname, `../renders/${out}.png`)});
  }
  await b.close();
})();
