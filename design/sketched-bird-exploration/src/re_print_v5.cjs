// Round one-body riso/linocut bird: two spot colours (ochre + ink blue), off-register multiply, carved thick-thin key.
const PAPER = '#F6F0E4';
const OCHRE = '#D9A54A';
const BLUE = '#34506B';

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
const D = Math.PI / 180;
const f1 = (n) => n.toFixed(1);
const poly = (pts) => 'M' + pts.map((p) => f1(p[0]) + ' ' + f1(p[1])).join('L') + 'Z';

const insideFn = (shapes, inset = 0) => (x, y) => shapes.some(([ex, ey, rx, ry]) => ((x - ex) / (rx - inset)) ** 2 + ((y - ey) / (ry - inset)) ** 2 <= 1);
function blobPts(cx, cy, shapes, step, jit, seed) {
  const r = rng(seed);
  const inside = insideFn(shapes);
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
function edgeX(shapes, y, x0) {
  const inside = insideFn(shapes);
  let lo = x0, hi = x0 + 200;
  for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; inside(m, y) ? (lo = m) : (hi = m); }
  return lo;
}
function keyRing(cx, cy, shapes, wf, gaps, seed, step = 4, jit = 1.5) {
  const outer = blobPts(cx, cy, shapes, step, jit, seed);
  const r = rng(seed + 3);
  const inner = outer.map((p, i) => {
    const t = i * step;
    const dx = p[0] - cx, dy = p[1] - cy, L = Math.hypot(dx, dy);
    const w = wf(t) * (0.85 + 0.3 * r());
    return [p[0] - (dx / L) * w, p[1] - (dy / L) * w];
  });
  const inGap = (t) => gaps.some(([a, b]) => (a <= b ? t >= a && t < b : t >= a || t < b));
  if (!gaps.length) return `<path fill-rule="evenodd" d="${poly(outer)} ${poly(inner.slice().reverse())}"/>`;
  const segs = [];
  let cur = [];
  const n = outer.length;
  const start = outer.findIndex((_, i) => inGap(i * step));
  for (let k = 0; k <= n; k++) {
    const i = (start + k) % n;
    if (inGap(i * step)) { if (cur.length > 1) segs.push(cur); cur = []; } else cur.push(i);
  }
  if (cur.length > 1) segs.push(cur);
  return segs.map((s) => `<path d="${poly(s.map((i) => outer[i]).concat(s.map((i) => inner[i]).reverse()))}"/>`).join('');
}

const defs = (u) => `
<filter id="gr${u}" x="-5%" y="-5%" width="110%" height="110%">
 <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="1" seed="7" result="n"/>
 <feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 14 0 0 0 -9.2" result="h"/>
 <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="2" seed="3" result="w"/>
 <feDisplacementMap in="SourceGraphic" in2="w" scale="2.4" result="d"/>
 <feComposite in="d" in2="h" operator="out"/>
</filter>
<filter id="cut${u}" x="-5%" y="-5%" width="110%" height="110%">
 <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="1" seed="2" result="n"/>
 <feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 16 0 0 0 -12" result="h"/>
 <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="1" seed="9" result="w"/>
 <feDisplacementMap in="SourceGraphic" in2="w" scale="1.6" result="d"/>
 <feComposite in="d" in2="h" operator="out"/>
</filter>
<pattern id="hb${u}" width="4.6" height="4.6" patternUnits="userSpaceOnUse" patternTransform="rotate(28)"><circle cx="2.3" cy="2.3" r="1.25" fill="${BLUE}"/></pattern>
<pattern id="ho${u}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(-15)"><circle cx="2.5" cy="2.5" r="1.5" fill="${OCHRE}"/></pattern>`;

const mul = (inner, dx, dy, u, grain = true) => `<g style="mix-blend-mode:multiply" transform="translate(${dx} ${dy})"${grain ? ` filter="url(#gr${u})"` : ''}>${inner}</g>`;
const star4 = (x, y, r, fill, extra = '') => `<path d="M${x} ${y - r}L${x + r * 0.26} ${y - r * 0.26}L${x + r} ${y}L${x + r * 0.26} ${y + r * 0.26}L${x} ${y + r}L${x - r * 0.26} ${y + r * 0.26}L${x - r} ${y}L${x - r * 0.26} ${y - r * 0.26}Z" fill="${fill}" ${extra}/>`;

// pose: ball half-sizes, lean (deg, about feet), lift (hop)
const POSE = {
  idle: { rx: 64, ry: 61, lean: 0, lift: 0 },
  working: { rx: 64, ry: 59, lean: 11, lift: 0 },
  focus: { rx: 72, ry: 50, lean: 0, lift: 0 },
  break: { rx: 62, ry: 60, lean: -9, lift: 0 },
  nudging: { rx: 56, ry: 70, lean: -4, lift: 8 },
  celebrating: { rx: 63, ry: 61, lean: -6, lift: 16 },
};

function eye(mood, x, y, s) {
  const S = (n) => f1(n * s);
  if (mood === 'break') return `<path d="M${f1(x - 8 * s)} ${f1(y - 2 * s)}q${S(8)} ${S(8)} ${S(16)} 0" fill="none" stroke="${BLUE}" stroke-width="${S(5)}"/>`;
  if (mood === 'celebrating') return `<path d="M${f1(x - 8 * s)} ${f1(y + 4 * s)}q${S(8)} ${S(-12)} ${S(16)} 0" fill="none" stroke="${BLUE}" stroke-width="${S(5)}"/>`;
  if (mood === 'focus') return `<path d="M${f1(x - 9 * s)} ${f1(y - 2 * s)}L${f1(x + 9 * s)} ${f1(y - 4 * s)}L${f1(x + 7 * s)} ${f1(y + 3 * s)}Q${f1(x)} ${f1(y + 5 * s)} ${f1(x - 8 * s)} ${f1(y + 2 * s)}Z" fill="${BLUE}"/>`;
  if (mood === 'working') return `<path d="M${f1(x - 7 * s)} ${f1(y - 3 * s)}L${f1(x + 8 * s)} ${f1(y - 5 * s)}V${f1(y + 1 * s)}A${S(7.5)} ${S(7.5)} 0 0 1 ${f1(x - 7 * s)} ${f1(y + 1 * s)}Z" fill="${BLUE}"/><circle cx="${f1(x + 3 * s)}" cy="${f1(y - 0.5 * s)}" r="${S(1.8)}" fill="${PAPER}"/>`;
  const r = mood === 'nudging' ? 9.5 : 8;
  return `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${S(r * 0.86)}" ry="${S(r)}" fill="${BLUE}"/><circle cx="${f1(x + 2.4 * s)}" cy="${f1(y - 3.2 * s)}" r="${S(2.2)}" fill="${PAPER}"/>`;
}

// layers for a bird whose feet stand at (fx, fy); k scales size, ek the eye/beak
function bird(mood, u, fx, fy, k, opt = {}) {
  const ek = opt.ek || k;
  const P0 = POSE[mood];
  const P = { rx: P0.rx * k, ry: P0.ry * k, lean: P0.lean, lift: P0.lift * k };
  const legLen = mood === 'focus' ? 0 : 11 * k;
  const cx = fx, cy = fy - legLen - P.ry * 0.95 - P.lift;
  const shapes = [[cx, cy, P.rx, P.ry], [cx + P.rx * 0.14, cy - P.ry * 0.16, P.rx * 0.84, P.ry * 0.82]];
  const body = poly(blobPts(cx, cy, shapes, 4, 1.2 * k, 21));
  const ex = cx + P.rx * 0.46, ey = cy - P.ry * 0.3;
  const by = cy - P.ry * 0.12;
  const bx = edgeX(shapes, by, cx) - 3 * k;
  const bl = 19 * ek, bh = 8 * ek;
  const BEAK = `M${f1(bx)} ${f1(by - bh)}L${f1(bx + bl)} ${f1(by + 1 * ek)}L${f1(bx)} ${f1(by + bh)}Z`;
  // paper belly knocked out of the ochre plate
  const bellyMask = `<mask id="bm${u}"><rect x="-50" y="-50" width="300" height="300" fill="#fff"/><ellipse cx="${f1(cx + P.rx * 0.22)}" cy="${f1(cy + P.ry * 0.5)}" rx="${f1(P.rx * 0.6)}" ry="${f1(P.ry * 0.5)}" transform="rotate(-18 ${f1(cx + P.rx * 0.22)} ${f1(cy + P.ry * 0.5)})" fill="#000"/></mask>` +
    `<radialGradient id="bg${u}" cx="${f1(cx + P.rx * 0.26)}" cy="${f1(cy + P.ry * 0.62)}" r="${f1(P.rx * 0.75)}" gradientUnits="userSpaceOnUse"><stop offset="0.35" stop-color="#000"/><stop offset="1" stop-color="#fff"/></radialGradient>` +
    `<mask id="bt${u}"><path d="${body}" fill="url(#bg${u})"/></mask>`;
  const [wx, wy] = mood === 'celebrating' ? [cx - P.rx * 0.46, cy - P.ry * 0.08] : [cx + P.rx * 0.02, cy + P.ry * 0.08];
  const wingRot = { celebrating: 72, nudging: 12, working: -10, break: -14, focus: -4, idle: -8 }[mood] || 0;
  const WING = `M6 -12Q-18 -16 -42 4Q-38 14 -28 12Q-24 20 -12 17Q-2 18 6 6Q10 -4 6 -12Z`;
  const wingT = `translate(${f1(wx)} ${f1(wy)}) rotate(${wingRot}) scale(${f1(P.rx / 64 * 1.12)})`;
  const tx = 2 * cx - edgeX(shapes, cy + P.ry * 0.05, cx), ty = cy + P.ry * 0.05;
  const TAIL = `M${f1(tx + 6 * k)} ${f1(ty - 9 * k)}L${f1(tx - 15 * k)} ${f1(ty - 16 * k)}L${f1(tx - 8 * k)} ${f1(ty - 3 * k)}L${f1(tx - 17 * k)} ${f1(ty + 4 * k)}L${f1(tx + 6 * k)} ${f1(ty + 8 * k)}Z`;

  const ochre =
    `<g mask="url(#bm${u})"><path d="${body}" fill="${OCHRE}"/></g>` +
    (opt.small ? '' : `<g mask="url(#bt${u})"><path d="${body}" fill="url(#ho${u})"/></g>`) +
    `<path d="${TAIL}" fill="${OCHRE}"/>` + `<g transform="${wingT}"><path d="${WING}" fill="${OCHRE}"/></g>`;
  const blueTone = `<g transform="${wingT}"><path d="${WING}" fill="url(#hb${u})"/></g>`;
  const ring = keyRing(cx, cy, shapes, (t) => (2.2 + 6.8 * (0.5 + 0.5 * Math.sin((t - 30) * D))) * (opt.kw || k), opt.gaps === false ? [] : [[268, 276], [196, 201]], 21, 4, 1.4 * k);
  const wingKey = opt.small
    ? `<g transform="${wingT}" fill="none" stroke="${BLUE}" stroke-linecap="round"><path d="M-40 6Q-36 14 -28 12Q-22 20 -10 17Q0 16 6 4" stroke-width="7.5"/></g>`
    : `<g transform="${wingT}" fill="none" stroke="${BLUE}" stroke-linecap="round"><path d="M6 -12Q-18 -16 -42 4" stroke-width="2.2"/><path d="M-42 4Q-38 14 -28 12M-29 11Q-24 20 -12 17Q-2 18 6 6Q9 -2 6 -12" stroke-width="6"/></g>`;
  const lw = f1(5.5 * (opt.kw || k));
  const top = fy - legLen - 3 * k - P.lift;
  let legs = '';
  if (mood === 'break') legs = `<path d="M${f1(fx + 6 * k)} ${f1(top)}V${f1(fy)}h${f1(-9 * k)}m${f1(9 * k)} 0h${f1(8 * k)}" stroke="${BLUE}" stroke-width="${lw}" fill="none"/>`;
  else if (mood === 'celebrating') legs = `<path d="M${f1(fx - 12 * k)} ${f1(top)}l${f1(-6 * k)} ${f1(10 * k)}M${f1(fx + 12 * k)} ${f1(top)}l${f1(6 * k)} ${f1(10 * k)}" stroke="${BLUE}" stroke-width="${lw}" fill="none"/>`;
  else if (mood !== 'focus') legs = `<path d="M${f1(fx - 12 * k)} ${f1(top)}V${f1(top + legLen + 3 * k)}h${f1(-9 * k)}m${f1(9 * k)} 0h${f1(7 * k)}M${f1(fx + 12 * k)} ${f1(top)}V${f1(top + legLen + 3 * k)}h${f1(-7 * k)}m${f1(7 * k)} 0h${f1(9 * k)}" stroke="${BLUE}" stroke-width="${lw}" fill="none"/>`;
  const gouge = (d, w) => `<path d="${d}" fill="none" stroke="${PAPER}" stroke-width="${f1(w * k)}" stroke-linecap="round"/>`;
  const carve =
    `<g transform="${wingT}">${gouge('M-2 -6Q-14 -6 -26 2', 2.4)}</g>` +
    gouge([[-0.46, -0.48], [-0.2, -0.68], [-0.66, -0.16]].map(([a, c]) => { const x = cx + P.rx * a, y = cy + P.ry * c; return `M${f1(x)} ${f1(y)}l${f1(-4 * k)} ${f1(4 * k)}`; }).join(''), 2.4);
  const lean = `rotate(${P.lean} ${fx} ${fy})`;
  return {
    clips: bellyMask, lean, ochre, blueTone, carve, legs, body,
    key: `<g fill="${BLUE}">${ring}</g><path d="${TAIL}" fill="none" stroke="${BLUE}" stroke-width="${f1(4 * k)}" stroke-linejoin="round"/>${wingKey}`,
    face: `<path d="${BEAK}" fill="${BLUE}"/>${eye(mood, ex, ey, ek)}`,
    cx, cy, P,
  };
}

function draw(mood, u) {
  const b = bird(mood, u, 98, 182, 1);
  let props = '';
  if (mood === 'break') props = `<g fill="none" stroke="${BLUE}" stroke-width="5.5" stroke-linejoin="miter"><path d="M150 28h18l-18 20h18"/><path d="M178 10h10l-10 11h10" stroke-width="4"/></g>`;
  if (mood === 'nudging') props = mul(`<path d="M168 14l14 2-6 36-9-1z" fill="${OCHRE}"/><circle cx="170" cy="64" r="6" fill="${OCHRE}"/>`, 3, 2, u) + `<path d="M166 12l14 2-6 36-9-1zM168 62a5.5 5.5 0 1 0 0.1 0" fill="${BLUE}"/>`;
  if (mood === 'focus') props = mul(`<circle cx="98" cy="128" r="84" fill="none" stroke="${OCHRE}" stroke-width="6"/>`, 3, -2, u) + `<circle cx="98" cy="128" r="74" fill="none" stroke="${BLUE}" stroke-width="2.2" stroke-dasharray="3 7"/>`;
  if (mood === 'working') props = `<path d="M22 120H6M18 136H2M26 104H14" stroke="${BLUE}" stroke-width="5"/>`;
  if (mood === 'celebrating') props = mul(star4(30, 44, 16, OCHRE) + star4(172, 30, 12, OCHRE) + `<rect x="150" y="70" width="9" height="6" fill="${OCHRE}" transform="rotate(30 154 73)"/><rect x="22" y="98" width="8" height="5" fill="${OCHRE}" transform="rotate(-20 26 100)"/>`, 3, 3, u) + `<g fill="none" stroke="${BLUE}" stroke-width="2.6">${star4(27, 41, 16, 'none')}${star4(169, 27, 12, 'none')}</g>`;
  return `<defs>${defs(u)}${b.clips}</defs><g style="isolation:isolate">
  ${mul(`<ellipse cx="98" cy="184" rx="50" ry="6" fill="url(#hb${u})"/>`, 0, 0, u)}
  ${props}
  <g transform="${b.lean}">
   ${mul(b.ochre, 4, 2.5, u)}
   ${mul(b.blueTone, -1.5, 1, u)}
   <g filter="url(#cut${u})">${b.key}${b.legs}${b.face}</g>
   ${b.carve}
  </g></g>`;
}

// ---------- 30px glyph ----------
const DISC = { idle: '#F6F0E4', working: '#E6ECE3', focus: '#C9D8D4', break: '#D9DFEA', nudging: '#F3D9CC', celebrating: '#F4E1AE' };
const BADGE = { focus: '#3E6E66', break: '#4A6185', nudging: '#B8573E', celebrating: '#C48A1E', working: '#6E8F6A' };
function cue(mood) {
  const badge = (fill, inner) => `<circle cx="81" cy="19" r="17" fill="${fill}" stroke="#FFFFFF" stroke-width="4"/>${inner}`;
  const st = (cx, cy, r) => { let d = ''; for (let i = 0; i < 10; i++) { const a = (Math.PI / 5) * i - Math.PI / 2, rr = i % 2 ? r * 0.45 : r; d += (i ? 'L' : 'M') + f1(cx + Math.cos(a) * rr) + ' ' + f1(cy + Math.sin(a) * rr); } return `<path d="${d}Z" fill="#fff"/>`; };
  return {
    idle: '',
    working: `<circle cx="50" cy="50" r="45.5" fill="none" stroke="${BADGE.working}" stroke-opacity="0.25" stroke-width="7"/><circle cx="50" cy="50" r="45.5" fill="none" stroke="${BADGE.working}" stroke-width="7" stroke-linecap="round" pathLength="100" stroke-dasharray="62 100" transform="rotate(-90 50 50)"/>`,
    focus: badge(BADGE.focus, '<circle cx="81" cy="19" r="8" fill="none" stroke="#fff" stroke-width="4"/><circle cx="81" cy="19" r="3" fill="#fff"/>'),
    break: badge(BADGE.break, '<path d="M74 12h14l-14 14h14" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'),
    nudging: `<circle cx="50" cy="50" r="45.5" fill="none" stroke="${BADGE.nudging}" stroke-width="7.5"/>` + badge(BADGE.nudging, '<path d="M81 9v12" stroke="#fff" stroke-width="6" stroke-linecap="round"/><circle cx="81" cy="29" r="3.4" fill="#fff"/>'),
    celebrating: badge(BADGE.celebrating, st(81, 19, 11)),
  }[mood];
}
function glyph(mood, u) {
  const k = 0.6;
  const b = bird(mood, u, mood === 'nudging' ? 42 : 46, mood === 'focus' ? 84 : mood === 'nudging' ? 92 : 88, k, { gaps: false, ek: 1.3, kw: 0.9, small: true });
  return `<defs>${defs(u)}${b.clips}<clipPath id="gd${u}"><circle cx="50" cy="50" r="50"/></clipPath></defs>
  <g clip-path="url(#gd${u})" style="isolation:isolate">
  <rect width="100" height="100" fill="${DISC[mood]}"/>
  <g transform="${b.lean}">
   <path d="${b.body}" fill="${PAPER}"/>
   ${mul(b.ochre, 2, 1.5, u, false)}
   ${b.key}${b.legs}${b.face}
  </g>
  ${cue(mood)}</g>`;
}

module.exports = {
  name: 're_print v5: calm two-colour riso ball',
  idea: 'One round ball bird printed in two quiet spot colours, soft ochre and muted ink blue. The ochre plate sits off-register under a carved thick-thin blue key block and fades to a paper belly through halftone dots; the scalloped wing is blue halftone overprinted on ochre. The 30px glyph drops the grain and keeps eye and beak in register.',
  faceBg: PAPER,
  draw,
  glyph,
  icon: () => glyph('idle', 'ic'),
};
