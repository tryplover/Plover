// Comma on stilts, marker pass: line built from filled tapered shapes, crayon strokes on the sand back.
const INK = '#3F2A1C';
const SAND = '#D9B37A';
const SAND_D = '#BE915A';
const CREAM = '#FBF3E2';
const BEAK = '#E2763A';
const CORAL = '#E8603C';

const STONE = 'M44 -46 C48 -70 31 -85 4 -84 C-22 -83 -40 -70 -48 -52 C-54 -40 -62 -36 -76 -42 C-80 -43 -82 -40 -79 -36 C-70 -20 -58 -10 -44 -5 C-30 1 -8 4 14 2 C38 0 52 -14 50 -28 C49 -34 42 -38 44 -46Z';
const CAP = 'M-90 -100 H70 V-48 C62 -46 52 -49 44 -45 C36 -41 30 -36 22 -36 C14 -36 10 -40 2 -38 C-8 -36 -14 -30 -26 -29 C-38 -28 -46 -33 -58 -30 C-70 -27 -78 -24 -90 -20Z';
// raised wing: root at the shoulder, rounded leading edge, three scallops on the trailing edge
const WING = 'M2 -68 C0 -92 -22 -114 -50 -120 C-60 -122 -68 -116 -64 -108 C-62 -98 -52 -96 -50 -104 C-50 -92 -38 -86 -36 -94 C-34 -82 -22 -76 -20 -82 C-14 -72 -4 -70 2 -68Z';
const WING_FEATHERS = 'M-8 -86 C-16 -98 -28 -106 -42 -110 M-14 -80 C-22 -90 -30 -96 -40 -99';
const WING_FILL = '#E6C48E';
const WING_REST = 'M-46 -46 C-34 -54 -12 -56 4 -50 C-8 -42 -30 -38 -46 -46Z';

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
function stroke(d, a, b, { wmin, wmax, prof, off = 0, os0 = 0, os1 = 0, tip0 = 0.35, tip1 = 0.55, color = INK, seed = 1, jitter = 1 }) {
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

// pressure: heavy on the belly and under the head, hairline over the back
const BODY_PROF = [[0, 0.5], [0.05, 0.32], [0.12, 0.12], [0.2, 0.02], [0.3, 0], [0.38, 0.18], [0.45, 0.45], [0.5, 0.55], [0.56, 0.85], [0.64, 1], [0.72, 0.9], [0.8, 1], [0.87, 0.95], [0.92, 1], [0.97, 0.7], [1, 0.5]];
function bodyLine(s, small) {
  const o = { prof: BODY_PROF, wmin: (small ? 4.2 : 1.1) * s, wmax: (small ? 7 : 7.2) * s };
  if (small) return stroke(STONE, 0, 1.0, { ...o, tip0: 1, tip1: 1, jitter: 0 });
  return (
    stroke(STONE, 0.035, 0.168, { ...o, seed: 1, tip0: 0.7, os0: 2.5 }) +
    stroke(STONE, 0.186, 0.287, { ...o, seed: 2 }) +
    stroke(STONE, 0.318, 0.853, { ...o, seed: 3, os0: 3 }) +
    stroke(STONE, 0.6, 0.79, { ...o, wmin: 0.6 * s, wmax: 2.6 * s, off: 2.2, seed: 5, tip0: 0.1, tip1: 0.1 }) +
    stroke(STONE, 0.866, 1.045, { ...o, seed: 4, os1: 3 })
  );
}
const WING_PROF = [[0, 0.25], [0.25, 0.3], [0.4, 0.5], [0.5, 0.8], [0.65, 1], [0.8, 0.9], [0.9, 0.4], [1, 0.1]];
const wingLine = (s) =>
  stroke(WING, 0.04, 0.4, { prof: WING_PROF, wmin: 1 * s, wmax: 5.4 * s, seed: 6, tip0: 0.3 }) +
  stroke(WING, 0.42, 0.86, { prof: WING_PROF, wmin: 1 * s, wmax: 5.4 * s, seed: 7, os0: 2.5, tip1: 0.3 }) +
  `<path d="${WING_FEATHERS}" fill="none" stroke="${SAND_D}" stroke-width="${2.2 * s}" stroke-linecap="round"/>`;

// a few hand-placed crayon strokes on the sand back (local coords)
const CRAYON = [
  [-30, -74, 22, -14], [-14, -78, 18, -8], [6, -78, 16, 4], [-40, -60, 16, -26], [-22, -64, 20, -12], [20, -70, 12, 12],
  [-58, -44, 12, -20], [-4, -66, 14, -4],
];
const crayon = (s) =>
  `<g fill="${SAND_D}" opacity="0.75">${CRAYON.map(([x, y, l, a]) => `<path transform="translate(${x} ${y}) rotate(${a})" d="M0 0 C${l * 0.3} ${-1.6 * s} ${l * 0.7} ${-1.4 * s} ${l} 0.2 C${l * 0.7} ${1 * s} ${l * 0.3} ${1.3 * s} 0 0Z"/>`).join('')}</g>`;

const line = (d, w, extra = '') =>
  `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;

const POSE = {
  idle: { body: '', L: 42 },
  working: { body: 'rotate(24)', L: 36 },
  focus: { body: 'translate(0 -4) scale(1.12 0.84)', L: 0 },
  break: { body: 'rotate(-14)', L: 42 },
  nudging: { body: 'rotate(-10) scale(0.92 1.1)', L: 60 },
  celebrating: { body: 'rotate(-14)', L: 0 },
};

function legs(mood, s, lw) {
  const w = lw || 3.2 * s;
  const L = POSE[mood].L;
  if (mood === 'focus') return '';
  if (mood === 'celebrating') return line('M-8 -2 l-6 22 l-9 3 M12 -2 l8 22 l9 1', w);
  if (mood === 'working') return line(`M-2 -2 L-30 ${L} l-9 1 M14 -2 L30 ${L} l10 0`, w);
  if (mood === 'break') return line(`M4 -2 L6 ${L} l10 0 M-10 -2 l-4 14 l12 6`, w);
  return line(`M-8 -2 L-9 ${L} l-8 0 M10 -2 L11 ${L} l9 0`, w);
}

function eye(mood, s, small) {
  const x = 30, y = -61;
  const lw = (small ? 5 : 3.8) * s;
  if (mood === 'break') return line(`M${x - 7} ${y} q7 6 14 0`, lw);
  if (mood === 'celebrating') return line(`M${x - 7} ${y + 3} q7 -9 14 0`, lw);
  if (mood === 'focus') return line(`M${x - 8} ${y} h15`, lw * 1.2);
  const r = (mood === 'nudging' ? 9 : 7.6) * (small ? 1.25 : 1);
  return `<ellipse cx="${x}" cy="${y}" rx="${r * 0.88}" ry="${r}" fill="${INK}"/><circle cx="${x + r * 0.32}" cy="${y - r * 0.38}" r="${r * 0.34}" fill="#fff"/>${small ? '' : `<circle cx="${x - r * 0.35}" cy="${y + r * 0.42}" r="${r * 0.13}" fill="#fff" opacity="0.8"/>`}`;
}

function bird(mood, uid, s, { wing = true, lw, small = false } = {}) {
  const cl = 'c' + uid;
  const fly = mood === 'celebrating';
  const wingSvg = fly
    ? `<g transform="translate(${small ? 2 : 4} 2) rotate(${small ? 8 : 12} 0 -68) translate(0 -68) scale(0.95 0.95) translate(0 68)"><path d="${WING}" fill="${WING_FILL}" transform="translate(-2 1.5)"/>${small ? stroke(WING, 0.03, 0.88, { prof: WING_PROF, wmin: 3.6 * s, wmax: 5.4 * s, tip0: 0.6, tip1: 0.6, jitter: 0 }) : wingLine(s)}</g>`
    : wing ? `<path d="${WING_REST}" fill="${SAND_D}" opacity="0.8" transform="translate(-1 1)"/>` : '';
  return `<defs><clipPath id="${cl}"><path d="${STONE}"/></clipPath></defs>
${legs(mood, s, lw)}
<g transform="${POSE[mood].body}">
<path d="${STONE}" fill="${CREAM}" transform="translate(-2 1.5)"/>
<g clip-path="url(#${cl})"><path d="${CAP}" fill="${SAND}" transform="translate(-3 2)"/>${small ? '' : crayon(s)}</g>
${fly ? '' : wingSvg}
${bodyLine(s, small)}
<path d="M43 -58 L${small ? 64 : 61} -52 L44 -45Z" fill="${BEAK}"/>
${small || mood === 'focus' || mood === 'break' ? '' : `<ellipse cx="24" cy="-44" rx="6" ry="3" fill="#EE9C86" opacity="0.35"/>`}
${eye(mood, s, small)}
${fly ? wingSvg : ''}
</g>`;
}

const ticks = (d, w) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round"/>`;
const extras = (mood) => {
  if (mood === 'break') return ticks('M150 44h12l-12 14h12 M170 28h8l-8 9h8', 3.5);
  if (mood === 'nudging') return ticks('M164 54 l12 -8 M168 70 l14 -1 M158 40 l5 -12', 4);
  if (mood === 'celebrating') return ticks('M150 46 l8 -12 M162 62 l14 -4 M140 34 l2 -12', 3.5);
  if (mood === 'working') return ticks('M18 98 h16 M10 114 h22 M20 130 h12', 3.5);
  return '';
};

const GROUND = { idle: 42, working: 36, focus: 0, break: 42, nudging: 60, celebrating: 0 };
const LIFT = { celebrating: -30 };
const FLIP = (m) => (m === 'break' ? ' scale(-1 1)' : '');
const DISC = { idle: '#D6E3E0', working: '#D3E8C2', focus: '#CBD5EC', break: '#E5DAF0', nudging: '#FFDCCB', celebrating: '#FBE3A0' };

module.exports = {
  name: 'YB minimal v7 — comma on stilts, marker line',
  idea: 'The outline is built from filled tapered marker strokes: heavy under the belly and throat, hairline and lifting over the back, with small overshoots. Crayon strokes on the sand back only. Celebrating raises a scalloped wing from the shoulder. Pill disc tinted per mood; working leans hard with speed ticks; nudging gets a coral ring and badge.',
  faceBg: DISC.idle,
  draw(mood, uid) {
    const gy = 180 - GROUND[mood] + (LIFT[mood] || 0);
    return `<ellipse cx="100" cy="182" rx="${mood === 'celebrating' ? 28 : 40}" ry="4" fill="#E6D9BE"/>
<g transform="translate(100 ${gy}) scale(1.15)${FLIP(mood)}">${bird(mood, uid, 0.85)}</g>${extras(mood)}`;
  },
  glyph(mood, uid) {
    const k = mood === 'nudging' ? 0.46 : 0.54;
    const y = mood === 'celebrating' ? 76 : mood === 'focus' ? 70 : mood === 'nudging' ? 80 - GROUND[mood] * k : 84 - GROUND[mood] * k;
    const x = mood === 'break' ? 50 : mood === 'nudging' ? 46 : mood === 'celebrating' ? 54 : mood === 'working' ? 54 : 51;
    let over = '';
    if (mood === 'working') over = ticks('M8 46 h10 M5 58 h12', 5);
    if (mood === 'nudging') over = `<circle cx="50" cy="50" r="46" fill="none" stroke="${CORAL}" stroke-width="8"/><circle cx="81" cy="19" r="17" fill="${CORAL}" stroke="#fff" stroke-width="4"/><path d="M81 10v11" stroke="#fff" stroke-width="6" stroke-linecap="round"/><circle cx="81" cy="28.5" r="3.4" fill="#fff"/>`;
    return `<circle cx="50" cy="50" r="50" fill="${DISC[mood]}"/><g transform="translate(${x} ${y}) scale(${k})${FLIP(mood)}">${bird(mood, uid, 2, { wing: false, lw: 11, small: true })}</g>${over}`;
  },
  icon() {
    return `<circle cx="50" cy="50" r="50" fill="${DISC.idle}"/><g transform="translate(55 70) scale(0.56)">${bird('idle', 'ic', 2.4, { wing: false, lw: 14, small: true })}</g>`;
  },
};
