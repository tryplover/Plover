// Sumi-e ink brush bird v2. Strokes are filled calligraphic polygons: a solid loaded section that
// splits into dry-brush bristle strands toward the lift-off end.







function cr(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
  return [f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])];
}
function spine(pts, n = 16) {
  const P = [pts[0], ...pts, pts[pts.length - 1]];
  const s = [];
  for (let i = 1; i < P.length - 2; i++)
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const [x, y] = cr(P[i - 1], P[i], P[i + 1], P[i + 2], t);
      s.push([x, y, P[i][2] + (P[i + 1][2] - P[i][2]) * (t * t * (3 - 2 * t))]);
    }
  const l = pts[pts.length - 1];
  s.push([l[0], l[1], l[2]]);
  return s.map((q, i) => {
    const a = s[Math.max(0, i - 1)], b = s[Math.min(s.length - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const m = Math.hypot(dx, dy) || 1;
    return { x: q[0], y: q[1], w: q[2], nx: -dy / m, ny: dx / m };
  });
}
const poly = (L, R) => 'M' + [...L, ...R.reverse()].map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L') + 'Z';
function outline(s, off = 0, scale = 1) {
  const L = [], R = [];
  for (const q of s) {
    const cx = q.x + q.nx * off * q.w, cy = q.y + q.ny * off * q.w, w = q.w * scale;
    L.push([cx + q.nx * w, cy + q.ny * w]);
    R.push([cx - q.nx * w, cy - q.ny * w]);
  }
  return poly(L, R);
}
// solid brush
const brush = (pts, n) => outline(spine(pts, n));
// loaded brush that dries out: solid until `dry` fraction, then bristle strands
function dryBrush(pts, { dry = 0.6, strands = 5, seed = 1 } = {}) {
  const s = spine(pts);
  const cut = Math.floor(s.length * dry);
  let out = outline(s.slice(0, cut + 2));
  let r = seed * 9301;
  const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
  for (let k = 0; k < strands; k++) {
    const off = -0.85 + (1.7 * k) / (strands - 1);
    const end = cut + Math.floor((s.length - cut) * (0.55 + 0.45 * rnd()));
    const seg = s.slice(Math.max(0, cut - 4), end).map((q, i, a) => ({ ...q, w: q.w * (0.2 + 0.12 * rnd()) * (1 - (i / a.length) * 0.6) }));
    const sc = 1;
    if (seg.length > 2) out += ' ' + outline(seg.map((q) => ({ ...q, x: q.x + q.nx * off * (q.w / 0.25), y: q.y + q.ny * off * (q.w / 0.25) })), 0, sc);
  }
  return out;
}

module.exports = { brush, dryBrush, spine, outline };
