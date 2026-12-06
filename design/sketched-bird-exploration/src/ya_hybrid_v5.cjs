// Hybrid: xd's comma-on-stilts form with xa's graphite surface. Texture steps down with size.
const GRAPH = '#3A2E26';
const SAND = '#DDB97F';
const SAND_D = '#B98E57';
const CREAM = '#FCF5E6';
const CORAL = '#E8795A';
const WHITE = '#FFFDF8';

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
  const { w = 2, passes = 3, jit = 1.1, alpha = 0.85, seed = 1, color = GRAPH, n = 40, tin = 0.18, tout = 0.3, wob = 0.8 } = o;
  const r = rng(seed);
  let s = '';
  for (let p = 0; p < passes; p++) {
    const dx = (r() - 0.5) * 2 * jit, dy = (r() - 0.5) * 2 * jit;
    const ph = r() * 6.28, fr = 1.5 + r() * 2;
    const t0 = r() * 0.07, t1 = 1 - r() * 0.09;
    const smp = sample(pts, n).filter((_, i, arr) => { const t = i / (arr.length - 1); return t >= t0 && t <= t1; });
    const moved = smp.map(([x, y], i) => { const wv = Math.sin((i / smp.length) * fr * 3.14 + ph) * wob; return [x + dx + wv, y + dy + wv * 0.6]; });
    const ww = w * (0.55 + r() * 0.6) * (p === 0 ? 1.15 : 1);
    const op = alpha * (p === 0 ? 1 : 0.3 + r() * 0.45);
    s += `<path d="${ribbon(moved, ww, tin * (0.6 + r()), tout * (0.6 + r()))}" fill="${color}" opacity="${op.toFixed(2)}"/>`;
  }
  return s;
}
// form-following hatch: each stroke is set at a fixed angle to the guide's local tangent
function hatchF(guide, o = {}) {
  const { count = 10, len = 8, off = 60, seed = 7, alpha = 0.45, w = 1.1, color = GRAPH, curve = 1.5, spread = 0 } = o;
  const r = rng(seed + 300);
  const pts = sample(guide, count * 4);
  let s = '';
  for (let i = 0; i < count; i++) {
    const k = Math.max(0, Math.min(pts.length - 1, Math.round(((i + 0.5 + (r() - 0.5) * spread) / count) * (pts.length - 1))));
    const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)], p = pts[k];
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]) + ((off + (r() - 0.5) * 12) * Math.PI) / 180;
    const l = len * (0.65 + r() * 0.55);
    const x0 = p[0] + (r() - 0.5) * 2, y0 = p[1] + (r() - 0.5) * 2;
    const x1 = x0 + Math.cos(ang) * l, y1 = y0 + Math.sin(ang) * l;
    const nx = -Math.sin(ang) * curve, ny = Math.cos(ang) * curve;
    s += pencil([[x0, y0], [(x0 + x1) / 2 + nx, (y0 + y1) / 2 + ny], [x1, y1]], { w, seed: seed + i * 13, passes: 1, n: 6, jit: 0.2, wob: 0.15, tin: 0.12, tout: 0.55, alpha: alpha * (0.6 + r() * 0.5), color });
  }
  return s;
}
// sample an absolute M/C/Z path into points
function bez(d, per = 14) {
  const nums = d.match(/[MCZ]|-?\d*\.?\d+/g);
  const pts = [];
  let i = 0, cur = null, start = null;
  while (i < nums.length) {
    const c = nums[i++];
    if (c === 'M') { cur = [+nums[i++], +nums[i++]]; start = cur; pts.push(cur); }
    else if (c === 'C') {
      while (i < nums.length && !/[MCZ]/.test(nums[i])) {
        const p1 = [+nums[i++], +nums[i++]], p2 = [+nums[i++], +nums[i++]], p3 = [+nums[i++], +nums[i++]];
        for (let k = 1; k <= per; k++) {
          const t = k / per, u = 1 - t;
          pts.push([u * u * u * cur[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * cur[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]]);
        }
        cur = p3;
      }
    } else if (c === 'Z') { cur = start; }
  }
  return pts;
}
// take a run of a closed outline between segment positions a..b (in bezier-segment units), with overshoot
function run(pts, per, a, b, over = 0) {
  const N = pts.length - 1;
  const out = [];
  const i0 = Math.round(a * per), i1 = Math.round(b * per);
  for (let i = i0; i <= i1; i++) out.push(pts[((i % N) + N) % N]);
  if (over) {
    const ext = (p, q) => { const dx = p[0] - q[0], dy = p[1] - q[1], l = Math.hypot(dx, dy) || 1; return [p[0] + (dx / l) * over, p[1] + (dy / l) * over]; };
    out.unshift(ext(out[0], out[2]));
    out.push(ext(out[out.length - 1], out[out.length - 3]));
  }
  return out.filter((_, k) => k % 3 === 0 || k === out.length - 1);
}
const inset = (pts, cx, cy, k) => pts.map(([x, y]) => [x + (cx - x) * k, y + (cy - y) * k]);
const grain = (id) => `<filter id="${id}" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="5" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -1.7 0 0 0 1.75" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter>`;

// ---- shapes (local coords: origin where legs meet body, beak faces right)
const STONE = 'M44 -46 C48 -70 31 -85 4 -84 C-22 -83 -40 -70 -48 -52 C-54 -40 -62 -36 -76 -42 C-80 -43 -82 -40 -79 -36 C-70 -20 -58 -10 -44 -5 C-30 1 -8 4 14 2 C38 0 52 -14 50 -28 C49 -34 42 -38 44 -46Z';
const CAP = 'M-90 -100 H70 V-48 C62 -46 52 -49 44 -45 C36 -41 30 -36 22 -36 C14 -36 10 -40 2 -38 C-8 -36 -14 -30 -26 -29 C-38 -28 -46 -33 -58 -30 C-70 -27 -78 -24 -90 -20Z';
// rounded raised wing with scalloped trailing edge; shoulder at (-8,-58)
const WING_UP = 'M0 -60 C2 -86 -6 -108 -22 -118 C-32 -124 -44 -118 -40 -107 C-51 -105 -53 -93 -44 -89 C-54 -85 -53 -73 -42 -72 C-46 -62 -36 -56 -28 -60 C-20 -54 -8 -54 0 -60Z';
const WING_BAND = 'M0 -60 C2 -86 -6 -108 -22 -118 C-32 -124 -42 -120 -41 -112 C-26 -104 -14 -86 -10 -58Z';
const SPTS = bez(STONE, 14);
const WPTS = bez(WING_UP, 14);

const POSE = {
  idle: { body: '', L: 42 },
  working: { body: 'rotate(16)', L: 38 },
  focus: { body: 'translate(0 -4) scale(1.12 0.84)', L: 0 },
  break: { body: 'rotate(-14)', L: 42 },
  nudging: { body: 'rotate(-10) scale(0.92 1.1)', L: 60 },
  celebrating: { body: 'rotate(-14)', L: 0 },
};
const GROUND = { idle: 42, working: 39, focus: 0, break: 42, nudging: 60, celebrating: 0 };

// ---------- PANEL (graphite) ----------
function legsP(mood) {
  const L = POSE[mood].L;
  const leg = (pts, seed) => pencil(pts, { w: 3, seed, passes: 3, n: 14, jit: 0.6, tin: 0.05, tout: 0.15 });
  const foot = (x, y, dir, seed) => pencil([[x - 3 * dir, y], [x + 11 * dir, y + 1]], { w: 2.6, seed, passes: 2, n: 8, jit: 0.5 }) + pencil([[x, y], [x + 5 * dir, y + 4]], { w: 1.8, seed: seed + 1, passes: 1, n: 6 });
  if (mood === 'focus') return '';
  if (mood === 'celebrating') return leg([[-8, -2], [-14, 20], [-23, 23]], 61) + leg([[12, -2], [20, 20], [29, 21]], 63);
  if (mood === 'working') return leg([[-6, -2], [-24, L]], 61) + foot(-24, L, -1, 62) + leg([[12, -2], [22, L]], 64) + foot(22, L, 1, 65);
  if (mood === 'break') return leg([[4, -2], [6, L]], 61) + foot(6, L, 1, 62) + leg([[-10, -2], [-14, 12], [-2, 18]], 64);
  return leg([[-8, -2], [-9, L]], 61) + foot(-9, L, -1, 62) + leg([[10, -2], [11, L]], 64) + foot(11, L, 1, 65);
}
function eyeP(mood) {
  const x = 24, y = -58;
  const pl = (pts, s) => pencil(pts, { w: 4, seed: s, passes: 3, jit: 0.35, n: 12 });
  if (mood === 'break') return pl([[x - 8, y - 1], [x, y + 5], [x + 8, y - 1]], 41);
  if (mood === 'celebrating') return pl([[x - 8, y + 3], [x, y - 6], [x + 8, y + 3]], 42);
  if (mood === 'focus') return pl([[x - 8, y], [x + 8, y]], 43) + `<path d="M${x - 5} ${y + 1} q5 5 10 0z" fill="${GRAPH}"/>`;
  const r = mood === 'nudging' ? 8.6 : 7.4;
  return `<ellipse cx="${x}" cy="${y}" rx="${r * 0.86}" ry="${r}" fill="${GRAPH}"/><circle cx="${x + r * 0.3}" cy="${y - r * 0.38}" r="${r * 0.34}" fill="${WHITE}"/><circle cx="${x - r * 0.35}" cy="${y + r * 0.42}" r="${r * 0.13}" fill="${WHITE}" opacity="0.8"/>`;
}
function wingUpP(uid) {
  const c = 'wu' + uid;
  return `<path d="${WING_UP}" fill="${CREAM}"/><clipPath id="${c}"><path d="${WING_UP}"/></clipPath>` +
    `<g clip-path="url(#${c})"><path d="${WING_BAND}" fill="${SAND}"/></g>` +
    `<g filter="url(#G${uid})"><g clip-path="url(#${c})">${hatchF([[-4, -66], [-8, -92], [-22, -112]], { count: 7, len: 8, off: 100, seed: 51, w: 1.4, alpha: 0.55, color: '#7A5634' })}</g>` +
    pencil(run(WPTS, 14, -0.1, 1.4, 3), { w: 3.4, seed: 52, passes: 3 }) +
    pencil(run(WPTS, 14, 1.2, 5.05, 2), { w: 2.4, seed: 53, passes: 3, n: 70, wob: 0.3 }) +
    pencil([[-40, -107], [-24, -90], [-10, -68]], { w: 1.3, seed: 54, passes: 1, alpha: 0.55 }) +
    pencil([[-44, -89], [-28, -78], [-12, -64]], { w: 1.3, seed: 55, passes: 1, alpha: 0.55 }) +
    pencil([[-42, -72], [-26, -66], [-14, -61]], { w: 1.2, seed: 56, passes: 1, alpha: 0.5 }) + '</g>';
}
function birdP(mood, uid) {
  const cl = 'c' + uid;
  const fly = mood === 'celebrating';
  const back = run(SPTS, 14, 0.4, 3.2, 0);
  const belly = run(SPTS, 14, 4.2, 6.2, 0);
  const outline =
    pencil(run(SPTS, 14, -0.5, 1.45, 4), { w: 2.8, seed: 11, passes: 4, n: 40, alpha: 0.9, jit: 1.5 }) +
    pencil(run(SPTS, 14, 1.2, 3.15, 3), { w: 3, seed: 10, passes: 4, n: 40, alpha: 0.9, jit: 1.5 }) +
    pencil(run(SPTS, 14, 2.9, 6.4, 3), { w: 4.2, seed: 12, passes: 5, n: 60, jit: 1.3 }) +
    pencil(run(SPTS, 14, 6.2, 7.6, 3), { w: 3, seed: 13, passes: 3, n: 20 });
  const shade =
    hatchF(inset(back, -6, -40, 0.12), { count: 16, len: 12, off: 62, seed: 21, w: 1.6, alpha: 0.7, color: '#7A5634' }) +
    hatchF(inset(belly, -6, -40, 0.08), { count: 6, len: 10, off: -64, seed: 22, w: 1, alpha: 0.3, spread: 1.6, curve: 2.5 }) +
    hatchF([[-70, -30], [-50, -32], [-26, -32], [-4, -38], [20, -38], [40, -44]], { count: 22, len: 9, off: -118, seed: 24, w: 1.2, alpha: 0.32, color: '#6B4A2C' }) +
    pencil([[-72, -27], [-50, -31], [-26, -30], [-2, -38], [22, -37], [46, -46]], { w: 1.4, seed: 25, passes: 2, alpha: 0.35, color: '#6B4A2C', wob: 0.6 }) +
    hatchF([[-52, -30], [-30, -26], [-10, -28]], { count: 7, len: 7, off: 75, seed: 23, w: 1.2, alpha: 0.4, color: '#7A5634' });
  const restWing = fly ? '' :
    `<path d="M10 -50 C-8 -60 -34 -56 -60 -40 C-36 -48 -12 -46 10 -50Z" fill="${SAND_D}" opacity="0.5"/>` +
    pencil([[10, -50], [-6, -57], [-30, -55], [-60, -40]], { w: 2.4, seed: 31, passes: 3, alpha: 0.85, tout: 0.5 }) +
    pencil([[-50, -45], [-56, -38]], { w: 1.4, seed: 32, passes: 1, alpha: 0.6 }) + pencil([[-40, -48], [-46, -41]], { w: 1.3, seed: 35, passes: 1, alpha: 0.5 }) +
    hatchF([[-2, -48], [-20, -48], [-36, -44]], { count: 5, len: 6, off: -75, seed: 33, w: 1.1, alpha: 0.4 });
  const beak = `<path d="M44 -57 L61 -51 L45 -45Z" fill="${CORAL}"/>` + pencil([[43, -57], [62, -51], [44, -45]], { w: 1.6, seed: 3, passes: 2, n: 12, tin: 0.1, tout: 0.2, alpha: 0.7 });
  const blush = mood === 'break' || mood === 'focus' ? '' : hatchF([[12, -46], [24, -45]], { count: 4, len: 6, off: -110, seed: 34, w: 2, alpha: 0.75, color: CORAL });
  return `<defs><clipPath id="${cl}"><path d="${STONE}"/></clipPath></defs>
<g filter="url(#G${uid})">${legsP(mood)}</g>
<g transform="${POSE[mood].body}">
<path d="${STONE}" fill="${CREAM}"/>
<g clip-path="url(#${cl})"><path d="${CAP}" fill="${SAND}"/><g filter="url(#G${uid})">${shade}</g></g>
<g filter="url(#G${uid})">${restWing}${outline}${beak}${blush}</g>
${eyeP(mood)}
${fly ? wingUpP(uid) : ''}
</g>`;
}
function construct(mood) {
  if (mood === 'celebrating' || mood === 'focus') return '';
  return `<g opacity="0.18">${pencil([[-88, -44], [-40, -92], [32, -90], [62, -40], [30, 8], [-40, 6], [-90, -30]], { w: 1, seed: 91, passes: 1, wob: 1.2, n: 70 })}${pencil([[-6, -96], [-4, 52]], { w: 0.9, seed: 92, passes: 1, wob: 0.3 })}</g>`;
}
function extras(mood) {
  const p = (pts, s, w = 2.6) => pencil(pts, { w, seed: s, passes: 2, n: 10, jit: 0.5 });
  if (mood === 'break') return p([[148, 44], [160, 44], [148, 58], [160, 58]], 71) + p([[168, 28], [176, 28], [168, 37], [176, 37]], 72, 2);
  if (mood === 'nudging') return p([[164, 54], [176, 46]], 73, 3) + p([[168, 70], [182, 69]], 74, 3) + p([[158, 40], [163, 28]], 75, 3);
  if (mood === 'celebrating') return [[20, 64], [164, 40], [178, 76]].map(([x, y], i) => p([[x - 7, y], [x + 7, y]], 80 + i, 2.2) + p([[x, y - 7], [x, y + 7]], 84 + i, 2.2) + `<circle cx="${x}" cy="${y}" r="2.4" fill="${CORAL}"/>`).join('');
  if (mood === 'working') return p([[18, 112], [38, 114]], 93, 1.8) + p([[12, 128], [32, 129]], 94, 1.8);
  return '';
}

// ---------- GLYPH (bold, near-solid) ----------
const DISC = { idle: '#F1E6D3', working: '#E3F0E5', focus: '#B5D4BE', break: '#DCE3F4', nudging: '#FFE1D3', celebrating: '#FBE3A2' };
const star = (cx, cy, r, fill) => { let d = ''; for (let i = 0; i < 10; i++) { const a = (Math.PI / 5) * i - Math.PI / 2, rr = i % 2 ? r * 0.45 : r; d += (i ? 'L' : 'M') + f1(cx + Math.cos(a) * rr) + ' ' + f1(cy + Math.sin(a) * rr); } return `<path d="${d}Z" fill="${fill}"/>`; };
function cue(mood) {
  const badge = (fill, inner) => `<circle cx="81" cy="19" r="18" fill="${fill}" stroke="#FFFFFF" stroke-width="4"/>${inner}`;
  return {
    idle: '',
    working: '<circle cx="50" cy="50" r="45.5" fill="none" stroke="#5FB37C" stroke-opacity="0.25" stroke-width="7"/><circle cx="50" cy="50" r="45.5" fill="none" stroke="#4FA66E" stroke-width="7" stroke-linecap="round" pathLength="100" stroke-dasharray="62 100" transform="rotate(-90 50 50)"/>',
    focus: badge('#3F7A55', '<circle cx="81" cy="19" r="8.5" fill="none" stroke="#fff" stroke-width="4"/><circle cx="81" cy="19" r="3.2" fill="#fff"/>'),
    break: badge('#5468A6', '<path d="M74 12h14l-14 14h14" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'),
    nudging: `<circle cx="50" cy="50" r="45.5" fill="none" stroke="${CORAL}" stroke-width="7.5"/>` + badge(CORAL, '<path d="M81 9v12" stroke="#fff" stroke-width="6" stroke-linecap="round"/><circle cx="81" cy="29" r="3.4" fill="#fff"/>'),
    celebrating: badge('#E9A92A', star(81, 19, 11, '#fff')),
  }[mood];
}
function birdG(mood, uid, s) {
  const cl = 'gc' + uid;
  const ink = (d, w) => `<path d="${d}" fill="none" stroke="${GRAPH}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const L = POSE[mood].L;
  const lw = 12;
  let legs = '';
  if (mood === 'celebrating') legs = ink('M-8 -2 l-8 14 l-10 2 M12 -2 l6 14 l10 0', lw);
  else if (mood === 'working') legs = ink(`M-6 -2 L-30 ${L} l-11 0 M12 -2 L26 ${L} l11 0`, lw);
  else if (mood === 'break') legs = ink(`M4 -2 L6 ${L} l12 0 M-10 -2 l-4 14 l12 6`, lw);
  else if (mood !== 'focus') legs = ink(`M-10 -2 L-11 ${L} l-10 0 M10 -2 L11 ${L} l11 0`, lw);
  const x = 24, y = -58;
  let eye;
  if (mood === 'break') eye = ink(`M${x - 10} ${y - 2} q10 9 20 0`, 7);
  else if (mood === 'celebrating') eye = ink(`M${x - 10} ${y + 4} q10 -12 20 0`, 7);
  else if (mood === 'focus') eye = ink(`M${x - 10} ${y} h20`, 8);
  else { const r = mood === 'nudging' ? 13 : 11.5; eye = `<ellipse cx="${x}" cy="${y}" rx="${r * 0.86}" ry="${r}" fill="${GRAPH}"/><circle cx="${x + r * 0.32}" cy="${y - r * 0.36}" r="${r * 0.36}" fill="#fff"/>`; }
  const fly = mood === 'celebrating';
  const wing = fly ? `<path d="${WING_UP}" fill="${CREAM}"/><path d="${WING_BAND}" fill="${SAND}"/>${ink(WING_UP, 7)}` : '';
  return `<defs><clipPath id="${cl}"><path d="${STONE}"/></clipPath></defs>${legs}
<g transform="${mood === 'working' ? 'rotate(26)' : POSE[mood].body}">
<path d="${STONE}" fill="${CREAM}"/><g clip-path="url(#${cl})"><path d="${CAP}" fill="${SAND}"/></g>
${ink(STONE, 6.5)}<path d="${STONE}" fill="none" stroke="${GRAPH}" stroke-width="11" stroke-linecap="round" pathLength="100" stroke-dasharray="0 40 42 100"/><path d="${STONE}" fill="none" stroke="${GRAPH}" stroke-width="3" stroke-linecap="round" opacity="0.35" transform="translate(-3 -2.5)" pathLength="100" stroke-dasharray="0 2 30 100"/>
<path d="M42 -60 L66 -51 L43 -42Z" fill="${CORAL}" stroke="${GRAPH}" stroke-width="3" stroke-linejoin="round"/>
${eye}${wing}
</g>`;
}
function glyph(mood, uid) {
  const k = mood === 'nudging' ? 0.5 : 0.54;
  const y = mood === 'celebrating' ? 82 : mood === 'focus' ? 74 : 88 - GROUND[mood] * k;
  const x = { break: 54, celebrating: 50, working: 56 }[mood] || 50;
  const flip = mood === 'break' ? ' scale(-1 1)' : '';
  const tick = mood === 'working' ? `<path d="M10 40 h12 M8 53 h10" stroke="${GRAPH}" stroke-width="5" stroke-linecap="round"/>` : '';
  const dc = 'gd' + uid;
  return `<defs><clipPath id="${dc}"><circle cx="50" cy="50" r="50"/></clipPath></defs><circle cx="50" cy="50" r="50" fill="${DISC[mood]}"/><g clip-path="url(#${dc})">${tick}<g transform="translate(${x} ${y}) scale(${k})${flip}">${birdG(mood, uid, 1)}</g></g>${cue(mood)}`;
}

module.exports = {
  name: 'YA hybrid v5 — comma on stilts, in graphite',
  idea: "xd's lopsided comma stone on stilt legs, re-surfaced in xa's graphite: tapered multi-pass outline heavy along the belly, hatching that follows the back and belly instead of speckle, coral beak and blush as the only accent. The 30px glyph drops to flat fills and one solid outline, with mood disc tints, ring and badges.",
  faceBg: DISC.idle,
  draw(mood, uid) {
    const gy = 180 - GROUND[mood] + (mood === 'celebrating' ? -30 : 0);
    const flip = mood === 'break' ? ' scale(-1 1)' : '';
    const ground = mood === 'celebrating' ? hatchF([[76, 186], [124, 186]], { count: 8, len: 3, off: 0, seed: 98, alpha: 0.35 }) : pencil([[54, 181], [100, 179], [148, 181]], { w: 1.5, seed: 99, alpha: 0.4, passes: 2 });
    return `<defs>${grain('G' + uid)}</defs><g filter="url(#G${uid})">${ground}</g>
<g transform="translate(100 ${gy}) scale(1.15)${flip}">${birdP(mood, uid)}</g><g filter="url(#G${uid})">${extras(mood)}</g>`;
  },
  glyph,
  icon() {
    const ink = (d, w, c = GRAPH) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
    const LEGS = 'M-12 -2 L-13 30 l-12 0 M12 -2 L13 30 l12 0';
    return `<g transform="translate(54 70) scale(0.58)">
${ink(STONE, 20, '#FFF8EC')}
<path d="${STONE}" fill="${SAND}"/><clipPath id="icl"><path d="${STONE}"/></clipPath><g clip-path="url(#icl)"><path d="M-90 -30 C-40 -40 20 -34 70 -40 V20 H-90Z" fill="${CREAM}"/></g>
${ink(STONE, 10)}<path d="M42 -62 L72 -51 L43 -40Z" fill="${CORAL}" stroke="${GRAPH}" stroke-width="5" stroke-linejoin="round"/>
<circle cx="22" cy="-58" r="12" fill="${GRAPH}"/></g>`;
  },
};
