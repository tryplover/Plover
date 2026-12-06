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

const POSE = {
  idle: { body: 0, head: 0, wing: 'fold', wingA: 0, back: null, legs: 'stand', eye: 'open', y: 0 },
  working: { body: 16, head: 14, wing: 'fold', wingA: -4, back: null, legs: 'step', eye: 'focus', y: 6 },
  focus: { body: 8, head: 22, wing: 'fold', wingA: 6, back: null, legs: 'tuck', eye: 'half', y: 14, squash: 0.88 },
  break: { body: -14, head: -18, wing: 'open', wingA: 70, back: null, legs: 'one', eye: 'closed', y: 4 },
  nudging: { body: -16, head: -20, wing: 'open', wingA: 8, back: -18, legs: 'tip', eye: 'wide', y: -8 },
  celebrating: { body: 4, head: -10, wing: 'open', wingA: -6, back: -30, legs: 'fly', eye: 'happy', y: -16 },
};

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

// Folded wing lying along the side; shoulder at (104,96).
function foldedWing(uid) {
  const c = 'fw' + uid;
  const outline = 'M106 94 C92 98 72 118 50 146 C62 144 68 146 80 138 C90 138 100 128 110 112 C114 104 112 96 106 94Z';
  return (
    `<path d="${outline}" fill="#FFFCF6"/>` +
    `<clipPath id="${c}"><path d="${outline}"/></clipPath>` +
    `<g clip-path="url(#${c})">${hatch([[96, 104], [80, 118], [62, 136]], { count: 11, len: 12, ang: 70, seed: 21, alpha: 0.55 })}${hatch([[70, 136], [60, 142]], { count: 4, len: 8, ang: 60, seed: 22, alpha: 0.6 })}</g>` +
    pencil([[110, 96], [94, 98], [74, 116], [50, 146]], { w: 2.4, seed: 23, passes: 3 }) +
    pencil([[50, 146], [62, 143], [68, 146], [80, 138], [90, 137], [100, 128], [110, 112]], { w: 1.7, seed: 24, passes: 2, alpha: 0.75, wob: 0.5 }) +
    pencil([[96, 112], [80, 124], [70, 134]], { w: 1.1, seed: 25, passes: 1, alpha: 0.55 })
  );
}
// Open wing raised from the shoulder at (100,96): leading edge plus scalloped feather lobes.
function openWing(uid, front, seed) {
  const c = 'ow' + uid + seed;
  const outline = 'M100 98 C98 70 86 42 64 20 C66 30 58 34 64 44 C56 48 64 58 58 62 C64 70 64 76 72 80 C76 90 86 100 100 98Z';
  return (
    `<path d="${outline}" fill="#FFFCF6" opacity="${front ? 1 : 0.85}"/>` +
    `<clipPath id="${c}"><path d="${outline}"/></clipPath>` +
    `<g clip-path="url(#${c})">${hatch([[64, 26], [62, 46], [64, 66], [74, 82]], { count: 12, len: 11, ang: 10, seed: seed + 1, alpha: front ? 0.5 : 0.4 })}${hatch([[88, 60], [92, 80]], { count: 4, len: 7, ang: 200, seed: seed + 2, alpha: 0.3 })}</g>` +
    pencil([[100, 98], [98, 72], [88, 46], [64, 20]], { w: 2.5, seed: seed + 3, passes: 3 }) +
    pencil([[64, 20], [67, 30], [60, 35], [64, 44], [57, 49], [63, 58], [58, 63], [66, 72], [72, 80], [84, 94], [96, 98]], { w: 1.7, seed: seed + 4, passes: 2, alpha: 0.8, wob: 0.4, n: 60 }) +
    pencil([[90, 84], [80, 60], [72, 40]], { w: 1, seed: seed + 5, passes: 1, alpha: 0.45 })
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
  if (kind === 'stand') return leg(96, 150, 20, 2, 61) + leg(110, 148, 21, -4, 64);
  if (kind === 'step') return leg(96, 150, 21, 22, 61) + leg(110, 148, 20, -16, 64);
  if (kind === 'tuck') return leg(98, 152, 10, 0, 61) + leg(110, 150, 10, 0, 64);
  if (kind === 'one') return leg(102, 150, 22, 0, 61) + pencil([[110, 148], [116, 140], [111, 136]], { w: 1.6, seed: 66, passes: 2, n: 10 });
  if (kind === 'tip') return leg(96, 150, 26, 6, 61) + leg(110, 148, 26, -4, 64);
  return pencil([[98, 150], [94, 162], [98, 168]], { w: 1.7, seed: 61, passes: 2, n: 10 }) + pencil([[108, 148], [107, 160], [112, 165]], { w: 1.7, seed: 63, passes: 2, n: 10 });
}

const SIL = 'M44 152 C64 128 80 104 92 82 C94 56 108 44 126 44 C146 44 156 60 154 78 C152 90 146 96 142 100 C146 120 136 142 116 152 C96 158 72 156 44 152Z';

function bird(mood, uid) {
  const P = POSE[mood];
  const cb = 'b' + uid;
  const construct = `<g opacity="0.13">${pencil([[60, 132], [74, 102], [104, 88], [134, 102], [138, 132], [114, 154], [80, 154], [62, 138], [60, 128]], { w: 0.9, seed: 91, passes: 1, wob: 1.5, n: 60 })}${pencil([[98, 76], [104, 52], [126, 42], [150, 52], [156, 76], [140, 96], [114, 98], [100, 84], [98, 72]], { w: 0.9, seed: 92, passes: 1, wob: 1.5, n: 60 })}${pencil([[30, 164], [60, 138], [92, 108], [126, 68]], { w: 0.8, seed: 93, passes: 1, wob: 0.5 })}</g>`;
  const fill = `<path d="${SIL}" fill="#FFFCF6"/>`;
  const shade =
    `<clipPath id="${cb}"><path d="${SIL}"/></clipPath><g clip-path="url(#${cb})">` +
    hatch([[70, 150], [96, 154], [118, 148], [134, 132]], { count: 16, len: 13, ang: -60, seed: 31, alpha: 0.5 }) +
    hatch([[82, 146], [104, 148], [122, 140]], { count: 9, len: 8, ang: -55, seed: 32, alpha: 0.4 }) +
    hatch([[100, 62], [108, 50], [122, 45]], { count: 7, len: 8, ang: 60, seed: 33, alpha: 0.35 }) +
    `</g>`;
  const lines =
    pencil([[124, 44], [106, 50], [96, 66], [92, 84], [80, 106], [62, 130], [42, 152]], { w: 2.2, seed: 11, passes: 3, alpha: 0.75 }) +
    pencil([[118, 45], [138, 44], [152, 56], [155, 74], [150, 88], [142, 98]], { w: 2.4, seed: 12, passes: 3 }) +
    pencil([[146, 94], [142, 118], [130, 142], [110, 154], [86, 155], [64, 154]], { w: 2.8, seed: 13, passes: 4 }) +
    pencil([[64, 154], [44, 153], [30, 160]], { w: 2, seed: 14, passes: 2 }) +
    pencil([[42, 152], [32, 154], [30, 160]], { w: 1.4, seed: 15, passes: 2, alpha: 0.7 }) +
    pencil([[50, 150], [36, 158]], { w: 1, seed: 16, passes: 1, alpha: 0.5 });
  const face =
    `<g opacity="0.7">${hatch([[132, 80], [142, 80]], { count: 5, len: 6, ang: -65, seed: 34, color: ACCENT, alpha: 1, w: 1.8 })}</g>` +
    pencil([[152, 62], [165, 67], [152, 72]], { w: 2, seed: 3, passes: 3, tin: 0.1, tout: 0.15, n: 14 }) +
    `<path d="M152 63 L163 67 L152 71Z" fill="${ACCENT}" opacity="0.35"/>` +
    eyeMark(P.eye, 138, 64);
  const wingBack = P.back === null ? '' : `<g transform="rotate(${P.back} 100 96) translate(10 -4)" opacity="0.8">${openWing(uid, false, 400)}</g>`;
  const wing = P.wing === 'fold' ? `<g transform="rotate(${P.wingA} 106 96)">${foldedWing(uid)}</g>` : `<g transform="rotate(${P.wingA} 100 98)">${openWing(uid, true, 500)}</g>`;
  const sq = P.squash ? `translate(0 ${(1 - P.squash) * 156}) scale(1 ${P.squash})` : '';
  // head = top-right of the silhouette; tilt it by rotating the face marks around the neck
  return `<g transform="translate(0 ${P.y}) rotate(${P.body} 100 150) ${sq}">${construct}${wingBack}${legs(P.legs)}${fill}${shade}${lines}<g transform="rotate(${P.head} 128 96)">${face}</g>${wing}</g>`;
}

function extras(mood) {
  if (mood === 'break') return pencil([[156, 30], [168, 30], [156, 42], [168, 42]], { w: 2.2, seed: 71, passes: 2, n: 16, tin: 0.05, tout: 0.1 }) + pencil([[174, 14], [182, 14], [174, 22], [182, 22]], { w: 1.7, seed: 72, passes: 2, n: 12 });
  if (mood === 'nudging')
    return pencil([[172, 22], [169, 48]], { w: 4, seed: 73, passes: 3, n: 10, tin: 0.05, tout: 0.6 }) + `<circle cx="168.5" cy="57" r="3" fill="${GRAPH}" opacity="0.85"/>` + pencil([[152, 34], [160, 24]], { w: 1.6, seed: 74, passes: 2, n: 6 }) + pencil([[184, 40], [192, 34]], { w: 1.6, seed: 75, passes: 2, n: 6 });
  if (mood === 'celebrating')
    return [[30, 50], [168, 24], [180, 70]].map(([x, y], i) => pencil([[x - 7, y], [x + 7, y]], { w: 2, seed: 80 + i, passes: 2, n: 6 }) + pencil([[x, y - 7], [x, y + 7]], { w: 2, seed: 84 + i, passes: 2, n: 6 }) + `<circle cx="${x}" cy="${y}" r="2.4" fill="${ACCENT}" opacity="0.85"/>`).join('') + pencil([[150, 120], [166, 112]], { w: 1.2, seed: 95, alpha: 0.4 }) + pencil([[150, 132], [170, 128]], { w: 1.2, seed: 96, alpha: 0.4 });
  if (mood === 'working') return pencil([[22, 120], [40, 124]], { w: 1.3, seed: 93, alpha: 0.4 }) + pencil([[18, 134], [34, 136]], { w: 1.3, seed: 94, alpha: 0.4 });
  return '';
}

// 30px face: a bold head-and-shoulder study, three heavy strokes, eye, beak, coral dab.
const GLY = {
  idle: { rot: 0, eye: 'open', wing: 0 },
  working: { rot: 14, eye: 'focus', wing: 0 },
  focus: { rot: 24, eye: 'half', wing: 0, hood: true },
  break: { rot: -16, eye: 'closed', wing: 0, z: true },
  nudging: { rot: -18, eye: 'wide', wing: 1, bang: true },
  celebrating: { rot: -8, eye: 'happy', wing: 2 },
};
function glyph(mood, uid) {
  const G = GLY[mood];
  const c = 'gc' + uid;
  const head = 'M24 74 C16 46 30 22 54 20 C76 18 90 36 86 58 C84 70 78 78 72 84 L24 100Z';
  let s = `<circle cx="50" cy="50" r="50" fill="${PAPER}"/><clipPath id="${c}"><circle cx="50" cy="50" r="50"/></clipPath><g clip-path="url(#${c})">`;
  if (G.wing) s += `<g transform="rotate(${G.wing === 2 ? -10 : 8} 30 80)"><path d="M30 86 C20 64 12 46 2 34 C6 50 2 60 10 70 C10 80 18 88 30 92Z" fill="#FFFCF6"/>${pencil([[30, 86], [18, 62], [2, 34]], { w: 5, seed: 7, passes: 2 })}${hatch([[8, 48], [12, 72]], { count: 4, len: 8, ang: 15, seed: 8, w: 2.4, alpha: 0.6 })}</g>`;
  s += `<g transform="rotate(${G.rot} 50 90)">`;
  s += `<path d="${head}" fill="#FFFCF6"/>`;
  s += hatch([[30, 40], [40, 26], [56, 22]], { count: 5, len: 10, ang: 60, seed: 9, w: 2.4, alpha: G.hood ? 0.75 : 0.45 });
  if (G.hood) s += hatch([[30, 50], [44, 36], [64, 30], [78, 36]], { count: 8, len: 12, ang: 70, seed: 10, w: 2.4, alpha: 0.5 });
  s += pencil([[24, 80], [20, 52], [32, 28], [54, 20], [76, 24], [88, 44], [86, 62], [76, 78]], { w: 6, seed: 11, passes: 3, jit: 0.8, wob: 0.6, n: 50 });
  s += pencil([[76, 78], [70, 94], [62, 110]], { w: 5, seed: 12, passes: 2, jit: 0.6 });
  s += `<g opacity="0.85">${hatch([[60, 64], [72, 62]], { count: 4, len: 8, ang: -65, seed: 13, color: ACCENT, w: 3.6, alpha: 1 })}</g>`;
  s += `<path d="M84 42 L97 47 L84 53Z" fill="${ACCENT}" opacity="0.45"/>` + pencil([[84, 41], [98, 47], [84, 54]], { w: 3.6, seed: 14, passes: 2, tin: 0.1, tout: 0.1, n: 12 });
  s += eyeMark(G.eye, 66, 44, 1.9);
  s += `</g>`;
  if (G.z) s += pencil([[74, 8], [86, 8], [74, 20], [86, 20]], { w: 3.6, seed: 15, passes: 2, n: 14, tin: 0.05, tout: 0.1 });
  if (G.bang) s += pencil([[90, 6], [88, 26]], { w: 6, seed: 16, passes: 2, n: 8, tout: 0.6 }) + `<circle cx="87.5" cy="34" r="3.6" fill="${GRAPH}"/>`;
  if (mood === 'celebrating') s += `<circle cx="84" cy="14" r="4" fill="${ACCENT}"/>` + pencil([[76, 14], [92, 14]], { w: 3, seed: 17, passes: 1, n: 4 }) + pencil([[84, 6], [84, 22]], { w: 3, seed: 18, passes: 1, n: 4 });
  s += `</g>`;
  return s;
}

module.exports = {
  name: 'XA pencil v2 — graphite gesture sketch',
  idea: 'Lines are stacks of thin tapered graphite passes; shading is planted parallel hatching that follows the form; one coral accent (cheek, beak wash). One long back stroke runs crown-to-tail so the bird reads as a single gesture. Moods by posture and wings; the pill is a bold head study.',
  faceBg: PAPER,
  draw(mood, uid) {
    const g = 'g' + uid;
    const ground = mood === 'celebrating' ? hatch([[78, 186], [124, 186]], { count: 8, len: 3, ang: 0, seed: 98, alpha: 0.25 }) : pencil([[64, 174], [100, 172], [140, 174]], { w: 1.2, seed: 99, alpha: 0.35, passes: 2 });
    return `<defs>${grain(g)}</defs><g filter="url(#${g})">${ground}${bird(mood, uid)}${extras(mood)}</g>`;
  },
  glyph(mood, uid) {
    const g = 'gg' + uid;
    return `<defs>${grain(g)}</defs><g filter="url(#${g})">${glyph(mood, uid)}</g>`;
  },
};
