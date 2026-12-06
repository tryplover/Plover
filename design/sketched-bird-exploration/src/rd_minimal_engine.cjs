// ---- path sampling (M/C/Z only) ----
function parse(d) {
  const t = d.match(/[MCZ]|-?\d*\.?\d+/g);
  let i = 0, cur, start, cmd;
  const segs = [];
  while (i < t.length) {
    if (/[MCZ]/.test(t[i])) cmd = t[i++];
    if (cmd === 'M') { cur = [+t[i], +t[i + 1]]; start = cur; i += 2; cmd = 'C'; }
    else if (cmd === 'C') { const p = [cur, [+t[i], +t[i + 1]], [+t[i + 2], +t[i + 3]], [+t[i + 4], +t[i + 5]]]; segs.push(p); cur = p[3]; i += 6; }
    else if (cmd === 'Z') { if (Math.hypot(cur[0] - start[0], cur[1] - start[1]) > 0.01) segs.push([cur, cur, start, start]); cur = start; }
  }
  const pts = [];
  for (const s of segs) for (let k = 0; k < 40; k++) {
    const u = k / 40, v = 1 - u;
    pts.push([0, 1].map((j) => v * v * v * s[0][j] + 3 * v * v * u * s[1][j] + 3 * v * u * u * s[2][j] + u * u * u * s[3][j]));
  }
  pts.push(segs[segs.length - 1][3]);
  const L = [0];
  for (let k = 1; k < pts.length; k++) L.push(L[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
  let area = 0;
  for (let k = 1; k < pts.length; k++) area += pts[k - 1][0] * pts[k][1] - pts[k][0] * pts[k - 1][1];
  return { pts, L, T: L[L.length - 1], sign: area > 0 ? -1 : 1 };
}
const cache = {};
const P = (d) => (cache[d] = cache[d] || parse(d));
function at(g, f) {
  f = ((f % 1) + 1) % 1;
  const l = f * g.T;
  let k = 1;
  while (k < g.L.length - 1 && g.L[k] < l) k++;
  const a = g.pts[k - 1], b = g.pts[k], u = (l - g.L[k - 1]) / (g.L[k] - g.L[k - 1] || 1);
  const tx = b[0] - a[0], ty = b[1] - a[1], m = Math.hypot(tx, ty) || 1;
  return { x: a[0] + tx * u, y: a[1] + ty * u, tx: tx / m, ty: ty / m, nx: (g.sign * ty) / m, ny: (-g.sign * tx) / m };
}
const lerpKeys = (keys, f) => {
  f = ((f % 1) + 1) % 1;
  for (let i = 1; i < keys.length; i++) if (f <= keys[i][0]) {
    const [f0, v0] = keys[i - 1], [f1, v1] = keys[i];
    return v0 + ((v1 - v0) * (f - f0)) / (f1 - f0);
  }
  return keys[keys.length - 1][1];
};
// one marker stroke along a closed path from fraction a to b, width from a pressure profile, tapered ends, optional overshoot
function stroke(d, a, b, { wmin, wmax, prof, off = 0, os0 = 0, os1 = 0, tip0 = 0.35, tip1 = 0.55, color = "#3F2A1C", seed = 1, jitter = 1 }) {
  const g = P(d);
  const n = Math.max(12, Math.round((b - a) * 140));
  const len = (b - a) * g.T;
  const L = [], R = [];
  const push = (x, y, nx, ny, w) => { L.push([x + nx * w / 2, y + ny * w / 2]); R.push([x - nx * w / 2, y - ny * w / 2]); };
  const W = (f, i) => {
    const s = i / n, dist0 = s * len, dist1 = (1 - s) * len;
    const t0 = Math.min(1, tip0 + (1 - tip0) * dist0 / 7), t1 = Math.min(1, tip1 + (1 - tip1) * dist1 / 9);
    const jit = 1 + jitter * (0.08 * Math.sin(i * 1.7 + seed) + 0.05 * Math.sin(i * 0.6 + seed * 3));
    return (wmin + (wmax - wmin) * lerpKeys(prof, f)) * t0 * t1 * jit;
  };
  const p0 = at(g, a);
  if (os0) push(p0.x - p0.tx * os0 + p0.nx * (off + 0.8), p0.y - p0.ty * os0 + p0.ny * (off + 0.8), p0.nx, p0.ny, wmin * 0.8);
  for (let i = 0; i <= n; i++) {
    const f = a + ((b - a) * i) / n, p = at(g, f);
    push(p.x + p.nx * off, p.y + p.ny * off, p.nx, p.ny, W(f, i));
  }
  const p1 = at(g, b);
  if (os1) push(p1.x + p1.tx * os1 + p1.nx * (off + 0.8), p1.y + p1.ty * os1 + p1.ny * (off + 0.8), p1.nx, p1.ny, wmin * 0.8);
  const pts = L.concat(R.reverse()).map((q) => q[0].toFixed(1) + ' ' + q[1].toFixed(1));
  return `<path d="M${pts.join('L')}Z" fill="${color}" stroke="${color}" stroke-width="0.4" stroke-linejoin="round"/>`;
}
module.exports = { parse, P, at, lerpKeys, stroke };
