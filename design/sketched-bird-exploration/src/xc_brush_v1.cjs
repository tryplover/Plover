// Sumi-e ink brush bird. Strokes are filled calligraphic polygons built from a centerline + width profile.
const SUMI = '#1F1D1B';
const MID = '#4A4844';
const WASH = '#8E949A';
const CHEEK = '#E7925F';
const SEAL = '#C23A2B';
const PAPER = '#F5EEE0';

function cr(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
  return [f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])];
}
// pts: [[x,y,w],...] centerline with half-widths; returns filled path
function brush(pts, n = 14) {
  const P = [pts[0], ...pts, pts[pts.length - 1]];
  const s = [];
  for (let i = 1; i < P.length - 2; i++) {
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const [x, y] = cr(P[i - 1], P[i], P[i + 1], P[i + 2], t);
      const w = P[i][2] + (P[i + 1][2] - P[i][2]) * (t * t * (3 - 2 * t));
      s.push([x, y, w]);
    }
  }
  const last = pts[pts.length - 1];
  s.push([last[0], last[1], last[2]]);
  const L = [], R = [];
  for (let i = 0; i < s.length; i++) {
    const a = s[Math.max(0, i - 1)], b = s[Math.min(s.length - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const m = Math.hypot(dx, dy) || 1;
    dx /= m; dy /= m;
    const [x, y, w] = s[i];
    L.push([x - dy * w, y + dx * w]);
    R.push([x + dy * w, y - dx * w]);
  }
  const all = [...L, ...R.reverse()];
  return 'M' + all.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L') + 'Z';
}

const defs = (u) => `<defs>
<filter id="dry${u}" x="-20%" y="-20%" width="140%" height="140%">
 <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4" result="t"/>
 <feDisplacementMap in="SourceGraphic" in2="t" scale="4" result="d"/>
 <feTurbulence type="fractalNoise" baseFrequency="0.06 0.9" numOctaves="2" seed="9" result="n"/>
 <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.6 2.35" result="m"/>
 <feComposite in="d" in2="m" operator="in"/>
</filter>
<filter id="wet${u}" x="-30%" y="-30%" width="160%" height="160%">
 <feTurbulence type="fractalNoise" baseFrequency="0.025" numOctaves="3" seed="2" result="t"/>
 <feDisplacementMap in="SourceGraphic" in2="t" scale="16" result="d"/>
 <feGaussianBlur in="d" stdDeviation="2.2"/>
</filter>
<filter id="soft${u}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter>
<filter id="edge${u}" x="-20%" y="-20%" width="140%" height="140%">
 <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="7"/>
 <feDisplacementMap in="SourceGraphic" scale="2.5"/>
</filter>
</defs>`;

const POSE = {
  idle: { tx: 0, ty: 0, rot: 0, head: 0, wing: 0, tail: 0 },
  working: { tx: 6, ty: 4, rot: 12, head: 4, wing: -4, tail: 8 },
  focus: { tx: 0, ty: 14, rot: 4, head: 10, wing: 0, tail: -4, squash: 0.9 },
  break: { tx: 0, ty: 10, rot: -6, head: -10, wing: 6, tail: -10, squash: 0.94 },
  nudging: { tx: 0, ty: -10, rot: -14, head: -12, wing: -10, tail: 0 },
  celebrating: { tx: 0, ty: -16, rot: -8, head: -8, wing: -60, tail: 10 },
};

function eyeFor(mood) {
  if (mood === 'break') return `<path d="${brush([[121, 86, 0.6], [128, 90, 2.2], [135, 86, 0.6]])}" fill="${SUMI}"/>`;
  if (mood === 'celebrating') return `<path d="${brush([[121, 89, 0.6], [128, 82, 2.4], [135, 89, 0.6]])}" fill="${SUMI}"/>`;
  if (mood === 'focus') return `<path d="${brush([[121, 87, 1], [128, 87, 3.2], [135, 86, 1]])}" fill="${SUMI}"/>`;
  const r = mood === 'nudging' ? 6.2 : 5.2;
  return `<circle cx="128" cy="86" r="${r}" fill="${SUMI}"/><circle cx="130" cy="84" r="1.5" fill="${PAPER}"/>`;
}

function draw(mood, u) {
  const p = POSE[mood];
  const sq = p.squash || 1;
  const head = brush([[44, 122, 0.5], [58, 100, 6], [80, 76, 11], [108, 62, 14], [134, 66, 10], [146, 80, 2]]);
  const belly = brush([[146, 92, 0.6], [140, 120, 3.5], [116, 146, 4.5], [84, 150, 3], [60, 136, 0.6]]);
  const wingD = brush([[70, 104, 1.5], [92, 106, 13], [116, 120, 7], [128, 134, 0.6]]);
  const tailD = brush([[62, 118, 8], [36, 110, 5], [14, 98, 0.6]]);
  const tail2 = brush([[60, 124, 4], [34, 122, 2.4], [18, 118, 0.4]]);
  const beakOpen = mood === 'nudging';
  const beak = beakOpen
    ? `<path d="${brush([[144, 80, 3], [160, 76, 0.4]])}" fill="${SUMI}"/><path d="${brush([[144, 86, 2.4], [158, 90, 0.4]])}" fill="${SUMI}"/>`
    : `<path d="${brush([[143, 82, 3.6], [162, 86, 0.4]])}" fill="${SUMI}"/>`;
  const legs = mood === 'celebrating'
    ? `<path d="${brush([[92, 150, 2], [86, 164, 1.4], [92, 170, 0.4]])}" fill="${MID}"/><path d="${brush([[110, 150, 2], [116, 164, 1.4], [124, 168, 0.4]])}" fill="${MID}"/>`
    : mood === 'break'
      ? `<path d="${brush([[106, 150, 2], [108, 176, 0.6]])}" fill="${MID}"/><path d="${brush([[100, 176, 0.4], [108, 176, 1.4], [116, 177, 0.4]])}" fill="${MID}"/>`
      : `<path d="${brush([[92, 150, 2], [90, 176, 0.6]])}" fill="${MID}"/><path d="${brush([[110, 150, 2], [112, 176, 0.6]])}" fill="${MID}"/><path d="${brush([[82, 177, 0.4], [92, 176, 1.4], [98, 177, 0.4]])}" fill="${MID}"/><path d="${brush([[104, 177, 0.4], [113, 176, 1.4], [120, 177, 0.4]])}" fill="${MID}"/>`;

  let extra = '';
  if (mood === 'focus') extra += `<path d="${brush([[150, 40, 1], [168, 80, 3], [150, 150, 5], [90, 172, 4], [36, 140, 3], [34, 70, 2], [80, 34, 1], [130, 32, 0.4]], 10)}" fill="${MID}" opacity=".55" filter="url(#dry${u})"/>`;
  if (mood === 'working') extra += `<path d="${brush([[8, 70, 0.3], [24, 72, 1.6], [40, 74, 0.3]])}" fill="${MID}" opacity=".6"/><path d="${brush([[4, 88, 0.3], [20, 89, 1.8], [36, 90, 0.3]])}" fill="${MID}" opacity=".6"/>`;
  if (mood === 'break') extra += `<path d="${brush([[150, 40, 0.5], [160, 38, 2.4], [152, 52, 2], [164, 50, 0.5]])}" fill="${MID}" opacity=".7"/><path d="${brush([[170, 22, 0.4], [176, 21, 1.6], [170, 30, 1.4], [178, 29, 0.4]])}" fill="${MID}" opacity=".6"/>`;
  if (mood === 'nudging') extra += `<path d="${brush([[172, 22, 4.5], [170, 42, 1]])}" fill="${SEAL}"/><circle cx="169" cy="52" r="3.6" fill="${SEAL}"/>`;
  if (mood === 'celebrating') extra += [[30, 40, 4], [170, 46, 3], [160, 22, 2.4], [22, 70, 2], [176, 70, 1.6]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${SUMI}" filter="url(#edge${u})"/>`).join('');

  const seal = `<g transform="translate(164 158) rotate(-4)"><rect x="0" y="0" width="16" height="18" rx="2" fill="${SEAL}" filter="url(#edge${u})"/><path d="M5 4v11M5 4h4a3 3 0 0 1 0 6H5" fill="none" stroke="${PAPER}" stroke-width="2"/></g>`;

  const cx = 100, cy = 110;
  return defs(u) + extra + seal +
    `<g transform="translate(${p.tx} ${p.ty}) rotate(${p.rot} ${cx} ${cy + 40}) translate(${cx} ${cy + 40}) scale(1 ${sq}) translate(${-cx} ${-cy - 40})">` +
    `<ellipse cx="96" cy="112" rx="56" ry="44" fill="${WASH}" opacity=".32" filter="url(#wet${u})"/>` +
    `<g class="tail" transform="rotate(${p.tail} 62 120)"><path d="${tailD}" fill="${SUMI}" filter="url(#dry${u})"/><path d="${tail2}" fill="${MID}" opacity=".8" filter="url(#dry${u})"/></g>` +
    `<g class="legs">${legs}</g>` +
    `<path class="belly" d="${belly}" fill="${MID}" opacity=".75" filter="url(#dry${u})"/>` +
    `<g class="head" transform="rotate(${p.head} 110 110)"><path d="${head}" fill="${SUMI}" filter="url(#dry${u})"/>` +
    `<ellipse cx="128" cy="102" rx="9" ry="6" fill="${CHEEK}" opacity=".55" filter="url(#soft${u})"/>` +
    `<g class="eye">${eyeFor(mood)}</g>${beak}</g>` +
    `<g class="wing" transform="rotate(${p.wing} 74 106)"><path d="${wingD}" fill="${SUMI}" opacity=".9" filter="url(#dry${u})"/></g>` +
    `</g>`;
}

function glyph(mood, u) {
  const p = POSE[mood];
  const tilt = { idle: 0, working: 10, focus: 6, break: -8, nudging: -14, celebrating: -10 }[mood];
  const cap = brush([[14, 62, 1], [22, 36, 9], [46, 18, 13], [72, 22, 9], [84, 40, 1.5]]);
  let eye;
  if (mood === 'break') eye = `<path d="${brush([[56, 50, 1], [64, 56, 3.4], [72, 50, 1]])}" fill="${SUMI}"/>`;
  else if (mood === 'celebrating') eye = `<path d="${brush([[56, 56, 1], [64, 47, 3.6], [72, 56, 1]])}" fill="${SUMI}"/>`;
  else if (mood === 'focus') eye = `<path d="${brush([[55, 52, 1.6], [64, 52, 4.4], [73, 51, 1.6]])}" fill="${SUMI}"/>`;
  else eye = `<circle cx="64" cy="51" r="${mood === 'nudging' ? 8 : 7}" fill="${SUMI}"/>`;
  const beak = `<path d="${brush([[82, 48, 5], [98, 54, 0.6]])}" fill="${SUMI}"/>`;
  let ring = '';
  if (mood === 'focus') ring = `<path d="${brush([[50, 4, 0.5], [88, 18, 3], [96, 60, 4], [62, 95, 3.5], [14, 80, 2.4], [6, 36, 1.2], [30, 8, 0.4]], 10)}" fill="${MID}"/>`;
  const stamp = mood === 'nudging' ? `<circle cx="84" cy="18" r="10" fill="${SEAL}"/><path d="M84 11v9" stroke="${PAPER}" stroke-width="3.4" stroke-linecap="round"/><circle cx="84" cy="25" r="1.8" fill="${PAPER}"/>` : '';
  const spark = mood === 'celebrating' ? `<circle cx="86" cy="16" r="5" fill="${SEAL}"/><circle cx="16" cy="26" r="3" fill="${SEAL}"/>` : '';
  const zzz = mood === 'break' ? `<path d="M78 12h10l-10 10h10" fill="none" stroke="${MID}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>` : '';
  const working = mood === 'working' ? `<path d="${brush([[4, 70, 0.4], [16, 72, 2.4], [28, 74, 0.4]])}" fill="${MID}"/>` : '';
  return `<circle cx="50" cy="50" r="50" fill="${PAPER}"/>` + ring +
    `<g transform="rotate(${tilt} 50 60)"><ellipse cx="50" cy="66" rx="34" ry="26" fill="${WASH}" opacity=".3"/>` +
    `<path d="${cap}" fill="${SUMI}"/><ellipse cx="62" cy="70" rx="10" ry="7" fill="${CHEEK}" opacity=".55"/>${eye}${beak}</g>` +
    stamp + spark + zzz + working;
}

function icon() {
  const cap = brush([[12, 66, 1], [20, 36, 11], [46, 16, 15], [74, 22, 10], [86, 42, 2]]);
  return `<circle cx="50" cy="50" r="48" fill="${PAPER}"/><path d="${cap}" fill="${SUMI}"/><circle cx="64" cy="52" r="9" fill="${SUMI}"/><path d="${brush([[84, 48, 6], [100, 56, 0.8]])}" fill="${SUMI}"/><rect x="66" y="72" width="16" height="16" rx="2" fill="${SEAL}"/>`;
}

module.exports = {
  name: 'Sumi-e brush bird v1',
  idea: 'A few loaded-brush strokes: one swoosh for crown and back, a dry flick for the wing and tail, a grey wash bleeding past the body, a decisive eye dot, warm cheek wash and a red seal.',
  faceBg: PAPER,
  draw,
  glyph,
  icon,
};
