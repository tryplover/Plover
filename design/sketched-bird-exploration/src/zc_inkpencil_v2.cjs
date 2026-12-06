const { GRAPH, pencil, hatch, arc, grain, washFilter, edgeFilter, wash } = require('./zc_inkpencil_lib.cjs');
const PAPER = '#F5EEE1';
const WHITE = '#FFFCF5';
const GREY = '#3F4247';
const OCHRE = '#D49A52';
const ROUGE = '#DE6B5C';
const SEAL = '#B8322A';
const BEAK = '#C98A3E';

let U = '';
const L = (s) => `<g filter="url(#gr${U})">${s}</g>`;
const W = (d, c, op, n = 1) => wash(d, c, op, 'w' + n + U);

const POSE = {
  idle: { tx: 0, ty: 0, rot: 0, sx: 1, sy: 1, wing: 0, eye: 'open', legs: 'stand' },
  working: { tx: 8, ty: 2, rot: 14, sx: 1.02, sy: 0.98, wing: -8, eye: 'focus', legs: 'step' },
  focus: { tx: 0, ty: 10, rot: 0, sx: 1.16, sy: 0.82, wing: -4, eye: 'half', legs: 'sit' },
  break: { tx: -4, ty: 0, rot: -14, sx: 1, sy: 1, wing: 6, eye: 'closed', legs: 'one' },
  nudging: { tx: 0, ty: -10, rot: -6, sx: 0.9, sy: 1.12, wing: 34, eye: 'wide', legs: 'tip', beak: 'open' },
  celebrating: { tx: 0, ty: -20, rot: -8, sx: 1.04, sy: 0.98, wing: 78, eye: 'happy', legs: 'fly', beak: 'open' },
};

function eye(kind, x, y, s = 1) {
  const e = {
    open: `<ellipse cx="${x}" cy="${y}" rx="${5.8 * s}" ry="${7 * s}" fill="${GRAPH}"/><circle cx="${x + 1.9 * s}" cy="${y - 2.5 * s}" r="${2.2 * s}" fill="#FFFFFF"/><circle cx="${x - 1.8 * s}" cy="${y + 3 * s}" r="${0.9 * s}" fill="#FFFFFF"/>`,
    wide: `<ellipse cx="${x}" cy="${y}" rx="${6.4 * s}" ry="${8 * s}" fill="${GRAPH}"/><circle cx="${x + 1.7 * s}" cy="${y - 2.2 * s}" r="${2 * s}" fill="#FFFFFF"/><circle cx="${x - 1.6 * s}" cy="${y + 2.4 * s}" r="${0.8 * s}" fill="#FFFFFF"/>`,
    focus: `<ellipse cx="${x + 0.6 * s}" cy="${y + 0.6 * s}" rx="${4.2 * s}" ry="${4.6 * s}" fill="${GRAPH}"/><circle cx="${x + 2 * s}" cy="${y - 1 * s}" r="${1.4 * s}" fill="#FFFFFF"/>` + pencil([[x - 6 * s, y - 5 * s], [x + 1 * s, y - 6 * s], [x + 7 * s, y - 3.5 * s]], { w: 2.4 * s, seed: 41, passes: 2, jit: 0.3 }),
    half: `<path d="M${x - 5 * s} ${y}q${5 * s} ${6.4 * s} ${10 * s} 0z" fill="${GRAPH}"/>` + pencil([[x - 6.5 * s, y - 0.5 * s], [x, y + 0.6 * s], [x + 6.5 * s, y - 0.5 * s]], { w: 3 * s, seed: 42, passes: 3, jit: 0.3 }),
    closed: pencil([[x - 6 * s, y - 1 * s], [x, y + 4 * s], [x + 6 * s, y - 1 * s]], { w: 3 * s, seed: 43, passes: 3, jit: 0.3 }),
    happy: pencil([[x - 6 * s, y + 3 * s], [x, y - 4 * s], [x + 6 * s, y + 3 * s]], { w: 3.2 * s, seed: 44, passes: 3, jit: 0.3 }),
  };
  return e[kind];
}

// ball: centre (100,112), r ~52. Face on the front-upper right.
const BALL = 'M100 60 C134 60 154 84 154 114 C154 144 130 164 100 164 C70 164 46 144 46 114 C46 84 66 60 100 60Z';
function ballLines() {
  return (
    pencil(arc(100, 112, 52, 51, 196, 300, 12), { w: 1.9, seed: 11, passes: 3, alpha: 0.7, jit: 1.4 }) +
    pencil(arc(101, 111, 53, 52, 284, 372, 12), { w: 2.3, seed: 12, passes: 3, alpha: 0.85, jit: 1.2 }) +
    pencil(arc(100.5, 113, 52.5, 51.5, 380, 470, 12), { w: 2.8, seed: 14, passes: 4, alpha: 0.9 }) +
    pencil(arc(99.5, 112, 52, 51, 474, 548, 10), { w: 1.8, seed: 13, passes: 2, alpha: 0.65, jit: 1.4 }) +
    `<g opacity="0.16">${pencil(arc(102, 110, 57, 56, 0, 360, 24), { w: 0.9, seed: 91, passes: 1, wob: 1.6, n: 80 })}${pencil([[40, 176], [100, 112], [128, 94]], { w: 0.8, seed: 92, passes: 1 })}</g>`
  );
}
function backHatch() {
  return hatch(arc(100, 112, 46, 45, 190, 290, 10), { count: 14, len: 12, ang: 30, seed: 31, alpha: 0.5 }) +
    hatch(arc(100, 112, 38, 37, 200, 270, 6), { count: 7, len: 8, ang: 34, seed: 32, alpha: 0.35 });
}
function beak(open) {
  return open
    ? `<path d="M150 92 L166 94 L151 100 L163 106 L149 106Z" fill="${BEAK}" opacity="0.55"/>` + pencil([[149, 92], [167, 94], [151, 100]], { w: 2, seed: 3, passes: 3, n: 12, tin: 0.1, tout: 0.2 }) + pencil([[151, 102], [163, 106], [149, 107]], { w: 1.8, seed: 4, passes: 2, n: 12, tin: 0.1, tout: 0.2 })
    : `<path d="M151 94 L166 101 L151 107Z" fill="${BEAK}" opacity="0.55"/>` + pencil([[151, 93], [167, 101], [151, 108]], { w: 2.2, seed: 3, passes: 3, tin: 0.1, tout: 0.15, n: 14 });
}
// wing: shoulder (104,108), tip trails back-down to (60,138)
const WING = 'M106 106 C96 104 78 114 60 138 C72 140 78 144 88 140 C100 140 110 132 114 120 C116 112 112 106 106 106Z';
function wing(rot) {
  return `<g class="wing" transform="rotate(${rot} 106 108)"><path d="${WING}" fill="${WHITE}"/>` +
    L(pencil([[112, 106], [96, 106], [78, 116], [60, 138]], { w: 2.4, seed: 23, passes: 3 }) +
      pencil([[60, 138], [70, 140], [76, 144], [88, 140], [100, 140], [110, 132], [114, 118]], { w: 1.8, seed: 24, passes: 2, alpha: 0.8, wob: 0.5 }) +
      pencil([[100, 116], [86, 126], [74, 134]], { w: 1.1, seed: 25, passes: 1, alpha: 0.5 })) +
    W('M114 100 C100 98 82 108 62 128 C72 136 84 142 98 136 C110 132 118 120 118 108Z', GREY, 0.5, 2) + `</g>`;
}
function legs(kind) {
  const leg = (x, y, len, ang, seed) => {
    const a = (ang * Math.PI) / 180, ex = x + Math.sin(a) * len, ey = y + Math.cos(a) * len;
    return pencil([[x, y], [ex, ey]], { w: 2.2, seed, passes: 2, n: 10, tin: 0.05 }) + pencil([[ex - 4, ey + 0.5], [ex + 6, ey + 1.5]], { w: 1.8, seed: seed + 1, passes: 2, n: 8 });
  };
  if (kind === 'stand') return leg(90, 160, 14, 2, 61) + leg(110, 160, 14, -4, 64);
  if (kind === 'step') return leg(90, 160, 15, 26, 61) + leg(110, 160, 14, -16, 64);
  if (kind === 'sit') return '';
  if (kind === 'one') return leg(100, 162, 14, 0, 61);
  if (kind === 'tip') return leg(92, 160, 18, 4, 61) + leg(108, 160, 18, -4, 64);
  return pencil([[92, 160], [88, 168], [92, 173]], { w: 1.8, seed: 61, passes: 2, n: 10 }) + pencil([[108, 160], [108, 168], [113, 172]], { w: 1.8, seed: 63, passes: 2, n: 10 });
}
function tail() {
  return `<path d="M54 102 C44 98 36 96 30 96 C34 104 32 112 30 118 C40 116 48 116 54 116Z" fill="${WHITE}"/>` +
    L(pencil([[54, 102], [42, 97], [30, 95]], { w: 1.9, seed: 16, passes: 3 }) + pencil([[52, 109], [40, 107], [28, 108]], { w: 1.4, seed: 17, passes: 2, alpha: 0.6 }) + pencil([[30, 118], [42, 116], [54, 116]], { w: 1.9, seed: 18, passes: 3 })) +
    W('M56 100 C46 96 36 94 28 96 C32 104 30 112 30 120 C40 118 48 118 56 116Z', GREY, 0.45, 2);
}
const seal = (x, y) => `<g transform="translate(${x} ${y}) rotate(-4)" filter="url(#se${U})"><rect width="15" height="15" rx="1" fill="${SEAL}" opacity="0.92"/>` +
  `<path d="M3 3.2h9M7.4 3.2v4.4M3.6 7.6h7.8M4.2 7.6v4.6M10.8 7.6v4.6M4.2 12.2h3M9 12.2h1.8M7.5 9.6v2.6" fill="none" stroke="${PAPER}" stroke-width="1.25" stroke-linecap="square"/></g>`;

function extras(mood) {
  if (mood === 'break') return L(pencil([[156, 34], [168, 34], [156, 46], [168, 46]], { w: 2.2, seed: 71, passes: 2, n: 16, tin: 0.05, tout: 0.1 }) + pencil([[174, 18], [182, 18], [174, 26], [182, 26]], { w: 1.7, seed: 72, passes: 2, n: 12 }));
  if (mood === 'nudging') return `<g filter="url(#se${U})"><path d="M174 22 L178 22 L174 50 L171 50Z" fill="${SEAL}"/><circle cx="172" cy="58" r="3.6" fill="${SEAL}"/></g>` + L(pencil([[158, 34], [164, 26]], { w: 1.6, seed: 74, passes: 2, n: 6 }) + pencil([[186, 42], [194, 37]], { w: 1.6, seed: 75, passes: 2, n: 6 }));
  if (mood === 'celebrating') return [[30, 40], [170, 28], [178, 92]].map(([x, y], i) => L(pencil([[x - 7, y], [x + 7, y]], { w: 2, seed: 80 + i, passes: 2, n: 6 }) + pencil([[x, y - 7], [x, y + 7]], { w: 2, seed: 84 + i, passes: 2, n: 6 })) + W(`M${x - 4} ${y}a4 4 0 1 0 8 0a4 4 0 1 0 -8 0Z`, ROUGE, 0.8, 3)).join('');
  if (mood === 'working') return L(pencil([[8, 100], [26, 104]], { w: 1.4, seed: 93, alpha: 0.5 }) + pencil([[4, 116], [22, 118]], { w: 1.4, seed: 94, alpha: 0.5 }));
  if (mood === 'focus') return W('M100 28 C150 28 182 64 180 112 C178 160 140 184 98 182 C52 180 20 150 22 108 C24 64 56 32 92 30 L94 40 C62 42 34 70 34 108 C34 146 62 170 98 170 C136 170 168 150 168 112 C168 70 140 40 100 40Z', GREY, 0.14, 1);
  return '';
}

function bird(mood) {
  const P = POSE[mood];
  const o = 'translate(100 164)';
  return `<g transform="translate(${P.tx} ${P.ty}) rotate(${P.rot} 100 164) ${o} scale(${P.sx} ${P.sy}) translate(-100 -164)">` +
    `<g class="legs">${L(legs(P.legs))}</g>` +
    `<g class="tail">${tail()}</g>` +
    `<g class="body"><path d="${BALL}" fill="${WHITE}"/>${L(backHatch() + ballLines())}` +
    W('M50 90 C60 66 84 54 108 56 C98 66 88 76 82 92 C76 108 66 122 50 124 C42 112 44 100 50 90Z', GREY, 0.42, 1) +
    W('M104 128 C118 120 140 118 152 128 C150 150 132 166 108 166 C98 158 96 138 104 128Z', OCHRE, 0.34, 3) +
    W('M128 114 a10 7.5 0 1 0 20 0 a10 7.5 0 1 0 -20 0Z', ROUGE, 0.45, 3) +
    `</g>` +
    `<g class="face">${L(beak(P.beak === 'open'))}${L(eye(P.eye, 128, 94))}</g>` +
    wing(P.wing) + `</g>`;
}

// ---------- 30px glyph ----------
const DISC = { idle: PAPER, working: '#E5EEDF', focus: '#DCE7DF', break: '#E0E6F0', nudging: '#F9DDD3', celebrating: '#F8E6B8' };
const BADGE = { focus: '#2F6B4C', break: '#4A5C9A', nudging: '#D2473A', celebrating: '#D99A1E' };
function badge(mood) {
  const c = BADGE[mood];
  if (!c) return '';
  const inner = {
    focus: `<circle cx="0" cy="0" r="7.5" fill="none" stroke="#fff" stroke-width="3.6"/><circle r="2.8" fill="#fff"/>`,
    break: `<path d="M-6 -6h12l-12 12h12" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>`,
    nudging: `<path d="M0 -9v10" stroke="#fff" stroke-width="5" stroke-linecap="round"/><circle cy="7" r="2.9" fill="#fff"/>`,
    celebrating: `<path d="M0 -10L2.9 -3.2L10 -3L4.4 1.6L6.2 9L0 4.8L-6.2 9L-4.4 1.6L-10 -3L-2.9 -3.2Z" fill="#fff"/>`,
  }[mood];
  return `<g transform="translate(81 19) rotate(-6)"><rect x="-17" y="-17" width="34" height="34" rx="6" fill="${c}" stroke="#fff" stroke-width="4"/>${inner}</g>`;
}
const GP = {
  idle: { rot: 0, sx: 1, sy: 1, dy: 0, eye: 'open' },
  working: { rot: 16, sx: 1, sy: 1, dy: 2, eye: 'focus' },
  focus: { rot: 0, sx: 1.14, sy: 0.82, dy: 6, eye: 'half' },
  break: { rot: -16, sx: 1, sy: 1, dy: 2, eye: 'closed' },
  nudging: { rot: -6, sx: 0.92, sy: 1.1, dy: -2, eye: 'wide', open: true },
  celebrating: { rot: -8, sx: 1.02, sy: 0.98, dy: -4, eye: 'happy', open: true, wingUp: true },
};
function glyphArt(mood) {
  const G = GP[mood];
  const B = 'M48 26 C66 26 78 40 78 58 C78 76 64 88 48 88 C31 88 18 76 18 58 C18 40 31 26 48 26Z';
  let s = `<circle cx="50" cy="50" r="50" fill="${DISC[mood]}"/>`;
  if (mood === 'working') s += `<circle cx="50" cy="50" r="45" fill="none" stroke="#4E9A68" stroke-opacity="0.22" stroke-width="7"/><circle cx="50" cy="50" r="45" fill="none" stroke="#3F8C5A" stroke-width="7" stroke-linecap="round" pathLength="100" stroke-dasharray="62 100" transform="rotate(-90 50 50)"/>`;
  if (mood === 'nudging') s += `<circle cx="50" cy="50" r="45.5" fill="none" stroke="#D2473A" stroke-width="7"/>`;
  s += `<g transform="translate(2 ${G.dy}) rotate(${G.rot} 48 88) translate(48 88) scale(${G.sx} ${G.sy}) translate(-48 -88)">`;
  s += pencil([[42, 86], [40, 94]], { w: 4, seed: 5, passes: 2, n: 6, color: '#1E1C1A', alpha: 1 }) + pencil([[54, 86], [55, 94]], { w: 4, seed: 6, passes: 2, n: 6, color: '#1E1C1A', alpha: 1 });
  if (G.wingUp) { const WU = 'M30 46 C22 34 14 20 4 14 C8 26 6 36 12 44 C18 50 26 52 32 52Z'; s += `<path d="${WU}" fill="${WHITE}"/>` + wash(WU, GREY, 0.9, 'gw2' + U) + pencil([[32, 48], [20, 30], [4, 14], [8, 32], [14, 46], [30, 54]], { w: 4.4, seed: 22, passes: 2, jit: 0.4, color: '#1E1C1A', alpha: 1 }); }
  s += `<path d="${B}" fill="${WHITE}"/>`;
  s += pencil(arc(48, 57, 30, 31, 150, 330, 14), { w: 6.4, seed: 11, passes: 2, jit: 0.5, color: '#1E1C1A', alpha: 1 }) +
    pencil(arc(48.5, 57.5, 30.5, 31, 310, 520, 14), { w: 7.2, seed: 12, passes: 2, jit: 0.5, color: '#1E1C1A', alpha: 1 });
  s += `<ellipse cx="62" cy="66" rx="7.5" ry="5.5" fill="${ROUGE}" opacity="0.6"/>`;
  s += G.open
    ? `<path d="M75 46 L92 44 L77 52 L90 59 L75 58Z" fill="${BEAK}"/><path d="M75 46 L92 44 L77 52 L90 59 L75 58" fill="none" stroke="#1E1C1A" stroke-width="3" stroke-linejoin="round"/>`
    : `<path d="M76 47 L93 54 L76 61Z" fill="${BEAK}" stroke="#1E1C1A" stroke-width="3" stroke-linejoin="round"/>`;
  s += eye(G.eye, 61, 50, 1.5);
  const WG = 'M48 58 C40 58 28 66 22 80 C34 84 44 82 50 74 C55 67 53 58 48 58Z';
  const wingG = `<path d="${WG}" fill="${WHITE}"/>` + wash(WG, GREY, 0.9, 'gw2' + U) + pencil([[50, 58], [36, 63], [22, 80], [40, 82], [51, 72]], { w: 4.4, seed: 21, passes: 2, jit: 0.4, color: '#1E1C1A', alpha: 1 });
  s += G.wingUp ? '' : wingG;
  s += `</g>`;
  return s + badge(mood);
}

const allDefs = () => `<defs>${grain('gr' + U)}${washFilter('w1' + U, { seed: 3, rim: 2.6, mottle: 0.7 })}${washFilter('w2' + U, { seed: 11, rim: 3, mottle: 0.7 })}${washFilter('w3' + U, { seed: 21, k: 0.7, mottle: 0.55, rim: 2.2 })}<filter id="se${U}" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="0.12" numOctaves="2" seed="9" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="1.6" result="d"/><feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" seed="4" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -2.2 0 0 0 1.9" result="m"/><feComposite in="d" in2="m" operator="in"/></filter>${washFilter('gw1' + U, { k: 0.35, seed: 4, rim: 1.2, mottle: 0.3, halo: 0.1 })}${washFilter('gw2' + U, { k: 0.3, seed: 8, rim: 1.4, mottle: 0.25, halo: 0 })}</defs>`;

module.exports = {
  name: 'ZC ink + pencil v2 — round study',
  idea: 'A sketchbook study: a round one-ball bird drawn in loose graphite (open arcs, several passes, hatching on the back), then a few transparent ink washes laid over it slightly out of register: grey for back and wing, ochre breast, rouge cheek. A small carved red seal signs the corner. The pill uses a bold dark line, one grey wash, disc tints and seal-square badges.',
  faceBg: PAPER,
  draw(mood, uid) {
    U = uid;
    const ground = mood === 'celebrating' ? '' : W('M56 172 C80 168 124 168 150 172 C124 176 80 176 56 172Z', GREY, 0.18, 1);
    return allDefs() + ground + extras(mood) + bird(mood) + seal(168, 168);
  },
  glyph(mood, uid) { U = uid; return allDefs() + glyphArt(mood); },
  icon() { U = 'ic'; return allDefs() + glyphArt('idle'); },
};
