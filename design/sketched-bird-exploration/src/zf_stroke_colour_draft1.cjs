// Coloured pencil: warm sepia outline, light sand and peach laid on in short directional strokes over a waxy paper tooth.
const make = require('./zf_stroke_base.cjs');
const SEPIA = '#7A4A2C', SEPIA_D = '#57321E', SAND = '#D59A55', PEACH = '#EE8466', BROWN_EYE = '#3A2216';
// Short strokes following the form: rows of tangential flicks along nested arcs.
function strokes(H, cx, cy, rx, ry, a0, a1, rows, per, len, w, color, alpha, seed, tilt = 18) {
  const r = H.rng(seed);
  let s = '';
  for (let k = 0; k < rows; k++) {
    const f = 1 - k / rows * 0.75;
    const n = Math.max(2, Math.round(per * f));
    const aa0 = a0 + (a1 - a0) * k * 0.06, aa1 = a1 - (a1 - a0) * k * 0.12;
    for (let i = 0; i < n; i++) {
      const t = (i + r() * 0.8) / n;
      const a = ((aa0 + (aa1 - aa0) * t) * Math.PI) / 180;
      const x = cx + Math.cos(a) * rx * f, y = cy + Math.sin(a) * ry * f;
      const ta = a + Math.PI / 2 + ((tilt + (r() - 0.5) * 16) * Math.PI) / 180;
      const l = len * (0.7 + r() * 0.5);
      s += H.basePencil([[x - Math.cos(ta) * l / 2, y - Math.sin(ta) * l / 2], [x + Math.cos(ta) * l / 2, y + Math.sin(ta) * l / 2]], { w: w * (0.8 + r() * 0.4), passes: 1, n: 5, jit: 0, wob: 0.2, tin: 0.2, tout: 0.45, alpha: alpha * (0.7 + r() * 0.3), color, seed: seed + k * 31 + i });
    }
  }
  return s;
}
const wax = (id, freq = 1.1, k = 2.2) => `<filter id="${id}" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="2" seed="7" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -${k} ${(k * 0.86).toFixed(2)}" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter>`;
module.exports = make({
  name: 'ZF stroke · coloured pencil (draft)',
  idea: 'The v10t bird in coloured pencil: a warm sepia outline instead of graphite, with sand on the back and peach on the cheek pencilled in short directional strokes over a waxy paper tooth, so the paper shows through.',
  graph: BROWN_EYE,
  dark: '#2E1A10',
  pencil(pts, o, H) {
    const g = H.ctx === 'glyph';
    let color = o.color;
    if (color === undefined || color === H.GRAPH) color = SEPIA;
    else if (color === H.DARK) color = SEPIA_D;
    return H.basePencil(pts, Object.assign({}, o, { color, w: (o.w ?? 2) * (g ? 1 : 1.05), passes: Math.max(1, (o.passes ?? 3) - (g ? 0 : 1)), alpha: Math.min(1, (o.alpha ?? 0.8) * 1.1) }));
  },
  grain(id) { return wax(id, 1.2, 1.6); },
  wash(uid, H) {
    return `<defs>${wax('cw' + uid, 1.3, 2.4)}</defs><g clip-path="url(#bc${uid})" filter="url(#cw${uid})">` +
      strokes(H, 100, 110, 49, 47, 150, 300, 5, 22, 10, 2.6, SAND, 0.75, 501) +
      strokes(H, 100, 110, 49, 47, 40, 140, 2, 14, 8, 2, SAND, 0.35, 551, -10) + `</g>`;
  },
  cheek(H) {
    return `<g>${strokes(H, 132, 111, 4, 3, 0, 360, 2, 7, 6, 2.2, PEACH, 0.85, 601, 50)}</g>`;
  },
  gwash(bc, bx, by, rx, ry, H) {
    return `<defs>${wax('gw' + bc, 1.6, 1.8)}</defs><g clip-path="url(#${bc})" filter="url(#gw${bc})">` + strokes(H, bx, by, rx - 1, ry - 1, 150, 300, 3, 9, 13, 4.4, SAND, 0.85, 701) + `</g>`;
  },
  glyphCheek(H) {
    return strokes(H, 64, 66, 3, 2, 0, 360, 1, 4, 8, 3.6, PEACH, 0.9, 801, 50);
  },
});
