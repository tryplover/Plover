// Risograph / linocut bird. Three spot inks printed off-register with multiply overprint.
const PAPER = '#F7F1E3';
const BLUE = '#2F4A8A'; // key block (riso federal blue)
const PINK = '#FF48B0'; // fluorescent pink
const ORANGE = '#FF7A2F'; // warm orange

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
const gauss = (x, m, s) => Math.exp(-((x - m) ** 2) / (2 * s * s));
const angDiff = (a, b) => ((((a - b) % 360) + 540) % 360) - 180;

function contour(cx, cy, rf, step, jit, seed) {
  const r = rng(seed);
  const pts = [];
  for (let t = 0; t < 360; t += step) {
    const rad = (t * Math.PI) / 180;
    const R = rf(t) + (r() - 0.5) * jit;
    pts.push([cx + R * Math.cos(rad), cy + R * Math.sin(rad), t]);
  }
  return pts;
}
const poly = (pts) => 'M' + pts.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'Z';

// uneven carved ring between rf(t) and rf(t)-w(t)
function ring(cx, cy, rf, wmin, wmax, seed, step = 5) {
  const r = rng(seed + 99);
  const ws = [];
  for (let t = 0; t < 360; t += step) ws.push(wmin + (wmax - wmin) * (0.5 + 0.5 * Math.sin(t / 23 + seed)) * (0.6 + 0.4 * r()));
  let i = 0;
  const outer = contour(cx, cy, rf, step, 1.6, seed);
  i = 0;
  const inner = contour(cx, cy, (t) => rf(t) - ws[i++], step, 1.2, seed + 7).reverse();
  return `<path d="${poly(outer)} ${poly(inner)}" fill-rule="evenodd"/>`;
}

const defs = (u, fine = 1) => `
<filter id="gr${u}" x="-5%" y="-5%" width="110%" height="110%">
 <feTurbulence type="fractalNoise" baseFrequency="${0.9 * fine}" numOctaves="1" seed="7" result="n"/>
 <feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 14 0 0 0 -8.6" result="h"/>
 <feTurbulence type="fractalNoise" baseFrequency="0.07" numOctaves="2" seed="3" result="w"/>
 <feDisplacementMap in="SourceGraphic" in2="w" scale="3" result="d"/>
 <feComposite in="d" in2="h" operator="out"/>
</filter>
<filter id="cut${u}" x="-5%" y="-5%" width="110%" height="110%">
 <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="1" seed="2" result="n"/>
 <feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 16 0 0 0 -11.2" result="h"/>
 <feComposite in="SourceGraphic" in2="h" operator="out"/>
</filter>
<pattern id="ht${u}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(28)"><circle cx="2.5" cy="2.5" r="1.5" fill="${BLUE}"/></pattern>
<pattern id="hp${u}" width="4.5" height="4.5" patternUnits="userSpaceOnUse" patternTransform="rotate(-15)"><circle cx="2.2" cy="2.2" r="1.3" fill="${PINK}"/></pattern>`;

const mul = (inner, dx, dy, u, extra = '') =>
  `<g style="mix-blend-mode:multiply" transform="translate(${dx} ${dy})" filter="url(#gr${u})" ${extra}>${inner}</g>`;

// ---- full body (viewBox 200) ----
const CX = 98, CY = 116;
const bodyR = (t) => {
  const a = 60, b = 52;
  const rad = (t * Math.PI) / 180;
  const base = (a * b) / Math.sqrt((b * Math.cos(rad)) ** 2 + (a * Math.sin(rad)) ** 2);
  return base + 9 * gauss(angDiff(t, 300), 0, 30) - 4 * gauss(angDiff(t, 90), 0, 30);
};

function eyes(mood, x, y, s) {
  const k = BLUE;
  if (mood === 'break') return `<path d="M${x - 7 * s} ${y}q${7 * s} ${7 * s} ${14 * s} 0" fill="none" stroke="${k}" stroke-width="${4.5 * s}" stroke-linecap="round"/>`;
  if (mood === 'celebrating') return `<path d="M${x - 7 * s} ${y + 3 * s}q${7 * s} ${-10 * s} ${14 * s} 0" fill="none" stroke="${k}" stroke-width="${4.5 * s}" stroke-linecap="round"/>`;
  if (mood === 'focus') return `<path d="M${x - 8 * s} ${y - 1 * s}l${16 * s} ${-2 * s}l${-2 * s} ${6 * s}q${-7 * s} ${3 * s} ${-12 * s} ${-1 * s}z" fill="${k}"/>`;
  if (mood === 'working') return `<path d="M${x - 6.5 * s} ${y - 3 * s}l${13 * s} ${-1.5 * s}v${4 * s}a${6.5 * s} ${6.5 * s} 0 0 1 ${-13 * s} 0z" fill="${k}"/><circle cx="${x + 2.5 * s}" cy="${y + 0.5 * s}" r="${1.6 * s}" fill="${PAPER}"/>`;
  const r = mood === 'nudging' ? 8.5 : 7;
  return `<ellipse cx="${x}" cy="${y}" rx="${r * s * 0.85}" ry="${r * s}" fill="${k}"/><circle cx="${x + 2 * s}" cy="${y - 3 * s}" r="${2.2 * s}" fill="${PAPER}"/>`;
}

function draw(mood, u) {
  const body = poly(contour(CX, CY, bodyR, 5, 1.4, 11));
  const capClip = `<clipPath id="cap${u}"><path d="M0 0H200V82L170 86Q150 70 124 76Q98 84 76 100Q52 116 10 116Z"/></clipPath>`;
  const wingD = 'M56 104Q84 88 118 110Q104 138 70 134Q50 126 56 104Z';
  const tailD = 'M46 98L10 86L18 108L44 122Z';
  const beak = 'M152 84L176 92L152 100Z';
  const lean = { working: 'rotate(9 100 175)', focus: 'translate(0 6) rotate(4 100 175)', break: 'translate(0 14)', nudging: 'rotate(-6 100 175) translate(0 -6)', celebrating: 'translate(0 -16) rotate(-4 100 175)', idle: '' }[mood];
  const wingRot = { celebrating: 'rotate(-48 62 106)', nudging: 'rotate(-18 62 106)', working: 'rotate(6 62 106)' }[mood] || '';
  const legs = mood === 'break' ? '' : mood === 'celebrating'
    ? `<path d="M88 164l-6 14M110 164l8 12" stroke="${BLUE}" stroke-width="5" stroke-linecap="round" fill="none"/>`
    : `<path d="M88 164v18h-8M90 182h6M110 164v18h-6M112 182h7" stroke="${BLUE}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;

  // colour separations
  const orange =
    `<g clip-path="url(#cap${u})"><path d="${body}" fill="${ORANGE}"/></g>` +
    `<path d="${tailD}" fill="${ORANGE}"/>`;
  const pink =
    `<circle cx="138" cy="110" r="9" fill="${PINK}"/>` +
    `<path d="${beak}" fill="${PINK}"/>` +
    `<path d="M60 150Q98 176 140 146Q120 168 96 168Q72 166 60 150Z" fill="url(#hp${u})"/>`;
  const wingBlue = `<g transform="${wingRot}"><path d="${wingD}" fill="url(#ht${u})"/></g>`;

  // props
  let props = '';
  if (mood === 'break') props = `<g fill="none" stroke="${BLUE}" stroke-width="5" stroke-linejoin="miter" stroke-linecap="square"><path d="M150 22h16l-16 18h16"/><path d="M176 8h9l-9 10h9" stroke-width="3.5"/></g>`;
  if (mood === 'nudging') props = mul(`<path d="M168 12l12 2-5 34-8-1z" fill="${PINK}"/><circle cx="170" cy="58" r="5" fill="${PINK}"/>`, 0, 0, u) + `<path d="M166 10l12 2-5 34-8-1z" fill="none" stroke="${BLUE}" stroke-width="2.5"/><circle cx="168" cy="56" r="5" fill="none" stroke="${BLUE}" stroke-width="2.5"/>`;
  if (mood === 'focus') props = mul(`<circle cx="100" cy="112" r="88" fill="none" stroke="${PINK}" stroke-width="5"/><circle cx="100" cy="112" r="76" fill="none" stroke="${PINK}" stroke-width="3"/>`, 3, -2, u);
  if (mood === 'working') props = `<path d="M14 132h-10M18 146h-14M22 120h-6" stroke="${BLUE}" stroke-width="4" stroke-linecap="square"/>`;
  if (mood === 'celebrating') {
    const st = (x, y, r, c) => `<path d="M${x} ${y - r}L${x + r * 0.28} ${y - r * 0.28}L${x + r} ${y}L${x + r * 0.28} ${y + r * 0.28}L${x} ${y + r}L${x - r * 0.28} ${y + r * 0.28}L${x - r} ${y}L${x - r * 0.28} ${y - r * 0.28}Z" fill="${c}"/>`;
    props = mul(st(30, 40, 16, PINK) + st(172, 30, 12, ORANGE) + `<rect x="150" y="56" width="8" height="5" fill="${PINK}" transform="rotate(30 154 58)"/><rect x="40" y="76" width="8" height="5" fill="${ORANGE}" transform="rotate(-20 44 78)"/>`, 3, 2, u) +
      `<g fill="none" stroke="${BLUE}" stroke-width="2.5">${st(28, 38, 16, 'none')}${st(170, 28, 12, 'none')}</g>`;
  }

  return `<defs>${defs(u)}${capClip}</defs><g style="isolation:isolate">
  ${mul(`<ellipse cx="100" cy="186" rx="52" ry="7" fill="url(#ht${u})"/>`, 0, 0, u)}
  ${props}
  <g transform="${lean}">
   ${mul(orange, 4, 3, u)}
   ${mul(pink, -3, 2, u)}
   ${mul(wingBlue, 1, -1, u)}
   <g fill="${BLUE}" filter="url(#cut${u})">
    ${ring(CX, CY, bodyR, 4, 9, 11)}
    <path d="${tailD}" fill="none" stroke="${BLUE}" stroke-width="5" stroke-linejoin="miter"/>
    <path d="${beak}" fill="none" stroke="${BLUE}" stroke-width="4.5" stroke-linejoin="miter"/>
    <g transform="${wingRot}"><path d="${wingD}" fill="none" stroke="${BLUE}" stroke-width="4.5"/><path d="M66 112q16 -6 34 4M64 122q14 -2 28 6" fill="none" stroke="${BLUE}" stroke-width="3" stroke-linecap="round"/></g>
    ${eyes(mood, 130, 94, 1)}
    ${legs}
   </g>
  </g></g>`;
}

// ---- 30px glyph (viewBox 100): head close-up ----
const headR = (t) => 38 + 4 * gauss(angDiff(t, 250), 0, 40);
function glyph(mood, u) {
  const HX = 44, HY = 56;
  const head = poly(contour(HX, HY, headR, 8, 1, 5));
  const bg = { idle: PAPER, working: '#FFE3C9', focus: '#DCE3F2', break: PAPER, nudging: '#FFD6EC', celebrating: '#FFE3C9' }[mood];
  const capClip = `<clipPath id="gc${u}"><path d="M0 0H100V30Q80 30 64 36Q42 42 30 56Q18 68 0 72Z"/></clipPath>`;
  const ey = mood === 'focus' ? 50 : 47;
  let prop = '';
  if (mood === 'nudging') prop = `<path d="M84 8l9 1-3 22-6-1z" fill="${PINK}"/><circle cx="86" cy="38" r="4" fill="${PINK}"/>`;
  if (mood === 'break') prop = `<path d="M76 10h13l-13 14h13" fill="none" stroke="${BLUE}" stroke-width="5" stroke-linejoin="miter"/>`;
  if (mood === 'celebrating') prop = `<path d="M84 4L87 13L96 16L87 19L84 28L81 19L72 16L81 13Z" fill="${PINK}"/>`;
  return `<defs>${defs(u, 0.6)}${capClip}</defs><g style="isolation:isolate">
  <rect width="100" height="100" fill="${bg}"/>
  ${mul(`<g clip-path="url(#gc${u})"><path d="${head}" fill="${ORANGE}"/></g>`, 3, 2, u)}
  ${mul(`<circle cx="64" cy="66" r="8" fill="${PINK}"/><path d="M78 46L98 54L78 62Z" fill="${PINK}"/>`, -2, 2, u)}
  ${prop}
  <g fill="${BLUE}">
   ${ring(HX, HY, headR, 6, 9, 5, 8)}
   <path d="M80 46L98 54L80 62" fill="none" stroke="${BLUE}" stroke-width="5" stroke-linejoin="miter"/>
   ${eyes(mood, 60, ey, 1.15)}
  </g></g>`;
}

function icon() {
  return glyph('idle', 'ic');
}

module.exports = {
  name: 'xe_print v1: riso block-print bird',
  idea: 'Three spot inks (federal blue key block, fluorescent pink, warm orange) printed off-register with multiply overprint, grain speckle and a carved uneven key ring.',
  faceBg: PAPER,
  draw,
  glyph,
  icon,
};
