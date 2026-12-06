// Riso / linocut bird v2: head+body union, thick-thin carved key block with breaks, solid carved wing.
const PAPER = '#F7F1E3';
const BLUE = '#2C4588';
const PINK = '#FF48B0';
const ORANGE = '#FF7A2F';

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
const D = Math.PI / 180;
const f1 = (n) => n.toFixed(1);
const poly = (pts) => 'M' + pts.map((p) => f1(p[0]) + ' ' + f1(p[1])).join('L') + 'Z';

// boundary of a union of circles/ellipses, sampled by ray from (cx,cy)
function blobPts(cx, cy, shapes, step, jit, seed, inset = 0) {
  const r = rng(seed);
  const inside = (x, y) => shapes.some(([ex, ey, rx, ry]) => ((x - ex) / (rx - inset)) ** 2 + ((y - ey) / (ry - inset)) ** 2 <= 1);
  const pts = [];
  for (let t = 0; t < 360; t += step) {
    let lo = 0, hi = 200;
    for (let k = 0; k < 24; k++) {
      const m = (lo + hi) / 2;
      inside(cx + m * Math.cos(t * D), cy + m * Math.sin(t * D)) ? (lo = m) : (hi = m);
    }
    const R = lo + (r() - 0.5) * jit;
    pts.push([cx + R * Math.cos(t * D), cy + R * Math.sin(t * D)]);
  }
  return pts;
}

// thick-thin carved key: width wf(t), skipping gap ranges of angle
function keyRing(cx, cy, shapes, wf, gaps, seed, step = 4) {
  const outer = blobPts(cx, cy, shapes, step, 1.5, seed);
  const r = rng(seed + 3);
  const inner = outer.map((p, i) => {
    const t = i * step;
    const dx = p[0] - cx, dy = p[1] - cy, L = Math.hypot(dx, dy);
    const w = wf(t) * (0.8 + 0.4 * r());
    return [p[0] - (dx / L) * w, p[1] - (dy / L) * w];
  });
  if (!gaps.length) return `<path fill-rule="evenodd" d="${poly(outer)} ${poly(inner.slice().reverse())}"/>`;
  const inGap = (t) => gaps.some(([a, b]) => (a <= b ? t >= a && t < b : t >= a || t < b));
  const segs = [];
  let cur = [];
  const n = outer.length;
  const start = outer.findIndex((_, i) => inGap(i * step));
  for (let k = 0; k <= n; k++) {
    const i = (start + k) % n;
    if (inGap(i * step)) {
      if (cur.length > 1) segs.push(cur);
      cur = [];
    } else cur.push(i);
  }
  if (cur.length > 1) segs.push(cur);
  return segs
    .map((s) => {
      const o = s.map((i) => outer[i]);
      const inn = s.map((i) => inner[i]).reverse();
      return `<path d="${poly(o.concat(inn))}"/>`;
    })
    .join('');
}

const defs = (u, gf = 0.9, gs = 3) => `
<filter id="gr${u}" x="-5%" y="-5%" width="110%" height="110%">
 <feTurbulence type="fractalNoise" baseFrequency="${gf}" numOctaves="1" seed="7" result="n"/>
 <feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 14 0 0 0 -8.8" result="h"/>
 <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="2" seed="3" result="w"/>
 <feDisplacementMap in="SourceGraphic" in2="w" scale="${gs}" result="d"/>
 <feComposite in="d" in2="h" operator="out"/>
</filter>
<filter id="cut${u}" x="-5%" y="-5%" width="110%" height="110%">
 <feTurbulence type="fractalNoise" baseFrequency="${gf}" numOctaves="1" seed="2" result="n"/>
 <feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 16 0 0 0 -11.6" result="h"/>
 <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="1" seed="9" result="w"/>
 <feDisplacementMap in="SourceGraphic" in2="w" scale="${gs * 0.6}" result="d"/>
 <feComposite in="d" in2="h" operator="out"/>
</filter>
<pattern id="hp${u}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(-15)"><circle cx="2.5" cy="2.5" r="1.8" fill="${PINK}"/></pattern>
<pattern id="hb${u}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(28)"><circle cx="2.5" cy="2.5" r="1.5" fill="${BLUE}"/></pattern>`;

const mul = (inner, dx, dy, u) => `<g style="mix-blend-mode:multiply" transform="translate(${dx} ${dy})" filter="url(#gr${u})">${inner}</g>`;
const star = (x, y, r, c) => `<path d="M${x} ${y - r}L${x + r * 0.26} ${y - r * 0.26}L${x + r} ${y}L${x + r * 0.26} ${y + r * 0.26}L${x} ${y + r}L${x - r * 0.26} ${y + r * 0.26}L${x - r} ${y}L${x - r * 0.26} ${y - r * 0.26}Z" fill="${c}"/>`;

function eyes(mood, x, y, s, paper = PAPER) {
  const k = BLUE;
  const S = (n) => f1(n * s);
  if (mood === 'break') return `<path d="M${x - 8 * s} ${y - 1 * s}q${S(8)} ${S(8)} ${S(16)} 0" fill="none" stroke="${k}" stroke-width="${S(5)}" stroke-linecap="butt"/>`;
  if (mood === 'celebrating') return `<path d="M${x - 8 * s} ${y + 4 * s}q${S(8)} ${S(-12)} ${S(16)} 0" fill="none" stroke="${k}" stroke-width="${S(5)}" stroke-linecap="butt"/>`;
  if (mood === 'focus') return `<path d="M${x - 9 * s} ${y - 2 * s}L${x + 9 * s} ${y - 5 * s}L${x + 7 * s} ${y + 3 * s}Q${x} ${y + 6 * s} ${x - 8 * s} ${y + 2 * s}Z" fill="${k}"/><circle cx="${x + 3 * s}" cy="${y}" r="${S(1.6)}" fill="${paper}"/>`;
  if (mood === 'working') return `<path d="M${x - 7 * s} ${y - 4 * s}L${x + 8 * s} ${y - 6 * s}V${y + 1 * s}A${S(7.5)} ${S(7.5)} 0 0 1 ${x - 7 * s} ${y + 1 * s}Z" fill="${k}"/><circle cx="${x + 3 * s}" cy="${y - 1 * s}" r="${S(2)}" fill="${paper}"/>`;
  const r = mood === 'nudging' ? 9.5 : 7.5;
  return `<ellipse cx="${x}" cy="${y}" rx="${S(r * 0.86)}" ry="${S(r)}" fill="${k}"/><path d="M${x + 1 * s} ${y - 6 * s}l${S(4)} ${S(1)}l${S(-1)} ${S(4)}z" fill="${paper}"/>`;
}

// ---------- full body (viewBox 200) ----------
const SH = [
  [122, 82, 38, 37],   // head
  [94, 124, 62, 47],   // body
];
const C = [104, 110];

function draw(mood, u) {
  const body = poly(blobPts(C[0], C[1], SH, 4, 1.2, 21));
  const lean = { idle: '', working: 'rotate(10 100 176)', focus: 'translate(0 8) rotate(3 100 176)', break: 'translate(0 14) rotate(-3 100 176)', nudging: 'translate(0 -8) rotate(-7 100 176)', celebrating: 'translate(0 -18) rotate(-5 100 176)' }[mood];
  const wingRot = { celebrating: 'rotate(-55 70 108)', nudging: 'rotate(-22 70 108)', working: 'rotate(8 70 108)', break: 'rotate(4 70 108)' }[mood] || '';

  const capClip = `<clipPath id="cap${u}"><path d="M0 0H200V66Q176 62 160 70Q146 58 126 60Q104 64 92 82Q76 98 48 104Q24 110 0 104Z"/></clipPath>`;
  const WING = 'M50 108Q74 92 112 106Q116 122 98 132Q76 140 56 130Q46 120 50 108Z';
  const TAIL = 'M46 102Q22 86 8 92Q2 98 14 104Q0 108 4 116Q12 120 22 116Q12 124 18 130Q30 132 46 122Z';
  const BEAK = 'M156 76L180 84L156 92Z';
  const legs = mood === 'break' ? '' : mood === 'celebrating'
    ? `<path d="M86 166L78 180M110 166L118 178" stroke="${BLUE}" stroke-width="6" fill="none"/>`
    : `<path d="M88 166V184H78M88 184H96M112 166V184H104M112 184H120" stroke="${BLUE}" stroke-width="6" stroke-linejoin="miter" fill="none"/>`;

  const orange =
    `<g clip-path="url(#cap${u})"><path d="${body}" fill="${ORANGE}"/></g>` +
    `<path d="${TAIL}" fill="${ORANGE}"/>` +
    `<g transform="${wingRot}"><path d="${WING}" fill="${ORANGE}"/></g>`;
  const pink =
    `<ellipse cx="146" cy="102" rx="11" ry="8" fill="${PINK}"/>` +
    `<path d="${BEAK}" fill="${PINK}"/>` +
    `<path d="M44 134Q92 190 154 126Q146 170 98 174Q58 170 44 134Z" fill="url(#hp${u})"/>`;

  // key block
  const ring = keyRing(C[0], C[1], SH, (t) => 3 + 6.5 * (0.5 + 0.5 * Math.sin((t - 20) * D)) , [[262, 274], [196, 202]], 21);
  const gouge = (d, w = 3) => `<path d="${d}" fill="none" stroke="${PAPER}" stroke-width="${w}" stroke-linecap="round"/>`;
  const wingKey = `<g transform="${wingRot}" fill="none" stroke="${BLUE}" stroke-linecap="round"><path d="M50 110Q72 94 110 104" stroke-width="2.6"/><path d="M48 112Q50 132 74 136Q100 138 114 112" stroke-width="7"/><path d="M84 124l10 -6M70 126l10 -5" stroke-width="3.2"/></g>`;
  const wingCarve = `<g transform="${wingRot}">${gouge('M60 112Q76 104 98 108', 3)}</g>`;

  let props = '';
  if (mood === 'break') props = `<g fill="none" stroke="${BLUE}" stroke-width="6" stroke-linejoin="miter"><path d="M150 20h18l-18 20h18"/><path d="M180 6h10l-10 11h10" stroke-width="4"/></g>`;
  if (mood === 'nudging') props = mul(`<path d="M170 8l14 2-6 38-9-1z" fill="${PINK}"/><circle cx="172" cy="60" r="6" fill="${PINK}"/>`, 3, 2, u) + `<path d="M168 6l14 2-6 38-9-1z M170 58a6 6 0 1 0 0.1 0" fill="none" stroke="${BLUE}" stroke-width="3"/>`;
  if (mood === 'focus') props = mul(`<circle cx="104" cy="112" r="90" fill="none" stroke="${PINK}" stroke-width="7"/><circle cx="104" cy="112" r="77" fill="none" stroke="${PINK}" stroke-width="3"/>`, 3, -2, u);
  if (mood === 'working') props = `<path d="M16 136H2M20 150H6M22 122H12" stroke="${BLUE}" stroke-width="5"/>`;
  if (mood === 'celebrating') props = mul(star(30, 42, 17, PINK) + star(174, 32, 13, ORANGE) + `<rect x="148" y="12" width="9" height="6" fill="${PINK}" transform="rotate(30 152 15)"/><rect x="44" y="80" width="9" height="6" fill="${ORANGE}" transform="rotate(-20 48 83)"/><rect x="20" y="96" width="7" height="5" fill="${PINK}" transform="rotate(50 24 98)"/>`, 3, 3, u) + `<g fill="none" stroke="${BLUE}" stroke-width="2.6">${star(27, 39, 17, 'none')}${star(171, 29, 13, 'none')}</g>`;

  return `<defs>${defs(u)}${capClip}</defs><g style="isolation:isolate">
  ${mul(`<ellipse cx="100" cy="188" rx="54" ry="7" fill="url(#hb${u})"/>`, 0, 0, u)}
  ${props}
  <g transform="${lean}">
   ${mul(orange, 4, 3, u)}
   ${mul(pink, -3, 2, u)}
   <g filter="url(#cut${u})">
    <g fill="${BLUE}">${ring}</g>
    <path d="${TAIL}" fill="none" stroke="${BLUE}" stroke-width="5" stroke-linejoin="round"/>
    <path d="M156 76L180 84L156 92" fill="none" stroke="${BLUE}" stroke-width="5" stroke-linejoin="miter"/>
    ${wingKey}
    ${eyes(mood, 136, 82, 1)}
    ${legs}
   </g>
   ${wingCarve}
   ${gouge('M96 66Q102 60 110 58M118 52Q126 49 134 50M74 92Q80 86 86 84', 3)}
  </g></g>`;
}

// ---------- 30px glyph (viewBox 100) ----------
const GSH = [[42, 60, 33, 32]];
function glyph(mood, u) {
  const bg = { idle: PAPER, working: '#FFD9B8', focus: '#D3DCF2', break: '#E9E1F5', nudging: '#FFC9E4', celebrating: '#FFEC8A' }[mood];
  const head = poly(blobPts(42, 60, GSH, 8, 0.8, 5));
  const capClip = `<clipPath id="gc${u}"><path d="M0 0H100V28Q84 26 68 31Q50 35 36 46Q22 58 0 64Z"/></clipPath>`;
  const ring = keyRing(42, 60, GSH, (t) => 4.5 + 4.5 * (0.5 + 0.5 * Math.sin((t - 20) * D)), [], 5, 8);
  const ey = { focus: 56, working: 55 }[mood] || 54;
  let prop = '';
  if (mood === 'nudging') prop = mul(`<path d="M72 6l15 1-4 24-9-1z" fill="${PINK}"/><circle cx="76" cy="39" r="6" fill="${PINK}"/>`, 3, 2, u) + `<path d="M72 6l14 1-4 23-8-1z" fill="${BLUE}"/><circle cx="75" cy="38" r="5.5" fill="${BLUE}"/>`;
  if (mood === 'break') prop = `<path d="M62 10h22l-22 20h22" fill="none" stroke="${BLUE}" stroke-width="7" stroke-linejoin="miter"/>`;
  if (mood === 'celebrating') prop = mul(star(74, 20, 17, PINK), 2, 2, u) + `<g fill="none" stroke="${BLUE}" stroke-width="3">${star(73, 19, 17, 'none')}</g>`;
  if (mood === 'working') prop = `<path d="M12 26l9 7M5 40l11 3M22 14l5 9" stroke="${BLUE}" stroke-width="5"/>`;
  if (mood === 'focus') prop = mul(`<circle cx="50" cy="50" r="46" fill="none" stroke="${BLUE}" stroke-width="6"/>`, 0, 0, u);
  return `<defs>${defs(u, 0.5, 1.6)}${capClip}<clipPath id="gd${u}"><circle cx="50" cy="50" r="50"/></clipPath></defs>
  <g clip-path="url(#gd${u})" style="isolation:isolate">
  <rect width="100" height="100" fill="${bg}"/>
  <circle cx="42" cy="60" r="30" fill="${PAPER}"/>
  ${mul(`<g clip-path="url(#gc${u})"><path d="${head}" fill="${ORANGE}"/></g>`, 3, 2, u)}
  ${mul(`<ellipse cx="63" cy="70" rx="8.5" ry="6.5" fill="${PINK}"/><path d="M73 48L93 56L73 64Z" fill="${PINK}"/>`, -2, 2, u)}
  ${prop}
  <g fill="${BLUE}">
   ${ring}
   <path d="M73 48L93 56L73 64Z" fill="none" stroke="${BLUE}" stroke-width="5" stroke-linejoin="miter"/>
   ${eyes(mood, 55, ey, 1.5, PAPER)}
  </g></g>`;
}

module.exports = {
  name: 'xe_print v5: riso linocut bird',
  idea: 'Round head swelling out of a chubby body. Federal-blue key block cut thick-to-thin with breaks; orange cap, wing and tail and pink cheek/beak/belly halftone printed off-register with multiply overprint and grain; white gouge nicks.',
  faceBg: PAPER,
  draw,
  glyph,
  icon: () => glyph('idle', 'ic'),
};
