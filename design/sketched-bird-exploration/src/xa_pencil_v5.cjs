// Graphite gesture-sketch bird. Every line is a stack of tapered, jittered polygon strokes.
const GRAPH = '#34322F';
const PAPER = '#F4ECDC';
const ACCENT = '#E8795A';

function rng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return (s % 100000) / 100000;
  };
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
    const f = (a, b, c, d) =>
      0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u * u * u);
    out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
  }
  return out;
}
const f1 = (v) => v.toFixed(1);
function ribbon(pts, w, tin, tout) {
  const n = pts.length;
  const L = [], R = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    const t = i / (n - 1);
    let prof = 1;
    if (t < tin) prof = Math.pow(t / tin, 0.7);
    if (t > 1 - tout) prof = Math.min(prof, Math.pow((1 - t) / tout, 0.8));
    const h = (w / 2) * Math.max(0.06, prof);
    L.push([pts[i][0] - dy * h, pts[i][1] + dx * h]);
    R.push([pts[i][0] + dy * h, pts[i][1] - dx * h]);
  }
  const all = L.concat(R.reverse());
  return 'M' + all.map((p) => f1(p[0]) + ' ' + f1(p[1])).join('L') + 'Z';
}
// A pencil line: several thin overlapping passes, each slightly offset, trimmed and tapered.
function pencil(pts, o = {}) {
  const { w = 2, passes = 3, jit = 1.1, alpha = 0.8, seed = 1, color = GRAPH, n = 40, tin = 0.18, tout = 0.3, wob = 0.9 } = o;
  const r = rng(seed);
  let s = '';
  for (let p = 0; p < passes; p++) {
    const dx = (r() - 0.5) * 2 * jit, dy = (r() - 0.5) * 2 * jit;
    const ph = r() * 6.28, fr = 1.5 + r() * 2;
    const t0 = r() * 0.08, t1 = 1 - r() * 0.1;
    const smp = sample(pts, n).filter((_, i, arr) => {
      const t = i / (arr.length - 1);
      return t >= t0 && t <= t1;
    });
    const moved = smp.map(([x, y], i) => {
      const t = i / smp.length;
      const wv = Math.sin(t * fr * 3.14 + ph) * wob;
      return [x + dx + wv, y + dy + wv * 0.6];
    });
    const ww = w * (0.55 + r() * 0.6) * (p === 0 ? 1.1 : 1);
    const op = alpha * (p === 0 ? 1 : 0.35 + r() * 0.45);
    s += `<path d="${ribbon(moved, ww, tin * (0.6 + r()), tout * (0.6 + r()))}" fill="${color}" opacity="${op.toFixed(2)}"/>`;
  }
  return s;
}
// Hatching: short parallel tapered strokes planted along a guide curve.
function hatch(guide, o = {}) {
  const { count = 12, len = 10, ang = -50, seed = 7, alpha = 0.5, w = 1.1, color = GRAPH, fade = 0 } = o;
  const r = rng(seed + 300);
  const pts = sample(guide, count * 3).filter((_, i) => i % 3 === 0);
  const a = (ang * Math.PI) / 180;
  let s = '';
  pts.forEach(([x, y], i) => {
    const t = i / Math.max(1, pts.length - 1);
    const l = len * (0.6 + r() * 0.6) * (1 - fade * t);
    const ox = (r() - 0.5) * 2, oy = (r() - 0.5) * 2;
    const x0 = x + ox, y0 = y + oy;
    const bend = (r() - 0.5) * 2;
    const x1 = x0 + Math.cos(a) * l, y1 = y0 + Math.sin(a) * l;
    s += pencil([[x0, y0], [(x0 + x1) / 2 + bend, (y0 + y1) / 2 - bend], [x1, y1]], { w, seed: seed + i * 13, passes: 1, n: 6, jit: 0.2, wob: 0.2, tin: 0.15, tout: 0.5, alpha: alpha * (0.6 + r() * 0.5), color });
  });
  return s;
}
const grain = (id) =>
  `<filter id="${id}" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="5" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -1.7 0 0 0 1.75" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter>`;

function eyeMark(kind, x, y, s = 1) {
  const e = {
    open: `<ellipse cx="${x}" cy="${y}" rx="${3.6 * s}" ry="${4.4 * s}" fill="${GRAPH}"/><circle cx="${x + 1.2 * s}" cy="${y - 1.6 * s}" r="${1.2 * s}" fill="#FFFDF8"/>`,
    wide: `<ellipse cx="${x}" cy="${y}" rx="${4.3 * s}" ry="${5.2 * s}" fill="${GRAPH}"/><circle cx="${x + 1.4 * s}" cy="${y - 1.8 * s}" r="${1.5 * s}" fill="#FFFDF8"/>`,
    focus: `<ellipse cx="${x}" cy="${y + 1 * s}" rx="${3.4 * s}" ry="${3.4 * s}" fill="${GRAPH}"/>` + pencil([[x - 6 * s, y - 4.5 * s], [x, y - 4.5 * s], [x + 6 * s, y - 1.5 * s]], { w: 2.6 * s, seed: 41, passes: 2, jit: 0.3 }),
    half: pencil([[x - 5.5 * s, y], [x, y + 1 * s], [x + 5.5 * s, y]], { w: 3 * s, seed: 42, passes: 3, jit: 0.3 }) + `<path d="M${x - 3.5 * s} ${y + 0.6 * s}q${3.5 * s} ${4.6 * s} ${7 * s} 0z" fill="${GRAPH}"/>`,
    closed: pencil([[x - 5.5 * s, y - 1 * s], [x, y + 3.5 * s], [x + 5.5 * s, y - 1 * s]], { w: 2.8 * s, seed: 43, passes: 3, jit: 0.3 }),
    happy: pencil([[x - 5.5 * s, y + 2.5 * s], [x, y - 3.5 * s], [x + 5.5 * s, y + 2.5 * s]], { w: 3 * s, seed: 44, passes: 3, jit: 0.3 }),
  };
  return e[kind];
}

const WHITE = '#FFFCF6';
let GF = '';
const L = (s) => `<g filter="url(#${GF})">${s}</g>`;
const arc = (cx, cy, rx, ry, a0, a1, n = 8) => {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
    pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return pts;
};

const POSE = {
  idle: { body: 0, head: 0, hx: 0, hy: 0, wing: 'fold', wingA: 0, back: null, legs: 'stand', eye: 'open', y: 0, tail: 0 },
  working: { body: 14, head: 14, hx: 4, hy: 2, wing: 'fold', wingA: -6, back: null, legs: 'step', eye: 'focus', y: 4, tail: -8 },
  focus: { body: 0, head: 16, hx: -6, hy: 14, wing: 'fold', wingA: 4, back: null, legs: 'sit', eye: 'half', y: 14, tail: 6, squash: 0.92 },
  break: { body: -10, head: -26, hx: -2, hy: 0, wing: 'open', wingA: -78, back: null, legs: 'one', eye: 'closed', y: 2, tail: 10 },
  nudging: { body: -12, head: -14, hx: 2, hy: -4, wing: 'open', wingA: 18, back: null, legs: 'tip', eye: 'wide', y: -8, tail: -10, beak: 'open' },
  celebrating: { body: 6, head: -10, hx: 0, hy: 0, wing: 'open', wingA: -4, back: -34, legs: 'fly', eye: 'happy', y: -18, tail: 18, beak: 'open' },
};

function foldedWing(uid) {
  const c = 'fw' + uid;
  const o = 'M116 102 C100 104 78 116 52 134 C64 137 72 140 84 136 C96 138 110 130 120 118 C124 110 122 102 116 102Z';
  return (
    `<path d="${o}" fill="${WHITE}"/><clipPath id="${c}"><path d="${o}"/></clipPath>` +
    L(`<g clip-path="url(#${c})">${hatch([[104, 110], [86, 120], [64, 132]], { count: 11, len: 12, ang: 72, seed: 21, alpha: 0.55 })}</g>` +
      pencil([[120, 103], [100, 104], [78, 116], [52, 134]], { w: 2.4, seed: 23, passes: 3 }) +
      pencil([[52, 134], [63, 136], [70, 140], [82, 135], [94, 137], [106, 130], [120, 116]], { w: 1.7, seed: 24, passes: 2, alpha: 0.75, wob: 0.5 }) +
      pencil([[104, 116], [86, 126], [72, 132]], { w: 1.1, seed: 25, passes: 1, alpha: 0.5 }))
  );
}
// raised wing; shoulder at (110,106)
function openWing(uid, front, seed) {
  const c = 'ow' + uid + seed;
  const o = 'M110 108 C108 80 96 52 74 30 C76 40 68 44 74 54 C66 58 74 68 68 72 C74 80 74 86 82 90 C86 100 96 110 110 108Z';
  return (
    `<path d="${o}" fill="${WHITE}" opacity="${front ? 1 : 0.9}"/><clipPath id="${c}"><path d="${o}"/></clipPath>` +
    L(`<g clip-path="url(#${c})">${hatch([[74, 36], [72, 56], [74, 76], [84, 92]], { count: 12, len: 11, ang: 10, seed: seed + 1, alpha: front ? 0.55 : 0.45 })}</g>` +
      pencil([[110, 108], [108, 82], [98, 56], [74, 30]], { w: 2.5, seed: seed + 3, passes: 3 }) +
      pencil([[74, 30], [77, 40], [70, 45], [74, 54], [67, 59], [73, 68], [68, 73], [76, 82], [82, 90], [94, 104], [106, 108]], { w: 1.7, seed: seed + 4, passes: 2, alpha: 0.8, wob: 0.4, n: 60 }) +
      pencil([[100, 94], [90, 70], [82, 50]], { w: 1, seed: seed + 5, passes: 1, alpha: 0.45 }))
  );
}

function legs(kind) {
  const leg = (x, y, len, ang, seed) => {
    const a = (ang * Math.PI) / 180;
    const ex = x + Math.sin(a) * len, ey = y + Math.cos(a) * len;
    return (
      pencil([[x, y], [ex, ey]], { w: 2, seed, passes: 2, n: 10, tin: 0.05 }) +
      pencil([[ex - 4, ey + 0.5], [ex + 6, ey + 1.5]], { w: 1.6, seed: seed + 1, passes: 2, n: 8 }) +
      pencil([[ex, ey], [ex + 3, ey + 4]], { w: 1.2, seed: seed + 2, passes: 1, n: 6 })
    );
  };
  if (kind === 'stand') return leg(96, 154, 18, 2, 61) + leg(110, 154, 18, -4, 64);
  if (kind === 'step') return leg(96, 154, 19, 24, 61) + leg(110, 154, 18, -16, 64);
  if (kind === 'sit') return '';
  if (kind === 'one') return leg(104, 156, 18, 0, 61) + pencil([[112, 152], [118, 146], [113, 142]], { w: 1.6, seed: 66, passes: 2, n: 10 });
  if (kind === 'tip') return leg(96, 154, 24, 6, 61) + leg(110, 154, 24, -4, 64);
  return pencil([[98, 154], [94, 164], [98, 170]], { w: 1.7, seed: 61, passes: 2, n: 10 }) + pencil([[110, 154], [109, 164], [114, 169]], { w: 1.7, seed: 63, passes: 2, n: 10 });
}

// round head (130,64 r28) over a round body (104,124 rx42 ry32); open strokes overlap at the joins
function head(P, uid) {
  const c = 'hc' + uid;
  const beak = P.beak === 'open'
    ? `<g transform="translate(-1 6)"><path d="M154 58 L168 58 L156 66 L166 72 L154 70Z" fill="${ACCENT}" opacity="0.4"/>` + pencil([[154, 57], [168, 58], [155, 64]], { w: 2, seed: 3, passes: 3, n: 12, tin: 0.1, tout: 0.2 }) + pencil([[155, 67], [166, 72], [153, 71]], { w: 1.8, seed: 4, passes: 2, n: 12, tin: 0.1, tout: 0.2 }) + '</g>'
    : `<g transform="translate(-1 6)"><path d="M155 60 L168 65 L155 70Z" fill="${ACCENT}" opacity="0.4"/>` + pencil([[155, 59], [169, 65], [155, 71]], { w: 2, seed: 3, passes: 3, tin: 0.1, tout: 0.15, n: 14 }) + '</g>';
  return (
    `<circle cx="129" cy="70" r="28" fill="${WHITE}"/><clipPath id="${c}"><circle cx="129" cy="70" r="28"/></clipPath>` +
    L(
      `<g clip-path="url(#${c})">${hatch(arc(129, 70, 24, 24, 150, 250, 6), { count: 9, len: 9, ang: 20, seed: 33, alpha: 0.45 })}</g>` +
      pencil(arc(129, 70, 28, 28, 140, 300, 10), { w: 2.2, seed: 11, passes: 3, alpha: 0.85 }) +
      pencil(arc(129.5, 69.5, 28.5, 28, 272, 372, 8), { w: 2.6, seed: 12, passes: 3 }) +
      `<g opacity="0.75">${hatch([[135, 86], [145, 85]], { count: 5, len: 6, ang: -65, seed: 34, color: ACCENT, alpha: 1, w: 1.9 })}</g>` +
      beak +
      eyeMark(P.eye, 141, 66)
    )
  );
}
function body(uid) {
  const c = 'bc' + uid;
  const o = 'M62 124 C62 100 82 92 104 92 C130 86 150 80 152 96 C150 120 146 144 104 156 C82 156 62 146 62 124Z';
  return (
    `<path d="${o}" fill="${WHITE}"/><clipPath id="${c}"><path d="${o}"/></clipPath>` +
    L(
      `<g clip-path="url(#${c})">${hatch(arc(104, 124, 38, 28, 20, 160, 10), { count: 16, len: 12, ang: -60, seed: 31, alpha: 0.5 })}${hatch(arc(104, 124, 34, 24, 40, 140, 8), { count: 8, len: 7, ang: -55, seed: 32, alpha: 0.38 })}</g>` +
      pencil([[155, 80], [150, 98], [146, 120], [138, 142], [120, 154], [100, 156], [86, 154]], { w: 2.8, seed: 13, passes: 4 }) + pencil([[108, 92], [96, 95], [82, 100]], { w: 1.8, seed: 10, passes: 2, alpha: 0.75 }) +
      pencil(arc(104, 124, 42, 32, 110, 178, 8), { w: 2.2, seed: 14, passes: 3 }) +
      pencil(arc(104, 124.5, 42, 32, 200, 262, 8), { w: 1.6, seed: 15, passes: 2, alpha: 0.6 })
    )
  );
}
function tail(a) {
  return `<g transform="rotate(${a} 66 128)"><path d="M68 116 L22 102 L34 116 L24 124 L70 136Z" fill="${WHITE}"/>` +
    L(pencil([[72, 116], [46, 108], [20, 100]], { w: 2.1, seed: 16, passes: 3 }) +
      pencil([[20, 100], [30, 110], [34, 116], [26, 121], [22, 126]], { w: 1.6, seed: 17, passes: 2, n: 16 }) +
      pencil([[22, 126], [48, 131], [72, 136]], { w: 2.3, seed: 18, passes: 3 }) + pencil([[60, 122], [36, 116]], { w: 1, seed: 20, passes: 1, alpha: 0.5 }) +
      hatch([[32, 122], [58, 128]], { count: 5, len: 8, ang: -75, seed: 19, alpha: 0.5 })) + `</g>`;
}

function bird(mood, uid) {
  const P = POSE[mood];
  const construct = L(`<g opacity="0.13">${pencil(arc(104, 124, 46, 35, 160, 520, 18), { w: 0.9, seed: 91, passes: 1, wob: 1.2, n: 70 })}${pencil(arc(126, 72, 32, 31, 190, 330, 8), { w: 0.9, seed: 92, passes: 1, wob: 1.2, n: 40 })}${pencil([[30, 168], [70, 136], [129, 70]], { w: 0.8, seed: 93, passes: 1, wob: 0.4 })}</g>`);
  const wingBack = P.back === null ? '' : `<g transform="rotate(${P.back} 110 108) translate(8 -2)" opacity="0.85">${openWing(uid + 'b', false, 400)}</g>`;
  const wing = P.wing === 'fold' ? `<g transform="rotate(${P.wingA} 116 104)">${foldedWing(uid)}</g>` : `<g transform="rotate(${P.wingA} 110 108)">${openWing(uid, true, 500)}</g>`;
  const sq = P.squash ? `translate(0 ${(1 - P.squash) * 156}) scale(1 ${P.squash})` : '';
  const hd = `<g transform="translate(${P.hx} ${P.hy}) rotate(${P.head} 120 92)">${head(P, uid)}</g>`;
  return `<g transform="translate(0 ${P.y}) rotate(${P.body} 104 156) ${sq}">${construct}${wingBack}${L(legs(P.legs))}${tail(P.tail)}${body(uid)}${hd}${wing}</g>`;
}

function extras(mood) {
  if (mood === 'break') return pencil([[160, 22], [172, 22], [160, 34], [172, 34]], { w: 2.2, seed: 71, passes: 2, n: 16, tin: 0.05, tout: 0.1 }) + pencil([[178, 8], [186, 8], [178, 16], [186, 16]], { w: 1.7, seed: 72, passes: 2, n: 12 });
  if (mood === 'nudging')
    return pencil([[176, 18], [173, 44]], { w: 4.4, seed: 73, passes: 3, n: 10, tin: 0.05, tout: 0.6 }) + `<circle cx="172.5" cy="53" r="3.2" fill="${GRAPH}" opacity="0.85"/>` + pencil([[158, 28], [164, 20]], { w: 1.6, seed: 74, passes: 2, n: 6 }) + pencil([[186, 36], [194, 31]], { w: 1.6, seed: 75, passes: 2, n: 6 }) + pencil([[118, 18], [124, 10]], { w: 1.4, seed: 76, passes: 2, n: 6, alpha: 0.6 }) + pencil([[106, 22], [104, 12]], { w: 1.4, seed: 77, passes: 2, n: 6, alpha: 0.6 });
  if (mood === 'celebrating')
    return [[26, 50], [170, 20], [182, 92]].map(([x, y], i) => pencil([[x - 7, y], [x + 7, y]], { w: 2, seed: 80 + i, passes: 2, n: 6 }) + pencil([[x, y - 7], [x, y + 7]], { w: 2, seed: 84 + i, passes: 2, n: 6 }) + `<circle cx="${x}" cy="${y}" r="2.4" fill="${ACCENT}" opacity="0.85"/>`).join('');
  if (mood === 'working') return pencil([[18, 112], [36, 116]], { w: 1.3, seed: 93, alpha: 0.4 }) + pencil([[14, 126], [30, 128]], { w: 1.3, seed: 94, alpha: 0.4 });
  return '';
}

// 30px face: bust with a bold head; mood by head angle, sinking, and a big wing gesture.
const GLY = {
  idle: { rot: 0, dy: 0, eye: 'open' },
  working: { rot: 26, dy: 6, eye: 'focus', lines: true },
  focus: { rot: 8, dy: 16, eye: 'half', cap: true },
  break: { rot: -24, dy: 2, eye: 'closed', z: true },
  nudging: { rot: -14, dy: -2, eye: 'wide', wing: 4, bang: true, beak: 'open', ring: true },
  celebrating: { rot: -4, dy: 4, eye: 'happy', wing: -22, beak: 'open', spark: true },
};
function glyphArt(mood, uid) {
  const G = GLY[mood];
  const c = 'gc' + uid, hc = 'gh' + uid;
  const disc = { focus: '#E3E1D8', break: '#E2E8EC', celebrating: '#F7DCC4' }[mood] || PAPER;
  let s = `<circle cx="50" cy="50" r="50" fill="${disc}"/><clipPath id="${c}"><circle cx="50" cy="50" r="49"/></clipPath><g clip-path="url(#${c})">`;
  const wingG = (rot, seed) => `<g transform="rotate(${rot} 34 84)"><path d="M34 90 C30 66 20 40 4 22 C6 36 0 42 6 52 C2 58 8 66 6 72 C14 80 20 90 34 94Z" fill="${WHITE}"/>` + L(pencil([[36, 90], [30, 62], [4, 22]], { w: 5.4, seed, passes: 2, jit: 0.5 }) + pencil([[4, 22], [8, 38], [2, 46], [8, 58], [4, 66], [16, 82], [30, 94]], { w: 3.6, seed: seed + 1, passes: 2, jit: 0.5 }) + hatch([[8, 36], [10, 60], [18, 78]], { count: 5, len: 10, ang: 12, seed: seed + 2, w: 2.6, alpha: 0.6 })) + `</g>`;
  if (G.wing !== undefined) s += wingG(G.wing, 50);
  s += `<path d="M10 100 C14 82 30 74 50 74 C72 74 88 84 92 100Z" fill="${WHITE}"/>` + L(pencil([[14, 100], [22, 84], [40, 76]], { w: 5, seed: 40, passes: 2 }) + pencil([[66, 76], [84, 86], [90, 100]], { w: 5.6, seed: 41, passes: 2 }) + hatch([[30, 96], [56, 92], [80, 96]], { count: 4, len: 9, ang: -60, seed: 42, w: 2.6, alpha: 0.35 }));
  s += `<g transform="translate(0 ${G.dy}) rotate(${G.rot} 46 80)">`;
  s += `<circle cx="48" cy="48" r="30" fill="${WHITE}"/><clipPath id="${hc}"><circle cx="48" cy="48" r="29"/></clipPath>`;
  s += L(
    `<g clip-path="url(#${hc})">${hatch(arc(48, 48, 26, 26, 150, 250, 5), { count: 4, len: 11, ang: 20, seed: 9, w: 2.8, alpha: G.cap ? 0.7 : 0.4 })}${G.cap ? hatch(arc(48, 50, 24, 24, 200, 330, 6), { count: 8, len: 14, ang: 70, seed: 10, w: 2.8, alpha: 0.55 }) : ''}</g>` +
    pencil(arc(48, 48, 30, 30, 130, 300, 12), { w: 5.2, seed: 11, passes: 3, jit: 0.7 }) +
    pencil(arc(48.5, 47.5, 30.5, 30, 270, 420, 12), { w: 6, seed: 12, passes: 3, jit: 0.7 }) +
    `<g opacity="0.85">${hatch([[54, 66], [66, 64]], { count: 4, len: 8, ang: -65, seed: 13, color: ACCENT, w: 4, alpha: 1 })}</g>` +
    (G.beak === 'open'
      ? `<path d="M76 38 L94 37 L80 47 L92 55 L76 52Z" fill="${ACCENT}" opacity="0.5"/>` + pencil([[76, 37], [95, 37], [78, 46]], { w: 4, seed: 14, passes: 2, n: 12, tin: 0.1, tout: 0.2 }) + pencil([[78, 50], [92, 56], [75, 54]], { w: 3.6, seed: 15, passes: 2, n: 12, tin: 0.1, tout: 0.2 })
      : `<path d="M77 39 L95 45 L77 51Z" fill="${ACCENT}" opacity="0.5"/>` + pencil([[77, 38], [96, 45], [77, 52]], { w: 4, seed: 14, passes: 2, tin: 0.1, tout: 0.1, n: 12 })) +
    eyeMark(G.eye, 62, 42, 2)
  );
  s += `</g>`;
  if (G.lines) s += L(pencil([[2, 22], [20, 26]], { w: 4.4, seed: 20, passes: 2 }) + pencil([[0, 38], [16, 40]], { w: 4.4, seed: 21, passes: 2 }));
  if (G.z) s += L(pencil([[72, 6], [86, 6], [72, 20], [86, 20]], { w: 4, seed: 15, passes: 2, n: 14, tin: 0.05, tout: 0.1 }));
  if (G.bang) s += L(pencil([[88, 4], [86, 24]], { w: 7, seed: 16, passes: 2, n: 8, tout: 0.6 }) + `<circle cx="85.5" cy="32" r="4.2" fill="${GRAPH}"/>`);
  if (G.spark) s += `<circle cx="84" cy="16" r="7" fill="${ACCENT}"/>` + L(pencil([[70, 16], [98, 16]], { w: 4, seed: 17, passes: 2, n: 4 }) + pencil([[84, 2], [84, 30]], { w: 4, seed: 18, passes: 2, n: 4 }));
  s += `</g>`;
  if (G.ring) s += pencil(arc(50, 50, 47, 47, -60, 250, 20), { w: 5, seed: 19, passes: 2, color: ACCENT, alpha: 0.95, jit: 0.6 });
  return s;
}

module.exports = {
  name: 'XA pencil v5 — graphite gesture sketch',
  idea: 'A round head on a round body, each drawn as two overlapping open graphite arcs with faint construction circles left in. Lines are stacks of tapered offset passes with grain only on the graphite; shading is hatching that follows the form; one coral accent (cheek, beak wash, sparkles). Moods are poses: upright, leaning step, hunkered sit, one-leg stretch, tiptoe wave, airborne. The pill is a bold head study: tilt, sinking, a raised wing, a coral ring for nudging, and a faint disc tint per mood.',
  faceBg: PAPER,
  draw(mood, uid) {
    GF = 'g' + uid;
    const ground = mood === 'celebrating' ? L(hatch([[80, 188], [126, 188]], { count: 8, len: 3, ang: 0, seed: 98, alpha: 0.3 })) : L(pencil([[60, 174], [100, 172], [146, 174]], { w: 1.3, seed: 99, alpha: 0.35, passes: 2 }));
    return `<defs>${grain(GF)}</defs>${ground}${bird(mood, uid)}${L(extras(mood))}`;
  },
  glyph(mood, uid) {
    GF = 'gg' + uid;
    return `<defs>${grain(GF)}</defs>${glyphArt(mood, uid)}`;
  },
  icon() {
    GF = 'gi';
    return `<defs>${grain(GF)}</defs>${glyphArt('idle', 'i')}`;
  },
};
