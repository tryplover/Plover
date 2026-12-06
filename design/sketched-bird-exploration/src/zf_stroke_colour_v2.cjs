// Coloured pencil: warm sepia outline, light sand and peach laid on in short directional strokes over a waxy paper tooth.
const make = require('./zf_stroke_base_v2.cjs');
const SEPIA = '#6B3D22', SEPIA_D = '#57321E', SAND = '#D59A55', PEACH = '#EE8466', BROWN_EYE = '#3A2216';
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
// Coloured-pencil fill: many short parallel strokes, densest at a source point and thinning out with distance.
function fill(H, cx, cy, rad, n, ang, len, w, color, alpha, seed, sx = 1, sy = 1) {
  const r = H.rng(seed);
  let s = '';
  const a = (ang * Math.PI) / 180;
  for (let i = 0; i < n; i++) {
    const d = Math.pow(r(), 0.75) * rad, th = r() * Math.PI * 2;
    const x = cx + Math.cos(th) * d * sx, y = cy + Math.sin(th) * d * sy;
    const k = 1 - d / rad;
    const aa = a + (r() - 0.5) * 0.25, l = len * (0.7 + r() * 0.6);
    s += H.basePencil([[x - Math.cos(aa) * l / 2, y - Math.sin(aa) * l / 2], [x + Math.cos(aa) * l / 2, y + Math.sin(aa) * l / 2]], { w: w * (0.8 + r() * 0.4), passes: 1, n: 5, jit: 0, wob: 0.15, tin: 0.25, tout: 0.4, alpha: alpha * (0.35 + 0.65 * k), color, seed: seed + i });
  }
  return s;
}
const wax = (id, freq = 1.1, k = 2.2, base = 1) => `<filter id="${id}" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="2" seed="7" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -${k} ${(base + k * 0.5).toFixed(2)}" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter>`;
module.exports = make({
  name: 'ZF stroke · coloured pencil',
  idea: 'The v10t bird in coloured pencil: a warm sepia outline instead of graphite, with sand on the back and peach on the cheek pencilled in short directional strokes over a waxy paper tooth, so the paper shows through.',
  graph: BROWN_EYE,
  dark: '#2E1A10',
  pencil(pts, o, H) {
    const g = H.ctx === 'glyph';
    let color = o.color;
    if (color === undefined || color === H.GRAPH) color = SEPIA;
    else if (color === H.DARK) color = SEPIA_D;
    return H.basePencil(pts, Object.assign({}, o, { color, w: (o.w ?? 2) * (g ? 1 : 1.05), passes: Math.max(1, (o.passes ?? 3) - (g ? 0 : 1)), alpha: Math.min(1, (o.alpha ?? 0.8) * (color === SEPIA ? 1.25 : 1.1)) }));
  },
  hatch(guide, o, H) {
    return H.baseHatch(guide, Object.assign({}, o, { alpha: (o.alpha ?? 0.5) * 0.65 }));
  },
  grain(id, H) { return H.ctx === 'glyph' ? wax(id, 0.9, 1, 1.05) : wax(id, 1.2, 2, 0.95); },
  wash(uid, H) {
    return `<defs>${wax('cw' + uid, 1.3, 2.4, 0.85)}</defs><g clip-path="url(#bc${uid})" filter="url(#cw${uid})">` +
      fill(H, 70, 84, 50, 360, -58, 11, 2.3, SAND, 0.55, 501, 1.15, 0.95) +
      fill(H, 92, 156, 36, 40, -58, 9, 2, SAND, 0.25, 551, 1.4, 0.4) + `</g>`;
  },
  cheek(H) {
    return `<g>${fill(H, 132, 111, 7, 18, -58, 7, 2, PEACH, 0.9, 601, 1.2, 0.8)}</g>`;
  },
  gwash(bc, bx, by, rx, ry, H) {
    return `<defs>${wax('gw' + bc, 1.2, 1.4, 1)}</defs><g clip-path="url(#${bc})" filter="url(#gw${bc})">` + fill(H, bx - 18, by - 18, 36, 46, -58, 14, 4.4, SAND, 0.85, 701, 1.1, 0.9) + `</g>`;
  },
  glyphCheek(H) {
    return fill(H, 64, 66, 6, 5, -58, 9, 3.8, PEACH, 1, 801, 1.2, 0.8);
  },
});
