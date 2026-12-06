// Loose continuous scribble: the ball is one restless line looping round the form several times; every other mark is a quick out-and-back hairpin. Almost no hatching.
const make = require('./zf_stroke_base.cjs');
// Variable-width ribbon along a long path, drawn in overlapping chunks so self-crossings stay filled.
function vline(H, pts, wfn, color, alpha, chunk = 30) {
  let s = '';
  for (let i0 = 0; i0 < pts.length - 1; i0 += chunk) {
    const seg = pts.slice(i0, Math.min(pts.length, i0 + chunk + 2));
    const L = [], R = [];
    seg.forEach((p, j) => {
      const a = seg[Math.max(0, j - 1)], b = seg[Math.min(seg.length - 1, j + 1)];
      let dx = b[0] - a[0], dy = b[1] - a[1];
      const len = Math.hypot(dx, dy) || 1;
      dx /= len; dy /= len;
      const h = wfn((i0 + j) / (pts.length - 1)) / 2;
      L.push([p[0] - dy * h, p[1] + dx * h]);
      R.push([p[0] + dy * h, p[1] - dx * h]);
    });
    s += `<path d="M${L.concat(R.reverse()).map((p) => H.f1(p[0]) + ' ' + H.f1(p[1])).join('L')}Z" fill="${color}" opacity="${alpha}"/>`;
  }
  return s;
}
function loops(H, cx, cy, rx, ry, turns, a0, amp, seed) {
  const r = H.rng(seed);
  const ph = [r() * 6.28, r() * 6.28, r() * 6.28];
  const pts = [];
  const N = Math.round(turns * 90);
  for (let i = 0; i <= N; i++) {
    const t = i / N, a = ((a0 + t * turns * 360) * Math.PI) / 180;
    const d = amp * (Math.sin(a * 2 + ph[0] + t * 4) * 0.6 + Math.sin(a * 5 + ph[1]) * 0.3 + Math.sin(t * 9 + ph[2]) * 0.5);
    pts.push([cx + Math.cos(a) * (rx + d), cy + Math.sin(a) * (ry + d * 0.9)]);
  }
  return pts;
}
const plen = (pts) => pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
module.exports = make({
  name: 'ZF stroke · loose scribble v2 (draft)',
  idea: 'The v10t bird as a quick gesture drawing: the ball is one restless pencil line that loops round the form three times, wing, tail and tuft are fast out-and-back hairpin strokes, and there is almost no hatching.',
  hairline: false,
  pencil(pts, o, H) {
    const g = H.ctx === 'glyph';
    const w = (o.w ?? 2) * (g ? 0.95 : 0.85), color = o.color ?? H.GRAPH, alpha = Math.min(1, (o.alpha ?? 0.8) * 1.05);
    const len = plen(pts);
    if (g || len < 16 || (o.passes ?? 3) < 2) return H.basePencil(pts, Object.assign({}, o, { w: w * 1.1, passes: 1, jit: 0.2 }));
    const r = H.rng((o.seed ?? 1) + 900);
    const s = H.sample(pts, 40);
    const back = [];
    const off = 2.4 + r() * 1.8, ph = r() * 6.28, side = r() < 0.5 ? 1 : -1;
    for (let i = s.length - 1; i >= Math.round(s.length * (0.15 + r() * 0.3)); i--) {
      const a = s[Math.max(0, i - 1)], b = s[Math.min(s.length - 1, i + 1)];
      const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
      const wv = Math.sin((i / s.length) * 7 + ph) * 1.1;
      const o2 = side * (off + wv);
      back.push([s[i][0] - (dy / l) * o2, s[i][1] + (dx / l) * o2]);
    }
    const e = s[s.length - 1], p = s[s.length - 2];
    const ex = e[0] - p[0], ey = e[1] - p[1], el = Math.hypot(ex, ey) || 1;
    const curl = [[e[0] + (ex / el) * 3 - (ey / el) * side * off * 0.5, e[1] + (ey / el) * 3 + (ex / el) * side * off * 0.5]];
    const path = s.concat(curl, back);
    return vline(H, path, (t) => w * (0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.05))), color, alpha, 200);
  },
  hatch(guide, o, H) {
    return H.baseHatch(guide, Object.assign({}, o, { count: Math.max(1, Math.round((o.count ?? 12) * 0.25)), alpha: (o.alpha ?? 0.5) * 0.7 }));
  },
  ballLines(CX, CY, RX, RY, H) {
    const pts = loops(H, CX, CY, RX - 0.5, RY - 0.5, 3.3, 200, 5.2, 17);
    return vline(H, pts, (t) => 0.9 + 1.7 * Math.abs(Math.sin(t * 11 + 1)) * Math.min(1, t * 8, (1 - t) * 6), H.GRAPH, 0.85);
  },
  glyphBall(bx, by, rx, ry, D, H) {
    const pts = loops(H, bx, by, rx - 0.5, ry - 0.5, 2.15, 140, 3.2, 23);
    return vline(H, pts, (t) => 3 + 3.6 * Math.abs(Math.sin(t * 7 + 0.6)) * Math.min(1, t * 10, (1 - t) * 8), H.DARK, 0.95);
  },
});
