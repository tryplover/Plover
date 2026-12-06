// Shared geometry of zd_pencil_v11t (v10t + finished folded wing) with pluggable mark-making. make(S) returns a harness module.
module.exports = function make(S = {}) {
const GRAPH = S.graph || '#34322F';
const H = { ctx: 'draw' };
const PAPER = '#F4ECDC';
const ACCENT = '#E8795A';
const SIENNA = '#A9643F';
const BEAK_S = '#D9734E';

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
function basePencil(pts, o = {}) {
  const { w = 2, passes = 3, jit = 1.1, alpha = 0.8, seed = 1, color = GRAPH, n = 40, tin = 0.18, tout = 0.3, wob = 0.9, floor = 0.35 } = o;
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
    const op = alpha * (p === 0 ? 1 : floor + r() * (0.8 - floor));
    s += `<path d="${ribbon(moved, ww, tin * (0.6 + r()), tout * (0.6 + r()))}" fill="${color}" opacity="${op.toFixed(2)}"/>`;
  }
  return s;
}
const pencil = (pts, o = {}) => (S.pencil ? S.pencil(pts, o, H) : basePencil(pts, o));
// Hatching: short parallel tapered strokes planted along a guide curve.
// Size-aware weight: a hairline whose width is fixed in screen pixels, so it adds weight only when the bird is drawn small.
const nss = (pts, px, op, color = GRAPH) => `<path d="M${pts.map((p) => f1(p[0]) + ' ' + f1(p[1])).join('L')}" fill="none" stroke="${color}" stroke-width="${px}" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" opacity="${op}"/>`;
function baseHatch(guide, o = {}) {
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
const hatch = (guide, o = {}) => (S.hatch ? S.hatch(guide, o, H) : baseHatch(guide, o));
const baseGrain = (id) =>
  `<filter id="${id}" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="5" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -1.7 0 0 0 1.75" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter>`;

const grain = (id) => (S.grain ? S.grain(id, H) : baseGrain(id));
function eyeMark(kind, x, y, s = 1) {
  const e = {
    open: `<ellipse cx="${x}" cy="${y}" rx="${4.3 * s}" ry="${5.1 * s}" fill="${GRAPH}"/><circle cx="${x + 1.4 * s}" cy="${y - 1.8 * s}" r="${1.4 * s}" fill="#FFFDF8"/><circle cx="${x - 1.5 * s}" cy="${y + 2.2 * s}" r="${0.7 * s}" fill="#FFFDF8"/>`,
    lid: `<ellipse cx="${x}" cy="${y}" rx="${4.8 * s}" ry="${5.4 * s}" fill="${GRAPH}"/><circle cx="${x + 1.6 * s}" cy="${y - 1.9 * s}" r="${1.6 * s}" fill="#FFFDF8"/><circle cx="${x - 1.8 * s}" cy="${y + 2.1 * s}" r="${0.8 * s}" fill="#FFFDF8"/><path d="M${x - 5.6 * s} ${y + 3 * s}Q${x} ${y + 0.6 * s} ${x + 5.6 * s} ${y + 3 * s}L${x + 5.6 * s} ${y + 7 * s}L${x - 5.6 * s} ${y + 7 * s}Z" fill="${WHITE}"/>` + pencil([[x - 5.2 * s, y + 3.6 * s], [x, y + 1.4 * s], [x + 5.2 * s, y + 3.6 * s]], { w: 1.7 * s, seed: 45, passes: 2, jit: 0.2, alpha: 0.85 }),
    wide: `<ellipse cx="${x}" cy="${y}" rx="${4.9 * s}" ry="${5.9 * s}" fill="${GRAPH}"/><circle cx="${x + 1.6 * s}" cy="${y - 2 * s}" r="${1.7 * s}" fill="#FFFDF8"/><circle cx="${x - 1.7 * s}" cy="${y + 2.6 * s}" r="${0.8 * s}" fill="#FFFDF8"/>`,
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

// raised wing; shoulder at (110,108). Leading edge is one long arc; the trailing edge is a few rounded feather scallops.
function scallops(guide, n, bulge) {
  const g = sample(guide, n * 12);
  const lobes = [];
  for (let k = 0; k < n; k++) {
    const A = g[k * 12], B = g[(k + 1) * 12];
    const dx = B[0] - A[0], dy = B[1] - A[1];
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    const b = bulge * (k === 0 ? 1.15 : 1 - k * 0.08);
    const pts = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const s = Math.sin(Math.PI * t);
      pts.push([A[0] + dx * t + nx * s * b, A[1] + dy * t + ny * s * b]);
    }
    lobes.push(pts);
  }
  return lobes;
}
function openWing(uid, front, seed) {
  const c = 'ow' + uid + seed;
  const lead = sample([[110, 108], [109, 84], [100, 56], [80, 32]], 24);
  const lobes = scallops([[80, 32], [70, 46], [68, 64], [74, 82], [88, 98], [104, 108]], 4, 9);
  const outline = lead.concat(...lobes.map((l) => l.slice(1)));
  const o = 'M' + outline.map((p) => f1(p[0]) + ' ' + f1(p[1])).join('L') + 'Z';
  const ext = (l, e) => {
    const a = l[0], b = l[l.length - 1];
    return [[a[0] + (a[0] - l[1][0]) * e, a[1] + (a[1] - l[1][1]) * e], ...l, [b[0] + (b[0] - l[l.length - 2][0]) * e, b[1] + (b[1] - l[l.length - 2][1]) * e]];
  };
  let lobeLines = '', quills = '';
  lobes.forEach((l, i) => {
    lobeLines += pencil(ext(l, 0.6), { w: 1.9 - i * 0.1, seed: seed + 10 + i, passes: 2, alpha: 0.85, wob: 0.35, n: 16, tin: 0.12, tout: 0.25 });
    if (i < lobes.length - 1) {
      const v = l[l.length - 1];
      quills += pencil([[v[0] + 1, v[1]], [v[0] + (106 - v[0]) * 0.38, v[1] + (100 - v[1]) * 0.38]], { w: 1.1, seed: seed + 20 + i, passes: 1, alpha: 0.5, n: 8, tin: 0.05, tout: 0.6 });
    }
  });
  return (
    `<path d="${o}" fill="${WHITE}" opacity="${front ? 1 : 0.9}"/><clipPath id="${c}"><path d="${o}"/></clipPath>` +
    L(`<g clip-path="url(#${c})">${hatch([[86, 40], [80, 58], [82, 76], [92, 92]], { count: 9, len: 10, ang: 160, seed: seed + 1, alpha: front ? 0.45 : 0.35 })}</g>` +
      pencil([[111, 109], [109, 84], [100, 56], [79, 30]], { w: 2.5, seed: seed + 3, passes: 3 }) +
      lobeLines + quills)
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

// One round ball: head and body are a single near-circle drawn as overlapping open graphite arcs.
const CX = 100, CY = 110, RX = 51, RY = 49;
const POSE = {
  idle: { sx: 1, sy: 1, rot: 0, y: 0, wing: 'fold', wingA: 0, back: null, legs: 'stand', eye: 'lid', tail: 0 },
  working: { sx: 1.02, sy: 0.97, rot: 13, y: 2, wing: 'fold', wingA: -8, back: null, legs: 'step', eye: 'focus', tail: -10 },
  focus: { sx: 1.15, sy: 0.84, rot: 0, y: 14, wing: 'fold', wingA: 4, back: null, legs: 'sit', eye: 'half', tail: 8 },
  break: { sx: 1, sy: 1, rot: -11, y: 2, wing: 'fold', wingA: -4, back: null, legs: 'one', eye: 'closed', tail: 12 },
  nudging: { sx: 0.9, sy: 1.12, rot: -4, y: -8, wing: 'open', wingA: -22, back: null, legs: 'tip', eye: 'wide', tail: -8, beak: 'open' },
  celebrating: { sx: 1.04, sy: 0.97, rot: 4, y: -20, wing: 'open', wingA: -6, back: -38, legs: 'fly', eye: 'happy', tail: 16, beak: 'open' },
};
function foldedWing(uid) {
  const c = 'fw' + uid;
  const top = sample([[110, 108], [96, 100], [78, 102], [63, 110], [56, 118]], 24);
  const lobes = scallops([[56, 118], [60, 130], [77, 132], [95, 127], [111, 110]], 4, 4.6);
  const outline = top.concat(...lobes.map((l) => l.slice(1)));
  const o = 'M' + outline.map((p) => f1(p[0]) + ' ' + f1(p[1])).join('L') + 'Z';
  let lob = '';
  lobes.forEach((l, i) => { lob += pencil(extend(l, i === 0 ? 0.1 : 0.35), { w: 1.9, seed: 24 + i, passes: 2, alpha: 0.85, wob: 0.3, n: 14, tin: 0.12, tout: 0.25, floor: 0.5 }); });
  const v = lobes.slice(0, -1).map((l) => l[l.length - 1]);
  const quills = v.map((q, i) => pencil([[q[0] + 2, q[1] - 2], [q[0] + (106 - q[0]) * 0.45, q[1] + (108 - q[1]) * 0.45 - 3]], { w: 1.1, seed: 28 + i, passes: 1, alpha: 0.5, n: 8, tin: 0.05, tout: 0.6 })).join('');
  return (
    `<path d="${o}" fill="${WHITE}"/><clipPath id="${c}"><path d="${o}"/></clipPath>` +
    L(`<g clip-path="url(#${c})">${hatch([[102, 106], [86, 104], [70, 110], [58, 118]], { count: 7, len: 12, ang: 152, seed: 21, alpha: 0.4 })}</g>` +
      pencil([[113, 110], [96, 100], [78, 102], [63, 110], [55, 119]], { w: 2.4, seed: 23, passes: 3, floor: 0.5, tout: 0.45 }) + lob + quills)
  );
}
function extend(l, e) {
  const a = l[0], b = l[l.length - 1];
  return [[a[0] + (a[0] - l[1][0]) * e, a[1] + (a[1] - l[1][1]) * e], ...l, [b[0] + (b[0] - l[l.length - 2][0]) * e, b[1] + (b[1] - l[l.length - 2][1]) * e]];
}
function tail(a) {
  const lobes = scallops([[30, 100], [27, 110], [30, 121]], 2, 4.5);
  const o = 'M58 108 L30 100 ' + lobes.map((l) => l.slice(1).map((p) => 'L' + f1(p[0]) + ' ' + f1(p[1])).join('')).join('') + ' L58 128Z';
  return `<g transform="rotate(${a} 54 118)"><path d="${o}" fill="${WHITE}"/>` +
    L(pencil([[60, 108], [44, 103], [29, 99]], { w: 2, seed: 16, passes: 3 }) +
      lobes.map((l, i) => pencil(extend(l, 0.4), { w: 1.6, seed: 17 + i * 5, passes: 2, n: 12, wob: 0.3 })).join('') +
      pencil([[29, 121], [44, 125], [58, 129]], { w: 2.1, seed: 18, passes: 3 }) +
      hatch([[38, 118], [52, 122]], { count: 3, len: 7, ang: -75, seed: 19, alpha: 0.5 })) + `</g>`;
}
function ball(P, uid) {
  const c = 'bc' + uid;
  const beak = P.beak === 'open'
    ? `<path d="M146 92 L162 91 L149 99 L160 106 L146 104Z" fill="${SIENNA}" opacity="0.5"/>` + pencil([[146, 91], [163, 91], [148, 98]], { w: 2, seed: 3, passes: 3, n: 12, tin: 0.1, tout: 0.2 }) + pencil([[148, 101], [160, 106], [146, 105]], { w: 1.8, seed: 4, passes: 2, n: 12, tin: 0.1, tout: 0.2 })
    : `<path d="M147 93 L162 99 L147 105Z" fill="${SIENNA}" opacity="0.5"/>` + pencil([[147, 92], [163, 99], [147, 106]], { w: 2, seed: 3, passes: 3, tin: 0.1, tout: 0.15, n: 14 });
  return (
    `<ellipse cx="${CX}" cy="${CY}" rx="${RX}" ry="${RY}" fill="${WHITE}"/><clipPath id="${c}"><ellipse cx="${CX}" cy="${CY}" rx="${RX}" ry="${RY}"/></clipPath>` +
    WASH(uid) + (S.ballUnder ? S.ballUnder(uid, c, H) : '') +
    L(
      (S.ballHatch ? S.ballHatch(c, H) : `<g clip-path="url(#${c})">${hatch(arc(CX, CY, 45, 43, 165, 255, 8), { count: 12, len: 10, ang: 22, seed: 33, alpha: 0.45 })}${hatch(arc(CX, CY, 44, 40, 25, 150, 10), { count: 15, len: 12, ang: -60, seed: 31, alpha: 0.5 })}${hatch(arc(CX, CY, 38, 33, 50, 130, 6), { count: 6, len: 7, ang: -55, seed: 32, alpha: 0.35 })}</g>`) +
      (S.ballLines ? S.ballLines(CX, CY, RX, RY, H) :
      pencil(arc(CX, CY, RX, RY, 148, 292, 12), { w: 2.3, seed: 11, passes: 3, alpha: 0.9, floor: 0.55 }) +
      pencil(arc(CX + 0.5, CY - 0.5, RX + 0.5, RY, 262, 425, 14), { w: 2.9, seed: 12, passes: 4, alpha: 0.9, floor: 0.55 }) +
      pencil(arc(CX, CY + 0.5, RX - 0.5, RY - 0.5, 58, 172, 10), { w: 1.7, seed: 15, passes: 2, alpha: 0.65 })) +
      (S.cheek ? S.cheek(H) : `<g opacity="0.75">${hatch([[128, 112], [138, 110]], { count: 5, len: 6, ang: -65, seed: 34, color: ACCENT, alpha: 1, w: 1.9 })}</g>`) +
      `<g transform="translate(110 63) scale(0.6) translate(-110 -63)">${TUFT(P)}</g>` + beak + eyeMark(P.eye, 127, 95, 1.3)
    ) +
    (S.hairline === false ? '' : nss(arc(CX + 0.5, CY - 0.5, RX + 0.3, RY - 0.2, 268, 418, 30), 1.3, 0.5) + nss(arc(CX, CY, RX - 0.2, RY - 0.2, 156, 282, 30), 1.1, 0.35)) +
    (P.eye === 'open' || P.eye === 'wide' ? `<ellipse cx="127" cy="95" rx="${P.eye === 'wide' ? 6.4 : 5.6}" ry="${P.eye === 'wide' ? 7.7 : 6.6}" fill="none" stroke="${GRAPH}" stroke-width="1.2" vector-effect="non-scaling-stroke"/>` : P.eye === 'lid' ? nss(arc(127, 95, 6.2, 7, 190, 350, 16), 1.2, 1) : '')
  );
}
// A tiny pencil tuft: three quick flicks springing from the crown, curling forward.
const TUFT = (P) => {
  const up = P.eye === 'wide' ? -3 : P.eye === 'closed' || P.eye === 'half' ? 2 : 0;
  return pencil([[111, 63], [110, 53 + up], [115, 45 + up], [122, 44 + up], [124, 49 + up]], { w: 2.5, seed: 201, passes: 3, n: 22, tin: 0.06, tout: 0.55, wob: 0.4 }) +
    pencil([[109, 63], [104, 55 + up], [104, 48 + up]], { w: 1.8, seed: 203, passes: 2, n: 12, tin: 0.06, tout: 0.55, alpha: 0.75, wob: 0.3 });
};
const WASH0 = (uid) => `<filter id="wf${uid}" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="14"/><feGaussianBlur stdDeviation="3"/></filter><g clip-path="url(#bc${uid})"><path d="M50 116 C48 84 70 62 102 60 C124 60 136 66 142 74 C124 72 106 78 94 92 C82 106 68 114 50 116Z" fill="#D8B27A" opacity="0.2" filter="url(#wf${uid})"/></g>`;
const WASH = (uid) => (S.wash ? S.wash(uid, H) : WASH0(uid));
function bird(mood, uid) {
  const P = POSE[mood];
  const construct = L(`<g opacity="0.12">${pencil([[34, 168], [80, 130], [134, 86]], { w: 0.8, seed: 93, passes: 1, wob: 0.4 })}</g>`);
  const wingBack = P.back === null ? '' : `<g transform="rotate(${P.back} 96 108)" opacity="0.85"><g transform="translate(104 104) scale(0.78) translate(-110 -108)">${openWing(uid + 'b', false, 400)}</g></g>`;
  const wing = P.wing === 'fold'
    ? `<g transform="rotate(${P.wingA} 110 108)">${foldedWing(uid)}</g>`
    : `<g transform="rotate(${P.wingA} 96 108)"><g transform="translate(96 110) scale(0.78) translate(-110 -108)">${openWing(uid, true, 500)}</g></g>`;
  const sq = `translate(${CX} 160) scale(${P.sx} ${P.sy}) translate(${-CX} -160)`;
  const legY = P.legs === 'sit' ? '' : L(legs(P.legs));
  return `<g transform="translate(0 ${P.y}) rotate(${P.rot} 100 162)">${construct}${wingBack}${legY}<g transform="${sq}">${tail(P.tail)}${ball(P, uid)}${wing}</g></g>`;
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

// 30px face: a bold head-and-shoulders study in dark graphite. Mood lives in the disc tint, a pencil badge and the eye.
const DARK = S.dark || '#211F1D';
const MOODC = {
  idle: { disc: '#F2E6CE', rim: null },
  working: { disc: '#DDEBDC', rim: '#3E8A5A' },
  focus: { disc: '#CFDDE0', rim: '#2F5F6B' },
  break: { disc: '#DFE4F2', rim: '#5468A6' },
  nudging: { disc: '#FBDCCF', rim: ACCENT },
  celebrating: { disc: '#FBE6A6', rim: '#E0A021' },
};
const GLY = {
  idle: { rot: 0, dy: 0, eye: 'open' },
  working: { rot: 18, dy: 4, eye: 'open', lines: true },
  focus: { rot: 6, dy: 8, eye: 'half' },
  break: { rot: -16, dy: 2, eye: 'closed' },
  nudging: { rot: -10, dy: -2, eye: 'wide', beak: 'open' },
  celebrating: { rot: -6, dy: 0, eye: 'happy', beak: 'open' },
};
function gEye(kind, x, y) {
  const P = (pts, w, seed) => pencil(pts, { w, seed, passes: 2, jit: 0.25, color: DARK, alpha: 1, n: 12, tin: 0.15, tout: 0.2 });
  if (kind === 'open') return `<ellipse cx="${x}" cy="${y}" rx="8" ry="9.6" fill="${DARK}"/><circle cx="${x + 2.6}" cy="${y - 3.2}" r="3" fill="#fff"/><circle cx="${x - 2.8}" cy="${y + 4}" r="1.5" fill="#fff"/>`;
  if (kind === 'lid') return `<ellipse cx="${x}" cy="${y}" rx="8.6" ry="9.8" fill="${DARK}"/><circle cx="${x + 2.8}" cy="${y - 3.4}" r="3.2" fill="#fff"/><circle cx="${x - 3}" cy="${y + 3}" r="1.6" fill="#fff"/><path d="M${x - 10} ${y + 5}Q${x} ${y + 1} ${x + 10} ${y + 5}L${x + 10} ${y + 12}L${x - 10} ${y + 12}Z" fill="${WHITE}"/>` + P([[x - 9, y + 6.4], [x, y + 2.6], [x + 9, y + 6.4]], 3.4, 45);
  if (kind === 'wide') return `<ellipse cx="${x}" cy="${y}" rx="10.4" ry="12.4" fill="${DARK}"/><circle cx="${x + 3.2}" cy="${y - 4.2}" r="3.8" fill="#fff"/><circle cx="${x - 3.6}" cy="${y + 5}" r="1.8" fill="#fff"/>`;
  if (kind === 'half') return P([[x - 9, y - 1], [x, y], [x + 9, y - 1]], 5.5, 42) + `<path d="M${x - 7} ${y}Q${x} ${y + 10} ${x + 7} ${y}Z" fill="${DARK}"/>`;
  if (kind === 'closed') return P([[x - 9, y - 2], [x, y + 5], [x + 9, y - 2]], 5.5, 43);
  return P([[x - 9, y + 4], [x, y - 6], [x + 9, y + 4]], 5.8, 44);
}
function badge(mood) {
  const C = MOODC[mood].rim;
  const bx = 81, by = 19;
  const W = (pts, w, seed) => basePencil(pts, { w, seed, passes: 2, jit: 0.25, color: '#FFFFFF', alpha: 1, n: 10, tin: 0.1, tout: 0.2, wob: 0.3 });
  const base = `<circle cx="${bx}" cy="${by}" r="18.5" fill="#FFFFFF"/><circle cx="${bx}" cy="${by}" r="15" fill="${C}"/>`;
  if (mood === 'focus') return base + W(arc(bx, by, 8.5, 8.5, -80, 270, 14), 3.6, 51) + `<circle cx="${bx}" cy="${by}" r="3.2" fill="#fff"/>`;
  if (mood === 'break') return base + W([[bx - 7, by - 7], [bx + 7, by - 7], [bx - 7, by + 7], [bx + 7, by + 7]], 4.2, 52);
  if (mood === 'nudging') return base + W([[bx, by - 10], [bx - 0.5, by + 3]], 5.6, 53) + `<circle cx="${bx - 0.5}" cy="${by + 8.5}" r="3" fill="#fff"/>`;
  if (mood === 'celebrating') {
    const r = 10, s = 3.4;
    return base + `<path d="M${bx} ${by - r}Q${bx + s * 0.4} ${by - s * 0.4} ${bx + r} ${by}Q${bx + s * 0.4} ${by + s * 0.4} ${bx} ${by + r}Q${bx - s * 0.4} ${by + s * 0.4} ${bx - r} ${by}Q${bx - s * 0.4} ${by - s * 0.4} ${bx} ${by - r}Z" fill="#fff"/>`;
  }
  return '';
}
const GR = {
  idle: { sx: 1, sy: 1, rot: 0, dx: 0, dy: 0, eye: 'lid', feet: 'stand' },
  working: { sx: 1.02, sy: 0.95, rot: 17, dx: 1, dy: -1, eye: 'open', lines: true, feet: 'step' },
  focus: { sx: 1.22, sy: 0.76, rot: 0, dx: -6, dy: 3, eye: 'half', feet: null },
  break: { sx: 0.98, sy: 1.02, rot: -28, dx: -2, dy: 3, eye: 'closed', feet: 'one' },
  nudging: { sx: 0.86, sy: 1.16, rot: -3, dx: 0, dy: -6, eye: 'wide', beak: 'open', feet: 'stand' },
  celebrating: { sx: 1.03, sy: 0.97, rot: 4, dx: 0, dy: -4, eye: 'happy', beak: 'open', wingUp: true, feet: 'tuck' },
};
function glyphArt(mood, uid) {
  const G = GR[mood], M = MOODC[mood];
  const c = 'gc' + uid, bc = 'gb' + uid;
  const D = (pts, w, seed, o = {}) => pencil(pts, Object.assign({ w, seed, passes: 2, jit: 0.45, color: DARK, alpha: 1, wob: 0.5 }, o));
  const bx = 44, by = 58, rx = 34, ry = 32;
  let s = `<circle cx="50" cy="50" r="50" fill="${M.disc}"/><clipPath id="${c}"><circle cx="50" cy="50" r="49"/></clipPath><g clip-path="url(#${c})">`;
  s += `<g transform="translate(${G.dx} ${G.dy}) rotate(${G.rot} 44 92) translate(44 92) scale(${G.sx} ${G.sy}) translate(-44 -92)">`;
  const F = { stand: [[[34, 88], [33, 98]], [[52, 88], [53, 98]]], step: [[[34, 88], [26, 98]], [[52, 88], [56, 98]]], one: [[[44, 88], [44, 99]]], tuck: [[[36, 88], [32, 94]], [[50, 88], [48, 94]]] }[G.feet] || [];
  s += L(F.map((f, i) => D(f, 4.4, 60 + i, { passes: 1, tin: 0.05 })).join(''));
  s += `<ellipse cx="${bx}" cy="${by}" rx="${rx}" ry="${ry}" fill="${WHITE}"/><clipPath id="${bc}"><ellipse cx="${bx}" cy="${by}" rx="${rx}" ry="${ry}"/></clipPath>` + GWASH(bc, bx, by, rx, ry) + (S.glyphUnder ? S.glyphUnder(bc, bx, by, rx, ry, H) : '');
  s += L(
    (S.glyphHatch ? S.glyphHatch(bc, bx, by, H) : `<g clip-path="url(#${bc})">${hatch(arc(bx, by, 30, 28, 170, 250, 5), { count: 4, len: 11, ang: 22, seed: 9, w: 3.2, alpha: 0.45, color: DARK })}</g>`) +
    (S.glyphBall ? S.glyphBall(bx, by, rx, ry, D, H) :
    D(arc(bx, by, rx, ry, 140, 295, 14), 6.4, 11) +
    D(arc(bx + 0.5, by - 0.5, rx + 0.5, ry, 262, 430, 16), 7.4, 12)) +
    (S.glyphCheek ? S.glyphCheek(H) : `<ellipse cx="64" cy="66" rx="6.5" ry="4" fill="${ACCENT}" opacity="0.6"/>`) +
    (G.beak === 'open'
      ? `<path d="M74 41 L93 40 L78 49 L91 57 L74 55Z" fill="${BEAK_S}"/>` + D([[74, 40], [94, 40], [77, 48]], 4.4, 14, { n: 12, tin: 0.1, tout: 0.2 }) + D([[77, 52], [91, 57], [73, 56]], 4, 15, { n: 12, tin: 0.1, tout: 0.2 })
      : `<path d="M75 42 L94 49 L75 56Z" fill="${BEAK_S}"/>` + D([[75, 41], [95, 49], [75, 57]], 4.4, 14, { tin: 0.1, tout: 0.1, n: 12 })) +
    gEye(G.eye, 59, 47)
  );
  if (G.wingUp) s += `<path d="M38 66 C38 48 28 34 12 28 C8 36 12 42 14 46 C12 52 18 56 22 58 C22 64 30 68 38 66Z" fill="${WHITE}"/>` + L(D([[40, 67], [37, 46], [11, 27]], 4.6, 63) + D([[12, 29], [8, 38], [14, 46]], 3.6, 64, { n: 10 }) + D([[14, 45], [12, 54], [22, 58]], 3.6, 65, { n: 10 }) + D([[22, 57], [24, 66], [38, 67]], 3.6, 66, { n: 10 }));
  else s += L(D([[16, 58], [22, 72], [36, 78], [50, 76]], 4.2, 63, { alpha: 0.8 }));
  s += `</g>`;
  if (G.lines) s += L(D([[1, 30], [14, 33]], 4.2, 20, { alpha: 0.75 }) + D([[0, 44], [11, 45]], 4.2, 21, { alpha: 0.75 }));
  s += `</g>`;
  if (mood === 'working') s += `<circle cx="50" cy="50" r="46.5" fill="none" stroke="${M.rim}" stroke-opacity="0.16" stroke-width="7"/>` + basePencil(arc(50, 50, 46.5, 46.5, -90, 140, 22), { w: 7.5, seed: 19, passes: 2, color: M.rim, alpha: 1, jit: 0.4, tin: 0.04, tout: 0.08, wob: 0.3 });
  if (mood === 'nudging') s += basePencil(arc(50, 50, 46.5, 46.5, -40, 330, 24), { w: 7.5, seed: 19, passes: 2, color: ACCENT, alpha: 1, jit: 0.4, wob: 0.3 });
  s += badge(mood);
  return s;
}
const GWASH0 = (bc, bx, by, rx, ry) => `<g clip-path="url(#${bc})"><path d="M8 64 C8 40 26 26 48 26 C62 26 72 30 78 36 C60 34 46 42 38 54 C30 64 18 68 8 64Z" fill="#D8B27A" opacity="0.38"/></g>`;
const GWASH = (bc, bx, by, rx, ry) => (S.gwash ? S.gwash(bc, bx, by, rx, ry, H) : GWASH0(bc, bx, by, rx, ry));
function iconArt() {
  if (S.icon) return S.icon(H);
  const O = `stroke="${DARK}" stroke-linejoin="round" stroke-linecap="round"`;
  return `<path d="M26 44 L2 30 L4 64 L28 64Z" fill="#F3E6CC" ${O} stroke-width="7"/>` +
    `<path d="M38 78 V95 M58 78 V95" stroke="${BEAK_S}" stroke-width="7" stroke-linecap="round" fill="none"/>` +
    `<ellipse cx="50" cy="50" rx="35" ry="33" fill="#F3E6CC" ${O} stroke-width="8"/>` +
    `<path d="M80 38 L99 46 L80 55Z" fill="${BEAK_S}" ${O} stroke-width="5"/>` +
    `<circle cx="65" cy="42" r="8" fill="${DARK}"/>`;
}
Object.assign(H, { basePencil, baseHatch, baseGrain, pencil, hatch, ribbon, sample, rng, f1, arc, nss, GRAPH, DARK, WHITE, ACCENT, SIENNA, BEAK_S, PAPER, L: (x) => L(x) });
return {
  name: S.name,
  idea: S.idea || 'One round graphite ball of open overlapping arcs, squashed and stretched per mood, with a faint sand wash on the back, a scalloped wing tucked under the back contour, and a sienna beak. A hairline of fixed screen width under the contour and eye adds weight only at small sizes. The pill is a bold dark-graphite head study with a big highlighted eye, per-mood disc tints and pencil badges.',
  faceBg: PAPER,
  draw(mood, uid) {
    GF = 'g' + uid; H.ctx = 'draw';
    const ground = mood === 'celebrating' ? L(hatch([[80, 188], [126, 188]], { count: 8, len: 3, ang: 0, seed: 98, alpha: 0.3 })) : L(pencil([[60, 174], [100, 172], [146, 174]], { w: 1.3, seed: 99, alpha: 0.35, passes: 2 }));
    return `<defs>${grain(GF)}</defs>${ground}${bird(mood, uid)}${L(extras(mood))}`;
  },
  glyph(mood, uid) {
    GF = 'gg' + uid; H.ctx = 'glyph';
    return `<defs>${grain(GF)}</defs>${glyphArt(mood, uid)}`;
  },
  icon() {
    return iconArt();
  },
};
};
