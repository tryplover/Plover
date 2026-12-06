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
// Scribbled shading: a zigzag swept across a band, drawn as one loose pencil line.
function scribble(x0, y0, x1, y1, amp, count, o = {}) {
  const ang = Math.atan2(y1 - y0, x1 - x0);
  const nx = -Math.sin(ang), ny = Math.cos(ang);
  const r = rng((o.seed || 3) + 77);
  const pts = [];
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const side = i % 2 ? 1 : -1;
    const a = amp * (0.7 + r() * 0.5) * (o.fade ? 1 - t * 0.6 : 1);
    pts.push([x0 + (x1 - x0) * t + nx * a * side, y0 + (y1 - y0) * t + ny * a * side]);
  }
  return pencil(pts, { w: 1.1, passes: 2, jit: 0.5, alpha: 0.45, n: count * 6, tin: 0.05, tout: 0.1, wob: 0.3, ...o });
}
const grain = (id) =>
  `<filter id="${id}" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="5" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -3 0 0 0 2.1" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter>`;

const POSE = {
  idle: { body: 0, head: 0, wingF: 0, wingB: null, legs: 'stand', eye: 'open', y: 0 },
  working: { body: 14, head: 10, wingF: 6, wingB: null, legs: 'step', eye: 'focus', y: 4 },
  focus: { body: 4, head: 16, wingF: 10, wingB: null, legs: 'tuck', eye: 'half', y: 10, squash: 0.9 },
  break: { body: -10, head: -14, wingF: -38, wingB: null, legs: 'one', eye: 'closed', y: 2 },
  nudging: { body: -12, head: -16, wingF: -95, wingB: -70, legs: 'tip', eye: 'wide', y: -6 },
  celebrating: { body: 6, head: -6, wingF: -120, wingB: -100, legs: 'fly', eye: 'happy', y: -16 },
};

function eyeMark(kind, x, y, s = 1) {
  const e = {
    open: `<ellipse cx="${x}" cy="${y}" rx="${3.4 * s}" ry="${4 * s}" fill="${GRAPH}"/><circle cx="${x + 1.1 * s}" cy="${y - 1.4 * s}" r="${1.1 * s}" fill="${PAPER}"/>`,
    wide: `<ellipse cx="${x}" cy="${y}" rx="${4 * s}" ry="${4.8 * s}" fill="${GRAPH}"/><circle cx="${x + 1.3 * s}" cy="${y - 1.6 * s}" r="${1.4 * s}" fill="${PAPER}"/>`,
    focus: `<ellipse cx="${x}" cy="${y + 0.6 * s}" rx="${3.2 * s}" ry="${3.2 * s}" fill="${GRAPH}"/>` + pencil([[x - 6 * s, y - 5 * s], [x, y - 4 * s], [x + 5 * s, y - 2.5 * s]], { w: 2.4 * s, seed: 41, passes: 2 }),
    half: pencil([[x - 5 * s, y], [x, y + 1.5 * s], [x + 5 * s, y]], { w: 3 * s, seed: 42, passes: 3, jit: 0.3 }) + `<path d="M${x - 3 * s} ${y + 0.6 * s}q${3 * s} ${4 * s} ${6 * s} 0z" fill="${GRAPH}"/>`,
    closed: pencil([[x - 5 * s, y - 1 * s], [x, y + 3 * s], [x + 5 * s, y - 1 * s]], { w: 2.6 * s, seed: 43, passes: 3, jit: 0.3 }),
    happy: pencil([[x - 5 * s, y + 2 * s], [x, y - 3.5 * s], [x + 5 * s, y + 2 * s]], { w: 2.8 * s, seed: 44, passes: 3, jit: 0.3 }),
  };
  return e[kind];
}

// geometry, facing right; body pivot at (98,120)
function wingShape(seed, front) {
  // an open wing lifted up-back from the shoulder at (96,92); rotate() swings it
  const top = [[96, 92], [90, 70], [82, 50], [70, 34], [58, 30]];
  const under = [[58, 30], [62, 44], [56, 48], [66, 58], [60, 64], [74, 72], [70, 80], [88, 96]];
  const fill = `<path d="M96 92 C88 66 76 40 58 30 C62 44 56 48 64 58 C58 64 72 72 70 80 C78 88 84 94 96 92Z" fill="${PAPER}" opacity="${front ? 0.92 : 0.7}"/>`;
  const shade =
    scribble(64, 40, 80, 84, 4.5, 10, { seed: seed + 5, alpha: front ? 0.5 : 0.35 }) +
    scribble(60, 34, 72, 58, 3.5, 6, { seed: seed + 9, alpha: 0.45 });
  return (
    fill + shade +
    pencil(top, { w: 2.4, seed: seed + 1, passes: 3 }) +
    pencil(under, { w: 1.7, seed: seed + 2, passes: 2, alpha: 0.75, wob: 0.6 })
  );
}
function foldedWing(seed) {
  const top = [[104, 92], [92, 96], [76, 108], [58, 126]];
  const under = [[58, 126], [72, 124], [70, 128], [84, 124], [96, 118], [106, 104]];
  const fill = `<path d="M104 92 C88 98 70 114 58 126 C76 126 92 122 106 104Z" fill="${PAPER}" opacity="0.92"/>`;
  return (
    fill +
    scribble(70, 116, 98, 102, 4, 9, { seed: seed + 4, alpha: 0.45 }) +
    pencil(top, { w: 2.4, seed: seed + 1, passes: 3 }) +
    pencil(under, { w: 1.6, seed: seed + 2, passes: 2, alpha: 0.7 })
  );
}

function legs(kind) {
  const leg = (x, y, len, ang, seed) => {
    const a = (ang * Math.PI) / 180;
    const ex = x + Math.sin(a) * len, ey = y + Math.cos(a) * len;
    return (
      pencil([[x, y], [ex, ey]], { w: 1.8, seed, passes: 2, n: 10, tin: 0.05 }) +
      pencil([[ex - 4, ey + 1], [ex + 5, ey + 1.5]], { w: 1.5, seed: seed + 1, passes: 2, n: 8 }) +
      pencil([[ex, ey], [ex + 3, ey + 4]], { w: 1.2, seed: seed + 2, passes: 1, n: 6 })
    );
  };
  if (kind === 'stand') return leg(92, 150, 22, 0, 61) + leg(106, 150, 22, -4, 64);
  if (kind === 'step') return leg(92, 150, 22, 16, 61) + leg(106, 150, 20, -14, 64);
  if (kind === 'tuck') return leg(94, 152, 14, 0, 61) + leg(106, 152, 14, 0, 64);
  if (kind === 'one') return leg(98, 150, 22, 0, 61) + pencil([[106, 148], [112, 140], [108, 136]], { w: 1.5, seed: 66, passes: 2, n: 10 });
  if (kind === 'tip') return leg(92, 150, 26, 4, 61) + leg(106, 150, 26, -4, 64);
  return pencil([[94, 148], [90, 162], [94, 168]], { w: 1.6, seed: 61, passes: 2, n: 10 }) + pencil([[104, 148], [102, 160], [107, 166]], { w: 1.6, seed: 63, passes: 2, n: 10 });
}

function bird(mood, uid) {
  const P = POSE[mood];
  const clip = 'k' + uid;
  const bodyOutline = 'M70 134 C60 118 66 96 84 86 C100 78 122 86 132 98 C140 112 136 140 116 150 C98 158 80 150 70 134Z';
  const construct = `<g opacity="0.16">${pencil([[64, 120], [70, 96], [96, 82], [126, 92], [138, 120], [122, 150], [92, 156], [68, 140], [64, 118]], { w: 1, seed: 91, passes: 1, wob: 2 })}${pencil([[104, 60], [118, 46], [140, 50], [150, 70], [138, 88], [116, 90], [104, 74], [106, 56]], { w: 1, seed: 92, passes: 1, wob: 2 })}</g>`;
  const tail = pencil([[72, 132], [54, 140], [34, 150]], { w: 2.2, seed: 21 }) + pencil([[34, 150], [42, 154], [36, 160], [60, 150], [76, 142]], { w: 1.6, seed: 22, passes: 2, alpha: 0.7 }) + scribble(42, 152, 66, 142, 2.5, 5, { seed: 23 });
  const body =
    `<path d="${bodyOutline}" fill="${PAPER}" opacity="0.85"/>` +
    `<clipPath id="${clip}"><path d="${bodyOutline}"/></clipPath>` +
    `<g clip-path="url(#${clip})">${scribble(76, 146, 124, 154, 6, 16, { seed: 31, alpha: 0.42 })}${scribble(66, 128, 84, 150, 5, 8, { seed: 33, alpha: 0.38 })}</g>` +
    pencil([[134, 96], [140, 116], [132, 140], [112, 154], [88, 152], [72, 138]], { w: 2.6, seed: 11, passes: 4 }) +
    pencil([[96, 84], [84, 90], [72, 104], [68, 124]], { w: 1.8, seed: 12, passes: 2, alpha: 0.7 });
  const head = `<g transform="rotate(${P.head} 124 92)">` +
    `<path d="M104 76 C102 56 118 46 132 48 C148 50 154 66 148 80 C142 92 120 96 108 88Z" fill="${PAPER}"/>` +
    pencil([[106, 82], [104, 64], [114, 50], [132, 46], [146, 54], [150, 68]], { w: 2.6, seed: 1, passes: 4 }) +
    pencil([[150, 76], [146, 88], [134, 96]], { w: 2.2, seed: 2, passes: 3 }) +
    scribble(108, 56, 124, 50, 3, 6, { seed: 5, alpha: 0.35 }) +
    `<g opacity="0.75">${scribble(130, 80, 140, 78, 2.6, 6, { seed: 6, color: ACCENT, alpha: 0.9, w: 1.6 })}</g>` +
    pencil([[148, 66], [160, 71], [149, 76]], { w: 1.9, seed: 3, passes: 3, tin: 0.1, tout: 0.1, n: 14 }) +
    pencil([[150, 71], [157, 71.5]], { w: 1, seed: 4, passes: 1, n: 4 }) +
    eyeMark(P.eye, 136, 66) +
    `</g>`;
  const wingB = P.wingB === null ? '' : `<g transform="rotate(${P.wingB + 20} 96 92) translate(8 -2)" opacity="0.75">${wingShape(200, false)}</g>`;
  const wingF = P.wingF > -20 ? `<g transform="rotate(${P.wingF} 104 92)">${foldedWing(300)}</g>` : `<g transform="rotate(${P.wingF + 100} 96 92)">${wingShape(100, true)}</g>`;
  const sq = P.squash ? `translate(0 ${(1 - P.squash) * 150}) scale(1 ${P.squash})` : '';
  return `<g transform="translate(0 ${P.y}) rotate(${P.body} 100 140) ${sq}">${construct}${wingB}${tail}${legs(P.legs)}${body}${head}${wingF}</g>`;
}

function extras(mood) {
  if (mood === 'break') return pencil([[158, 34], [170, 34], [158, 46], [170, 46]], { w: 2, seed: 71, passes: 2, n: 16, tin: 0.05, tout: 0.1 }) + pencil([[176, 18], [184, 18], [176, 26], [184, 26]], { w: 1.6, seed: 72, passes: 2, n: 12 });
  if (mood === 'nudging')
    return pencil([[170, 30], [168, 52]], { w: 3.4, seed: 73, passes: 3, n: 10 }) + `<circle cx="167.5" cy="61" r="2.6" fill="${GRAPH}" opacity="0.85"/>` + pencil([[150, 40], [158, 30]], { w: 1.4, seed: 74, passes: 2, n: 6 }) + pencil([[182, 46], [190, 42]], { w: 1.4, seed: 75, passes: 2, n: 6 });
  if (mood === 'celebrating')
    return [[34, 40], [166, 28], [176, 70]].map(([x, y], i) => pencil([[x - 7, y], [x + 7, y]], { w: 1.8, seed: 80 + i, passes: 2, n: 6 }) + pencil([[x, y - 7], [x, y + 7]], { w: 1.8, seed: 84 + i, passes: 2, n: 6 }) + `<circle cx="${x}" cy="${y}" r="2.2" fill="${ACCENT}" opacity="0.8"/>`).join('') + pencil([[60, 176], [80, 174]], { w: 1.2, seed: 90, alpha: 0.4 }) + pencil([[112, 178], [140, 176]], { w: 1.2, seed: 91, alpha: 0.4 });
  if (mood === 'working') return pencil([[150, 140], [168, 138]], { w: 1.2, seed: 92, alpha: 0.5 }) + pencil([[30, 120], [46, 122]], { w: 1.2, seed: 93, alpha: 0.4 }) + pencil([[26, 132], [40, 133]], { w: 1.2, seed: 94, alpha: 0.4 });
  return '';
}

module.exports = {
  name: 'XA pencil v1 — graphite gesture sketch',
  idea: 'Every line is 2-4 thin tapered graphite passes with offsets and trimmed ends; shading is zigzag scribble, not fills; one coral dab on the cheek. Moods by posture and wings.',
  faceBg: PAPER,
  draw(mood, uid) {
    const g = 'g' + uid;
    const ground = mood === 'celebrating' ? '' : scribble(70, 174, 134, 174, 1.4, 14, { seed: 99, alpha: 0.25 });
    return `<defs>${grain(g)}</defs><g filter="url(#${g})">${ground}${bird(mood, uid)}${extras(mood)}</g>`;
  },
  glyph(mood, uid) {
    return `<circle cx="50" cy="50" r="50" fill="${PAPER}"/><g transform="translate(-62 -24) scale(0.9)">${bird(mood, uid)}</g>`;
  },
};
