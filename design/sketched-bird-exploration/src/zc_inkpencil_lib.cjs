// Shared helpers for zc_inkpencil: graphite pencil passes (from xa_pencil_v5) + ink wash filters.
const GRAPH = '#2E2C29';
function rng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return (s % 100000) / 100000; };
}
function sample(pts, n) {
  const out = [];
  const P = (i) => pts[Math.max(0, Math.min(pts.length - 1, i))];
  const segs = pts.length - 1;
  for (let k = 0; k <= n; k++) {
    const t = (k / n) * segs;
    const i = Math.min(segs - 1, Math.floor(t));
    const u = t - i;
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u * u * u);
    out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
  }
  return out;
}
const f1 = (v) => v.toFixed(1);
function ribbon(pts, w, tin, tout) {
  const n = pts.length, L = [], R = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len;
    const t = i / (n - 1);
    let prof = 1;
    if (t < tin) prof = Math.pow(t / tin, 0.7);
    if (t > 1 - tout) prof = Math.min(prof, Math.pow((1 - t) / tout, 0.8));
    const h = (w / 2) * Math.max(0.06, prof);
    L.push([pts[i][0] - dy * h, pts[i][1] + dx * h]);
    R.push([pts[i][0] + dy * h, pts[i][1] - dx * h]);
  }
  return 'M' + L.concat(R.reverse()).map((p) => f1(p[0]) + ' ' + f1(p[1])).join('L') + 'Z';
}
function pencil(pts, o = {}) {
  const { w = 2, passes = 3, jit = 1.1, alpha = 0.8, seed = 1, color = GRAPH, n = 40, tin = 0.18, tout = 0.3, wob = 0.9 } = o;
  const r = rng(seed);
  let s = '';
  for (let p = 0; p < passes; p++) {
    const dx = (r() - 0.5) * 2 * jit, dy = (r() - 0.5) * 2 * jit;
    const ph = r() * 6.28, fr = 1.5 + r() * 2;
    const t0 = r() * 0.08, t1 = 1 - r() * 0.1;
    const smp = sample(pts, n).filter((_, i, arr) => { const t = i / (arr.length - 1); return t >= t0 && t <= t1; });
    const moved = smp.map(([x, y], i) => { const t = i / smp.length; const wv = Math.sin(t * fr * 3.14 + ph) * wob; return [x + dx + wv, y + dy + wv * 0.6]; });
    const ww = w * (0.55 + r() * 0.6) * (p === 0 ? 1.1 : 1);
    const op = alpha * (p === 0 ? 1 : 0.35 + r() * 0.45);
    s += `<path d="${ribbon(moved, ww, tin * (0.6 + r()), tout * (0.6 + r()))}" fill="${color}" opacity="${op.toFixed(2)}"/>`;
  }
  return s;
}
function hatch(guide, o = {}) {
  const { count = 12, len = 10, ang = -50, seed = 7, alpha = 0.5, w = 1.1, color = GRAPH, fade = 0 } = o;
  const r = rng(seed + 300);
  const pts = sample(guide, count * 3).filter((_, i) => i % 3 === 0);
  const a = (ang * Math.PI) / 180;
  let s = '';
  pts.forEach(([x, y], i) => {
    const t = i / Math.max(1, pts.length - 1);
    const l = len * (0.6 + r() * 0.6) * (1 - fade * t);
    const x0 = x + (r() - 0.5) * 2, y0 = y + (r() - 0.5) * 2;
    const bend = (r() - 0.5) * 2;
    const x1 = x0 + Math.cos(a) * l, y1 = y0 + Math.sin(a) * l;
    s += pencil([[x0, y0], [(x0 + x1) / 2 + bend, (y0 + y1) / 2 - bend], [x1, y1]], { w, seed: seed + i * 13, passes: 1, n: 6, jit: 0.2, wob: 0.2, tin: 0.15, tout: 0.5, alpha: alpha * (0.6 + r() * 0.5), color });
  });
  return s;
}
const arc = (cx, cy, rx, ry, a0, a1, n = 8) => {
  const pts = [];
  for (let i = 0; i <= n; i++) { const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180; pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]); }
  return pts;
};
const grain = (id) =>
  `<filter id="${id}" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="5" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -1.7 0 0 0 1.75" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter>`;

// Ink wash on paper: wobbly bled edge, mottled interior, a pooled dark rim where the water dried, and a
// faint bloom halo. `k` scales everything (1 for the 200px art, ~0.45 for the 100px glyph).
const washFilter = (id, { k = 1, seed = 3, mottle = 0.55, rim = 1.6, halo = 0.22, bodyLo = null } = {}) => `
<filter id="${id}" x="-35%" y="-35%" width="170%" height="170%" color-interpolation-filters="sRGB">
 <feTurbulence type="fractalNoise" baseFrequency="${(0.035 / k).toFixed(3)}" numOctaves="3" seed="${seed}" result="t"/>
 <feDisplacementMap in="SourceGraphic" in2="t" scale="${14 * k}" xChannelSelector="R" yChannelSelector="G" result="d"/>
 <feGaussianBlur in="d" stdDeviation="${0.6 * k}" result="d1"/>
 <feGaussianBlur in="d1" stdDeviation="${3.2 * k}" result="b"/>
 <feComposite in="d1" in2="b" operator="arithmetic" k2="${rim}" k3="${-rim}" result="rim"/>
 <feTurbulence type="fractalNoise" baseFrequency="${(0.06 / k).toFixed(3)}" numOctaves="3" seed="${seed + 7}" result="g"/>
 <feColorMatrix in="g" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ${bodyLo === null ? mottle * 2.2 : 1.4} 0 0 0 ${bodyLo === null ? 1 - mottle * 1.25 : bodyLo - 0.7}" result="gm"/>
 <feComposite in="d1" in2="gm" operator="in" result="body"/>
 <feGaussianBlur in="d" stdDeviation="${6 * k}" result="h"/>
 <feColorMatrix in="h" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 ${halo} 0" result="halo"/>
 <feMerge><feMergeNode in="halo"/><feMergeNode in="body"/><feMergeNode in="rim"/></feMerge>
</filter>`;
const edgeFilter = (id, s = 1.6) => `<filter id="${id}" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="0.12" numOctaves="2" seed="9"/><feDisplacementMap in="SourceGraphic" scale="${s}"/></filter>`;
const wash = (d, color, op, fid, extra = '') => `<path d="${d}" fill="${color}" opacity="${op}" filter="url(#${fid})" style="mix-blend-mode:multiply" ${extra}/>`;

module.exports = { GRAPH, rng, sample, pencil, hatch, arc, grain, washFilter, edgeFilter, wash };
