// Mochi logo marks. Flat fills, no pose marks. Each mark comes in two styles:
//   line: Mochi's soft brown line round every shape (brown eyes too)
//   flat: shapes only, no line; ink eyes (as in the current peek logo); a sand edge where it sits on cream
// Every function returns a standalone SVG string.
const fs = require('fs'), path = require('path');
const {ring, poly, cat, bump} = require('../src/mochi.cjs');

const C = {sage: '#5E7F6B', cream: '#F3EEE1', ink: '#2F4236', sand: '#D9CFB4', amber: '#E3B55B',
  blush: '#EBC7B4', brown: '#6B5A3E', deep: '#243329'};

// Mochi's head (H8 Baby): rx 57, ry 49, soft cheek bulges low on each side. Centre at 0 0.
const HEAD = poly(ring(0, 0, 57, 49, t => 1 + .14 * bump(t, 28, 32) + .14 * bump(t, 152, 32), 96));
const BEAK = poly(cat([[-5, 17], [0, 15], [5, 17], [4, 24], [0, 29], [-4, 24]], true, 8));
let uid = 0;

// eyes: 'open' | 'happy' (closed, curved up) | 'calm' (closed, curved down)
function head({line = true, eyes = 'open', look = [0, 0], lw = 5.5, eyeK = 1, edge = 0, cheeks = true} = {}) {
  const id = 'h' + (uid++), col = line ? C.brown : C.ink, [lx, ly] = look, o = [];
  if (edge) o.push(`<path d="${HEAD}" fill="${C.sand}" stroke="${C.sand}" stroke-width="${edge * 2}" stroke-linejoin="round"/>`);
  o.push(`<clipPath id="${id}"><path d="${HEAD}"/></clipPath><path d="${HEAD}" fill="${C.cream}"/>`);
  o.push(`<path clip-path="url(#${id})" d="M-100 -60H100V-4C60 -2 28 -16 0 -16C-28 -16 -60 -2 -100 -4Z" fill="${C.sand}"/>`);
  if (line) o.push(`<path d="${HEAD}" fill="none" stroke="${col}" stroke-width="${lw}" stroke-linejoin="round"/>`);
  if (cheeks) for (const q of [-1, 1]) o.push(`<ellipse cx="${q * 34 + lx * .4}" cy="${28 + ly * .3}" rx="6.5" ry="3.8" fill="${C.blush}"/>`);
  for (const q of [-1, 1]) {
    const x = q * 26 + lx, y = 14 + ly, a = 7 * eyeK;
    if (eyes === 'open') o.push(`<ellipse cx="${x}" cy="${y}" rx="${3.8 * eyeK}" ry="${8 * eyeK}" fill="${col}"/>`);
    else {
      const up = eyes === 'happy';
      o.push(`<path d="M${x - a} ${y + (up ? 2.5 : -2)}Q${x} ${y + (up ? -7.5 : 6.5)} ${x + a} ${y + (up ? 2.5 : -2)}" fill="none" stroke="${col}" stroke-width="${3.6 * eyeK}" stroke-linecap="round"/>`);
    }
  }
  o.push(`<path transform="translate(${lx * .8} ${ly * .6})" d="${BEAK}" fill="${C.amber}"${line ? ` stroke="${col}" stroke-width="2.2" stroke-linejoin="round"` : ''}/>`);
  return o.join('');
}

const svg = (vb, body, w) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}"${w ? ` width="${w}"` : ''}>${body}</svg>`;

// Sage rounded square (same 256 / rx 56 tile as the current logo) with Mochi's head placed inside.
function tile(place, opts) {
  const id = 't' + (uid++);
  return svg('0 0 256 256', `<clipPath id="${id}"><rect width="256" height="256" rx="56"/></clipPath><rect width="256" height="256" rx="56" fill="${C.sage}"/><g clip-path="url(#${id})"><g transform="${place}">${head(opts)}</g></g>`);
}

const MARKS = {
  // L1 · peeks
  L1a: (line) => tile('translate(128 194) scale(1.72)', {line, eyes: 'open', look: [0, -2]}),
  L1b: (line) => tile('translate(160 176) rotate(-14) scale(1.78)', {line, eyes: 'happy', look: [-7, -1]}),
  L1c: (line) => tile('translate(214 150) rotate(-24) scale(1.9)', {line, eyes: 'open', look: [-9, -2]}),
  // L2 · front face fills the tile
  L2: (line) => tile('translate(128 140) scale(1.9)', {line, eyes: 'open'}),
  // L3 · full Mochi standing, no tile
  L3: (line, onLight = true) => svg('14 26 172 172', bird({line, edge: !line && onLight ? 4 : 0})),
  // L4 · the head alone (it is the "o" in the wordmark)
  L4: (line, onLight = true) => svg('-64 -64 128 128', `<g transform="translate(0 4)">${head({line, edge: !line && onLight ? 4 : 0})}</g>`),
};

// Full Mochi (suggested proportions: bw .8, bh .74), flat, wings folded, standing. 0 0 200 200 frame.
function bird({line = true, edge = 0} = {}) {
  const col = line ? C.brown : C.ink, lw = 5;
  const bd = poly(ring(100, 139.6, 36, 27.4, () => 1, 96));
  const leafPts = [[65, 106], [53, 114], [46, 127], [47, 142], [56, 155], [66, 145], [71, 130], [71, 114]].map(([x, y]) => [100 + (x - 100) * .8, 167 + (y - 167) * .74]);
  const wings = [leafPts, leafPts.map(([x, y]) => [200 - x, y])].map(p => poly(cat(p, true, 8)));
  const st = line ? ` stroke="${col}" stroke-width="${lw}" stroke-linejoin="round"` : '';
  const feet = [84, 116].map(x => {
    const s = x < 100 ? 1 : -1;
    return `<path d="M${x} 162V174M${x} 173L${x - s * 9} 180M${x} 173L${x - s} 182M${x} 173L${x + s * 7} 179" fill="none" stroke="${col}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`;
  }).join('');
  const rim = edge ? [bd, ...wings].map(d => `<path d="${d}" fill="${C.sand}" stroke="${C.sand}" stroke-width="${edge * 2}" stroke-linejoin="round"/>`).join('') : '';
  return feet + rim + `<path d="${bd}" fill="${C.cream}"${st}/>` + wings.map(d => `<path d="${d}" fill="${C.sand}"${st}/>`).join('') +
    `<g transform="translate(100 84)">${head({line, lw, edge})}</g>`;
}

// ---- wordmark (outlined Nunito 700 from design/logo-concepts/wordmark-draft) ----
const WM = fs.readFileSync(path.join(__dirname, '../../logo-concepts/wordmark-draft/plover-wordmark.svg'), 'utf8');
const GLYPHS = [...WM.matchAll(/<path transform="translate\((\d+),0\)" d="([^"]+)"\/>/g)].map(m => ({x: +m[1], d: m[2]}));
const WORD_W = 2777.2581, WORD_H = 901, BASE = 713;
// glyph group in wordmark units (0 0 2777 901); skip: glyph index to leave out; shift: per-glyph extra x
const word = (fill, {skip = -1, shift = []} = {}) => `<g fill="${fill}" transform="translate(-65,${BASE}) scale(1,-1)">${GLYPHS.map((g, i) => i === skip ? '' : `<path transform="translate(${g.x + (shift[i] || 0)},0)" d="${g.d}"/>`).join('')}</g>`;

// Horizontal lockup. Symbol 128 high; word 104 high; gap 24 (the draft's proportions).
function lockup(key, line, dark = false) {
  const ink = dark ? C.cream : C.ink, K = 104 / WORD_H;
  const inner = s => s.replace(/^<svg[^>]*>|<\/svg>$/g, '');
  if (key === 'L4') return lockupO(line, dark);
  if (key === 'L3') {
    // the bird stands on the baseline, about 1.3 times the height of the l
    const B = bird({line, edge: !line && !dark ? 4 : 0}), bs = .76, yb = 112;
    const tx = 6 - 40 * bs, ty = yb + 1 - 182 * bs, wx = tx + 160 * bs + 16;
    return svg(`0 0 ${wx + WORD_W * K + 4} ${yb + 24}`, `<g transform="translate(${tx} ${ty}) scale(${bs})">${B}</g><g transform="translate(${wx} ${yb - BASE * K}) scale(${K})">${word(ink)}</g>`);
  }
  const s = MARKS[key](line);
  return svg(`0 0 ${152 + WORD_W * K} 128`, `<svg width="128" height="128" viewBox="0 0 256 256">${inner(s)}</svg><g transform="translate(152 12) scale(${K})">${word(ink)}</g>`);
}

// L4: Mochi's head replaces the "o". The head is a little larger than the o, so the letters after it move right.
function lockupO(line, dark) {
  const ink = dark ? C.cream : C.ink, K = 120 / WORD_H, d = 120;
  const hs = 5.1, cx = 878 - 65 + 288 + d / 2, cy = BASE - 262;
  const g = `<g transform="translate(-6 0)"><g transform="scale(${K})">${word(ink, {skip: 2, shift: [0, 0, 0, d, d, d]})}<g transform="translate(${cx} ${cy}) scale(${hs})">${head({line, lw: 6.5, eyeK: 1.2, edge: !line && !dark ? 3.5 : 0})}</g></g></g>`;
  return svg(`0 0 ${(WORD_W + d) * K} ${WORD_H * K}`, g);
}

const OPTIONS = [
  {key: 'L1a', name: 'L1a · Peek from the bottom', cap: 'Mochi looks up from the bottom edge. Eyes open.'},
  {key: 'L1b', name: 'L1b · Peek from the corner', cap: 'Mochi leans in from the bottom-right corner. Happy closed eyes. Like the current logo.'},
  {key: 'L1c', name: 'L1c · Peek from the side', cap: 'Mochi looks round the right edge. One eye shows.'},
  {key: 'L2', name: 'L2 · Mochi face', cap: 'The front face fills the sage square. App-icon style.'},
  {key: 'L3', name: 'L3 · Mochi standing', cap: 'The full Mochi stands next to the name. No square.'},
  {key: 'L4', name: 'L4 · Mochi is the "o"', cap: 'The head replaces the "o" in the name. The head alone is the symbol.'},
];

module.exports = {C, head, bird, MARKS, OPTIONS, lockup, svg, word, WORD_W, WORD_H};

if (require.main === module) {
  for (const {key} of OPTIONS) for (const line of [true, false]) {
    const t = line ? 'line' : 'flat';
    fs.writeFileSync(path.join(__dirname, `plover-${key}-${t}.svg`), MARKS[key](line));
    fs.writeFileSync(path.join(__dirname, `plover-${key}-${t}-lockup.svg`), lockup(key, line));
  }
  console.log('svgs written');
}
