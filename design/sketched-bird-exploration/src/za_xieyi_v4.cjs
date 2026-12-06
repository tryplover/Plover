// Xieyi bird-and-flower sparrow v1: one round ball, painted with a few loaded-brush strokes.
const INK = '#1E1A16', OCH = '#7A5636', PALE = '#B7A794', ROUGE = '#D9705A', SEAL = '#C0352A', PAPER = '#F3EAD7';

function cr(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
  return [f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])];
}
function spine(pts, n = 14) {
  const P = [pts[0], ...pts, pts[pts.length - 1]], s = [];
  for (let i = 1; i < P.length - 2; i++)
    for (let k = 0; k < n; k++) {
      const t = k / n, [x, y] = cr(P[i - 1], P[i], P[i + 1], P[i + 2], t);
      s.push([x, y, P[i][2] + (P[i + 1][2] - P[i][2]) * (t * t * (3 - 2 * t))]);
    }
  const l = pts[pts.length - 1]; s.push([l[0], l[1], l[2]]);
  return s.map((q, i) => {
    const a = s[Math.max(0, i - 1)], b = s[Math.min(s.length - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1;
    return { x: q[0], y: q[1], w: q[2], nx: -dy / m, ny: dx / m };
  });
}
function brush(pts, n) {
  const s = spine(pts, n), L = [], R = [];
  for (const q of s) { L.push([q.x + q.nx * q.w, q.y + q.ny * q.w]); R.push([q.x - q.nx * q.w, q.y - q.ny * q.w]); }
  return 'M' + [...L, ...R.reverse()].map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L') + 'Z';
}

// a loaded-brush stroke: gradient from dark (where the brush lands) to pale (where it lifts)
let D;
function stroke(pts, u, { from = INK, to = PALE, a = 1, b = 0.35, filt = 'wet', cls = '' } = {}) {
  const id = `g${D.length}${u}`, s = pts[0], e = pts[pts.length - 1];
  D.push(`<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${s[0]}" y1="${s[1]}" x2="${e[0]}" y2="${e[1]}"><stop offset="0" stop-color="${from}" stop-opacity="${a}"/><stop offset=".55" stop-color="${from}" stop-opacity="${(a + b) / 2}"/><stop offset="1" stop-color="${to}" stop-opacity="${b}"/></linearGradient>`);
  return `<path ${cls ? `class="${cls}"` : ''} d="${brush(pts)}" fill="url(#${id})" filter="url(#${filt}${u})"/>`;
}

const defs = (u) => `<filter id="wet${u}" x="-30%" y="-30%" width="160%" height="160%">
 <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="2" seed="4" result="t"/>
 <feDisplacementMap in="SourceGraphic" in2="t" scale="3" result="d"/>
 <feGaussianBlur in="d" stdDeviation="2.2" result="halo"/>
 <feComponentTransfer in="halo" result="h2"><feFuncA type="linear" slope=".45"/></feComponentTransfer>
 <feMerge><feMergeNode in="h2"/><feMergeNode in="d"/></feMerge></filter>
<filter id="wash${u}" x="-30%" y="-30%" width="160%" height="160%">
 <feTurbulence type="fractalNoise" baseFrequency="0.025" numOctaves="3" seed="9" result="t"/>
 <feDisplacementMap in="SourceGraphic" in2="t" scale="10" result="d"/>
 <feGaussianBlur in="d" stdDeviation="2.6"/></filter>
<filter id="dry${u}" x="-20%" y="-20%" width="140%" height="140%">
 <feTurbulence type="fractalNoise" baseFrequency="0.6 0.1" numOctaves="2" seed="3" result="t"/>
 <feColorMatrix in="t" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -3.5 2.9" result="m"/>
 <feComposite in="SourceGraphic" in2="m" operator="in"/></filter>
<filter id="paper${u}" x="0" y="0" width="100%" height="100%">
 <feTurbulence type="fractalNoise" baseFrequency="0.9 0.35" numOctaves="3" seed="21" result="t"/>
 <feColorMatrix in="t" type="matrix" values="0 0 0 0 0.45 0 0 0 0 0.35 0 0 0 0 0.2 0 0 0 0.22 -0.09"/></filter>
<filter id="seal${u}" x="-20%" y="-20%" width="140%" height="140%">
 <feTurbulence type="fractalNoise" baseFrequency="0.35" numOctaves="2" seed="13" result="t"/>
 <feDisplacementMap in="SourceGraphic" in2="t" scale="1.6" result="d"/>
 <feColorMatrix in="t" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -3 2.3" result="m"/>
 <feComposite in="d" in2="m" operator="in"/></filter>
<filter id="soft${u}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="3"/></filter>`;

const POSE = {
  idle: { tx: 0, ty: 0, rot: 0, sx: 1, sy: 1 },
  working: { tx: 6, ty: 2, rot: 14, sx: 1.02, sy: 0.98 },
  focus: { tx: 0, ty: 2, rot: 0, sx: 1.14, sy: 0.84 },
  break: { tx: -4, ty: 0, rot: -12, sx: 1.03, sy: 0.96 },
  nudging: { tx: 0, ty: -10, rot: -6, sx: 0.9, sy: 1.13 },
  celebrating: { tx: 0, ty: -22, rot: -4, sx: 1, sy: 1 },
};

function eyeFor(mood, x = 124, y = 92, r = 6.6) {
  const arc = (d) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${r * 0.55}" stroke-linecap="round"/>`;
  if (mood === 'break') return arc(`M${x - r} ${y - 1}q${r} ${r * 0.9} ${2 * r} 0`);
  if (mood === 'celebrating') return arc(`M${x - r} ${y + 2}q${r} ${-r * 1.3} ${2 * r} 0`);
  if (mood === 'focus') return `<path d="${brush([[x - r, y + 1, 1], [x, y + 1, r * 0.5], [x + r, y, 1]])}" fill="${INK}"/>`;
  const rr = mood === 'nudging' ? r * 1.12 : r;
  return `<circle cx="${x}" cy="${y}" r="${rr}" fill="${INK}"/><circle cx="${x + rr * 0.36}" cy="${y - rr * 0.38}" r="${rr * 0.34}" fill="#fff"/>`;
}

function bird(mood, u) {
  const open = mood === 'nudging' || mood === 'celebrating';
  // body silhouette: one pale warm ball (water-heavy brush)
  const ball = `<circle class="ball" cx="100" cy="108" r="50" fill="#C9A982" opacity=".32" filter="url(#wash${u})"/>`;
  // dian-duo dabs (点垛): side-brush presses of ochre-ink, darkest at the nape, nothing hard on the crown
  const crownTip = stroke([[86, 66, 6], [104, 60, 9], [124, 62, 4], [134, 70, 1]], u, { from: '#8A6A4A', to: '#C9AD8A', a: 0.5, b: 0.25, filt: 'wash' });
  const back = `<g class="back">` +
    stroke([[90, 64, 4], [74, 70, 12], [62, 86, 13], [58, 98, 3]], u, { from: '#3E2C1F', to: '#A3825F', a: 0.92, b: 0.35 }) +
    stroke([[64, 98, 3], [58, 112, 10], [62, 128, 8], [70, 138, 1]], u, { from: '#7A5A3E', to: '#C9AD8A', a: 0.55, b: 0.15, filt: 'wash' }) +
    stroke([[84, 74, 2], [96, 70, 6], [108, 72, 1]], u, { from: '#5B4029', to: '#B99772', a: 0.6, b: 0.25 }) + `</g>`;
  const brow = stroke([[112, 60, 0.4], [130, 64, 1.4], [144, 78, 1.2], [148, 92, 0.3]], u, { from: '#4E4640', to: PALE, a: 0.7, b: 0.25, filt: 'dry' });
  const belly = stroke([[146, 104, 0.6], [142, 128, 2.2], [124, 150, 2], [100, 158, 1.2], [80, 154, 0.3]], u, { from: '#5A5149', to: PALE, a: 0.75, b: 0.2, filt: 'dry', cls: 'belly' });
  const cheek = `<ellipse cx="128" cy="110" rx="12" ry="8" fill="${ROUGE}" opacity=".5" filter="url(#soft${u})"/><ellipse cx="116" cy="128" rx="22" ry="14" fill="${ROUGE}" opacity=".16" filter="url(#wash${u})"/>`;
  const beak = open
    ? `<path d="M145 86 L162 82 L146 92Z" fill="${INK}"/><path d="M145 94 L158 98 L144 98Z" fill="${INK}"/>`
    : `<path d="${brush([[144, 88, 5], [162, 93, 0.5]])}" fill="${INK}"/>`;
  const up = mood === 'celebrating';
  const wing = up
    ? stroke([[86, 104, 6], [66, 90, 10], [44, 70, 7], [28, 52, 0.8]], u, { b: 0.25 }) + stroke([[86, 112, 5], [62, 104, 8], [40, 92, 5], [22, 82, 0.6]], u, { b: 0.3 }) + stroke([[90, 106, 2], [80, 100, 4], [70, 96, 1]], u, { a: 1, b: 0.8 })
    : stroke([[104, 104, 6], [92, 114, 10], [74, 124, 7], [56, 130, 0.8]], u, { b: 0.2 }) +
      stroke([[100, 116, 4], [86, 126, 6], [66, 136, 0.6]], u, { b: 0.25 }) +
      stroke([[110, 100, 2], [104, 106, 4], [94, 112, 1]], u, { from: INK, a: 1, b: 0.8 });
  const tail = stroke([[60, 132, 5], [44, 140, 4], [26, 146, 0.6]], u, { b: 0.3 }) + stroke([[62, 126, 4], [44, 128, 3], [30, 128, 0.5]], u, { b: 0.35 });
  const ft = (x, y, tilt = 0) => `<g transform="rotate(${tilt} ${x} ${y})"><path d="${brush([[x, y - 12, 1.6], [x, y, 1]])}" fill="#4A4038"/><path d="${brush([[x - 8, y + 3, 0.4], [x - 2, y, 1.3], [x + 7, y + 2, 0.4]])}" fill="#4A4038"/></g>`;
  let legs = '';
  if (mood === 'celebrating') legs = `<path d="${brush([[92, 154, 1.4], [86, 168, 0.5]])}" fill="#4A4038"/><path d="${brush([[108, 154, 1.4], [114, 166, 0.5]])}" fill="#4A4038"/>`;
  else if (mood === 'break') legs = ft(104, 168) + `<path d="${brush([[90, 156, 1.4], [84, 162, 1], [92, 164, 0.4]])}" fill="#4A4038"/>`;
  else if (mood !== 'focus') legs = ft(92, 168) + ft(110, 168);
  const tilt = mood === 'nudging' ? -10 : mood === 'working' ? 6 : 0;
  return `<g class="legs">${legs}</g>` +
    `<g class="tail">${tail}</g>${ball}${crownTip}${back}${brow}${belly}${cheek}` +
    `<g class="face" transform="rotate(${tilt} 120 96)"><circle cx="124" cy="92" r="11" fill="${PAPER}" opacity=".85" filter="url(#soft${u})"/><g class="eye">${eyeFor(mood)}</g><g class="beak">${beak}</g></g>` +
    `<g class="wing">${wing}</g>`;
}

const blossom = (x, y, r, u, open = 1) => {
  let p = '';
  for (let i = 0; i < 5; i++) { const a = (i * 72 - 90) * Math.PI / 180; p += `<circle cx="${(x + Math.cos(a) * r * 0.62).toFixed(1)}" cy="${(y + Math.sin(a) * r * 0.62).toFixed(1)}" r="${(r * 0.5).toFixed(1)}" fill="${ROUGE}" opacity="${0.55 * open}"/>`; }
  return `<g filter="url(#wash${u})">${p}</g><g fill="${INK}">${[0, 1, 2, 3].map((i) => { const a = (i * 90 + 20) * Math.PI / 180; return `<circle cx="${(x + Math.cos(a) * r * 0.35).toFixed(1)}" cy="${(y + Math.sin(a) * r * 0.35).toFixed(1)}" r="0.9"/>`; }).join('')}</g><circle cx="${x}" cy="${y}" r="${r * 0.16}" fill="#C9902F"/>`;
};

function branch(u) {
  return `<g class="sprig">` +
    stroke([[0, 186, 6], [40, 176, 5], [84, 170, 4.5], [124, 168, 3.6], [160, 160, 2.4], [186, 148, 0.6]], u, { from: '#2E2219', to: '#8E7458', a: 0.95, b: 0.5, filt: 'dry' }) +
    stroke([[136, 166, 2.4], [150, 178, 1.6], [162, 186, 0.4]], u, { from: '#2E2219', to: '#8E7458', a: 0.9, b: 0.5, filt: 'dry' }) +
    stroke([[40, 176, 2.4], [30, 160, 1.4], [26, 150, 0.4]], u, { from: '#2E2219', to: '#8E7458', a: 0.9, b: 0.5, filt: 'dry' }) +
    blossom(28, 152, 7, u) + blossom(164, 182, 6, u) + blossom(174, 152, 5, u) + `<circle cx="186" cy="146" r="2.6" fill="${ROUGE}" opacity=".7"/>` +
    `</g>`;
}

function sealMark(x, y, s, u, rot = -4) {
  // a carved square seal (baiwen): white strokes cut into vermilion, a simple character-like mark
  return `<g class="seal" transform="translate(${x} ${y}) rotate(${rot}) scale(${s / 20})" filter="url(#seal${u})">` +
    `<rect x="0" y="0" width="20" height="22" rx="1.2" fill="${SEAL}"/>` +
    `<g fill="none" stroke="${PAPER}" stroke-width="1.7" stroke-linecap="square"><path d="M4 4h12M10 4v6M4 10h12"/><path d="M5 13.5h10v5H5z"/><path d="M10 13.5v5"/></g></g>`;
}

function fx(mood, u) {
  const pale = (pts, o = 0.5) => stroke(pts, u, { from: '#5A5149', to: PALE, a: o, b: 0.1, filt: 'dry' });
  if (mood === 'working') return pale([[40, 64, 2.4], [22, 66, 1.6], [6, 68, 0.3]]) + pale([[34, 90, 2.4], [16, 92, 1.4], [2, 94, 0.3]]);
  if (mood === 'focus') return `<g class="enso" opacity=".5">${stroke([[110, 24, 2], [160, 40, 6], [182, 96, 8], [160, 150, 7], [104, 176, 6], [46, 158, 5.5], [16, 104, 5], [30, 50, 3.5], [70, 22, 1.6], [96, 18, 0.4]], u, { from: '#3A332D', to: PALE, a: 0.9, b: 0.1, filt: 'dry' })}</g>`;
  if (mood === 'break') return `<g fill="none" stroke="#6F7E92" stroke-linecap="round" stroke-linejoin="round" opacity=".8"><path d="M150 44h12l-12 13h12" stroke-width="3.4"/><path d="M168 24h8l-8 9h8" stroke-width="2.6"/></g>`;
  if (mood === 'nudging') return `<g class="chirp">${stroke([[166, 58, 3.6], [180, 50, 0.6]], u, { from: SEAL, to: SEAL, a: 1, b: 0.4 })}${stroke([[170, 76, 3.6], [186, 76, 0.6]], u, { from: SEAL, to: SEAL, a: 1, b: 0.4 })}${stroke([[160, 42, 3.4], [168, 28, 0.6]], u, { from: SEAL, to: SEAL, a: 1, b: 0.4 })}</g>`;
  if (mood === 'celebrating') return `<g class="petals">${[[30, 40, 6], [168, 36, 5], [150, 14, 4], [22, 86, 4], [180, 76, 4.4], [56, 18, 3.4]].map(([x, y, r]) => blossom(x, y, r, u)).join('')}</g>`;
  return '';
}

function draw(mood, u) {
  D = [];
  const p = POSE[mood];
  const b = bird(mood, u), br = branch(u), f = fx(mood, u);
  return `<defs>${defs(u)}${D.join('')}</defs>` +
    `<rect width="200" height="200" fill="${PAPER}"/><rect width="200" height="200" filter="url(#paper${u})"/>` +
    f + br + sealMark(166, 164, 18, u) +
    `<g class="bird" transform="translate(${p.tx} ${p.ty}) rotate(${p.rot} 100 160) translate(100 160) scale(${p.sx} ${p.sy}) translate(-100 -160)">${b}</g>`;
}

// ---------- 30px glyph ----------
const DISC = { idle: '#F3E8D3', working: '#E4EEDF', focus: '#C9DFCF', break: '#DCE2EF', nudging: '#F8D9CF', celebrating: '#F6E2A8' };
const star = (cx, cy, r, fill) => { let d = ''; for (let i = 0; i < 10; i++) { const a = (Math.PI / 5) * i - Math.PI / 2, rr = i % 2 ? r * 0.45 : r; d += (i ? 'L' : 'M') + (cx + Math.cos(a) * rr).toFixed(1) + ' ' + (cy + Math.sin(a) * rr).toFixed(1); } return `<path d="${d}Z" fill="${fill}"/>`; };
function badge(mood) {
  const seal = (fill, inner) => `<g transform="rotate(-6 81 19)"><rect x="63" y="1" width="36" height="36" rx="6" fill="${fill}" stroke="#fff" stroke-width="4"/>${inner}</g>`;
  return {
    idle: '',
    working: `<circle cx="50" cy="50" r="46" fill="none" stroke="#3E7D62" stroke-opacity=".22" stroke-width="7"/><circle cx="50" cy="50" r="46" fill="none" stroke="#3E7D62" stroke-width="7" stroke-linecap="round" pathLength="100" stroke-dasharray="62 100" transform="rotate(-90 50 50)"/>`,
    focus: seal('#3E7D62', '<circle cx="81" cy="19" r="8.5" fill="none" stroke="#fff" stroke-width="4"/><circle cx="81" cy="19" r="3" fill="#fff"/>'),
    break: seal('#3F5C8C', '<path d="M74 12h14l-14 14h14" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'),
    nudging: `<circle cx="50" cy="50" r="46" fill="none" stroke="${SEAL}" stroke-width="7.5"/>` + seal(SEAL, '<path d="M81 9v12" stroke="#fff" stroke-width="6" stroke-linecap="round"/><circle cx="81" cy="29" r="3.4" fill="#fff"/>'),
    celebrating: seal('#D18F1C', star(81, 19, 11, '#fff')),
  }[mood];
}
const GP = { idle: [0, 0, 1, 1], working: [14, 0, 1, 1], focus: [0, 4, 1.14, 0.84], break: [-14, 0, 1, 1], nudging: [-6, -2, 0.9, 1.12], celebrating: [-4, -6, 1, 1] };
function glyph(mood, u) {
  D = [];
  const [rot, ty, sx, sy] = GP[mood];
  const back = stroke([[44, 24, 3], [30, 32, 11], [22, 50, 11], [24, 62, 2]], u, { from: '#3E2C1F', to: '#A3825F', a: 0.95, b: 0.45 }) +
    stroke([[26, 62, 2], [24, 74, 8], [32, 86, 1]], u, { from: '#6A4C33', to: '#C3A580', a: 0.8, b: 0.3 });
  const ball = `<circle cx="50" cy="57" r="33" fill="#D9BE98"/><path d="${brush([[82, 60, 0.6], [76, 78, 2.6], [58, 90, 2.4], [40, 89, 0.6]])}" fill="#6B5848" opacity=".7"/><path d="${brush([[30, 30, 2], [50, 24, 7], [68, 30, 2]])}" fill="#B08A63" opacity=".55"/>`;
  const open = mood === 'nudging' || mood === 'celebrating';
  const beak = open ? `<path d="M82 44 L98 38 L84 50Z M82 54 L96 59 L81 58Z" fill="${INK}"/>` : `<path d="${brush([[82, 49, 6.5], [99, 54, 0.6]])}" fill="${INK}"/>`;
  const wing = mood === 'celebrating'
    ? `<path d="${brush([[34, 62, 4], [22, 48, 7], [10, 34, 1]])}" fill="#3A2A1E"/>`
    : `<path d="${brush([[40, 70, 3], [32, 76, 6], [20, 82, 1]])}" fill="#3A2A1E" opacity=".9"/>`;
  const body = `<g transform="translate(0 ${ty}) rotate(${rot} 50 94) translate(50 94) scale(${sx} ${sy}) translate(-50 -94)">${ball}${back}` +
    `<ellipse cx="66" cy="68" rx="9" ry="6.5" fill="${ROUGE}" opacity=".8"/>${eyeFor(mood, 62, 50, 9.5)}${beak}${wing}</g>`;
  const dc = 'gd' + u;
  return `<defs>${defs(u)}${D.join('')}<clipPath id="${dc}"><circle cx="50" cy="50" r="50"/></clipPath></defs><circle cx="50" cy="50" r="50" fill="${DISC[mood]}"/><g clip-path="url(#${dc})">${body}</g>${badge(mood)}`;
}

function icon() {
  return glyph('idle', 'ic');
}

module.exports = {
  name: 'Xieyi sparrow v4 (round)',
  idea: 'A 花鸟画 sparrow as one round ball: pale ochre water-wash body, side-brush dabs (点垛) of ochre-ink darkest at the nape and paling toward the forehead, a few dark strokes for wing and tail, a rouge wash on the breast, on a dry-brush plum sprig with a carved square seal.',
  faceBg: PAPER,
  draw, glyph, icon,
};
