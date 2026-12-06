// Sumi-e ink brush bird v2. Strokes are filled calligraphic polygons: a solid loaded section that
// splits into dry-brush bristle strands toward the lift-off end.
const SUMI = '#211F1D';
const MID = '#55524D';
const WASH = '#7F8E99';
const CHEEK = '#EE8F5A';
const SEAL = '#C83A28';
const PAPER = '#F6EFE2';

function cr(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
  return [f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])];
}
function spine(pts, n = 16) {
  const P = [pts[0], ...pts, pts[pts.length - 1]];
  const s = [];
  for (let i = 1; i < P.length - 2; i++)
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const [x, y] = cr(P[i - 1], P[i], P[i + 1], P[i + 2], t);
      s.push([x, y, P[i][2] + (P[i + 1][2] - P[i][2]) * (t * t * (3 - 2 * t))]);
    }
  const l = pts[pts.length - 1];
  s.push([l[0], l[1], l[2]]);
  return s.map((q, i) => {
    const a = s[Math.max(0, i - 1)], b = s[Math.min(s.length - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const m = Math.hypot(dx, dy) || 1;
    return { x: q[0], y: q[1], w: q[2], nx: -dy / m, ny: dx / m };
  });
}
const poly = (L, R) => 'M' + [...L, ...R.reverse()].map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L') + 'Z';
function outline(s, off = 0, scale = 1) {
  const L = [], R = [];
  for (const q of s) {
    const cx = q.x + q.nx * off * q.w, cy = q.y + q.ny * off * q.w, w = q.w * scale;
    L.push([cx + q.nx * w, cy + q.ny * w]);
    R.push([cx - q.nx * w, cy - q.ny * w]);
  }
  return poly(L, R);
}
// solid brush
const brush = (pts, n) => outline(spine(pts, n));
// loaded brush that dries out: solid until `dry` fraction, then bristle strands
function dryBrush(pts, { dry = 0.6, strands = 5, seed = 1 } = {}) {
  const s = spine(pts);
  const cut = Math.floor(s.length * dry);
  let out = outline(s.slice(0, cut + 2));
  let r = seed * 9301;
  const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
  for (let k = 0; k < strands; k++) {
    const off = -0.85 + (1.7 * k) / (strands - 1);
    const end = cut + Math.floor((s.length - cut) * (0.55 + 0.45 * rnd()));
    const seg = s.slice(Math.max(0, cut - 4), end).map((q, i, a) => ({ ...q, w: q.w * (0.2 + 0.12 * rnd()) * (1 - (i / a.length) * 0.6) }));
    const sc = 1;
    if (seg.length > 2) out += ' ' + outline(seg.map((q) => ({ ...q, x: q.x + q.nx * off * (q.w / 0.25), y: q.y + q.ny * off * (q.w / 0.25) })), 0, sc);
  }
  return out;
}

const defs = (u) => `<defs>
<filter id="edge${u}" x="-20%" y="-20%" width="140%" height="140%">
 <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed="7"/>
 <feDisplacementMap in="SourceGraphic" scale="2.4"/>
</filter>
<filter id="wet${u}" x="-40%" y="-40%" width="180%" height="180%">
 <feTurbulence type="fractalNoise" baseFrequency="0.022" numOctaves="3" seed="2" result="t"/>
 <feDisplacementMap in="SourceGraphic" in2="t" scale="18" result="d"/>
 <feGaussianBlur in="d" stdDeviation="1.6" result="b"/>
 <feTurbulence type="fractalNoise" baseFrequency="0.12" numOctaves="2" seed="5" result="g"/>
 <feColorMatrix in="g" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.9 0.55" result="gm"/>
 <feComposite in="b" in2="gm" operator="in"/>
</filter>
<filter id="soft${u}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="3"/></filter>
</defs>`;

const POSE = {
  idle: { tx: 0, ty: 0, rot: 0, head: 0, wing: 0, tail: 0 },
  working: { tx: 4, ty: 6, rot: 14, head: 2, wing: 6, tail: 10 },
  focus: { tx: 0, ty: 16, rot: 0, head: 14, wing: 0, tail: -8, sx: 1.06, sy: 0.86 },
  break: { tx: -2, ty: 8, rot: -8, head: -6, wing: 4, tail: -12, sx: 1.04, sy: 0.94 },
  nudging: { tx: 0, ty: -12, rot: -16, head: -14, wing: -8, tail: 8, sx: 0.94, sy: 1.08 },
  celebrating: { tx: 0, ty: -18, rot: -10, head: -12, wing: -70, tail: 14 },
};

function eyeFor(mood) {
  if (mood === 'break') return `<path d="${brush([[119, 84, 0.6], [126, 89, 2.6], [133, 84, 0.6]])}" fill="${SUMI}"/>`;
  if (mood === 'celebrating') return `<path d="${brush([[119, 88, 0.6], [126, 80, 2.8], [133, 88, 0.6]])}" fill="${SUMI}"/>`;
  if (mood === 'focus') return `<path d="${brush([[118, 86, 1.2], [126, 86, 3.6], [134, 85, 1.2]])}" fill="${SUMI}"/>`;
  const r = mood === 'nudging' ? 6.6 : 5.8;
  return `<circle cx="126" cy="85" r="${r}" fill="${SUMI}"/><circle cx="128.2" cy="82.6" r="1.7" fill="${PAPER}"/>`;
}

function draw(mood, u) {
  const p = POSE[mood];
  // crown: pressed hard at the forehead, dragged back over the nape, dries out on the back
  const crown = dryBrush([[140, 74, 3], [128, 60, 10], [106, 56, 11], [84, 68, 8], [66, 90, 4], [56, 104, 0.6]], { dry: 0.5, strands: 5, seed: 3 });
  // wing + tail in one swoosh
  const wing = dryBrush([[104, 104, 4], [92, 112, 10], [70, 120, 8], [44, 122, 5], [18, 116, 1]], { dry: 0.45, strands: 6, seed: 5 });
  const belly = dryBrush([[144, 100, 0.5], [136, 128, 2.6], [112, 148, 3], [84, 148, 1.8], [66, 138, 0.4]], { dry: 0.7, strands: 3, seed: 2 });
  const beak = mood === 'nudging' || mood === 'celebrating'
    ? `<path d="${brush([[141, 78, 3.2], [158, 72, 0.4]])}" fill="${SUMI}"/><path d="${brush([[141, 84, 2.4], [155, 88, 0.4]])}" fill="${SUMI}"/>`
    : `<path d="${brush([[140, 80, 4], [160, 84, 0.4]])}" fill="${SUMI}"/>`;
  const leg = (x1, y1, x2, y2, toes = true) => `<path d="${brush([[x1, y1, 2.2], [x2, y2, 0.8]])}" fill="${MID}"/>` + (toes ? `<path d="${brush([[x2 - 8, y2 + 1, 0.4], [x2, y2, 1.6], [x2 + 7, y2 + 1, 0.4]])}" fill="${MID}"/>` : '');
  const legs = mood === 'celebrating' ? leg(94, 150, 88, 168, false) + leg(110, 150, 118, 166, false)
    : mood === 'break' ? leg(104, 150, 104, 176) + `<path d="${brush([[94, 150, 2], [86, 158, 1.2], [94, 162, 0.4]])}" fill="${MID}"/>`
      : mood === 'focus' ? leg(94, 160, 93, 176) + leg(110, 160, 112, 176)
        : leg(94, 150, 92, 176) + leg(110, 150, 113, 176);

  let extra = '';
  if (mood === 'focus') extra += `<path d="${dryBrush([[120, 26, 2], [168, 56, 5], [174, 122, 6], [130, 170, 5], [64, 172, 4], [26, 128, 3], [30, 64, 2], [70, 30, 1.4]], { dry: 0.72, strands: 4, seed: 7 })}" fill="${MID}" opacity=".5"/>`;
  if (mood === 'working') extra += `<path d="${dryBrush([[44, 56, 2], [20, 60, 1.4], [4, 62, 0.3]], { dry: 0.3, strands: 3 })}" fill="${MID}" opacity=".55"/><path d="${dryBrush([[36, 78, 2.2], [14, 82, 1.4], [0, 84, 0.3]], { dry: 0.3, strands: 3, seed: 4 })}" fill="${MID}" opacity=".55"/>`;
  if (mood === 'break') extra += `<path d="${brush([[152, 46, 0.5], [162, 44, 2.4], [152, 58, 2.2], [166, 56, 0.5]])}" fill="${WASH}"/><path d="${brush([[172, 26, 0.4], [178, 25, 1.6], [172, 34, 1.4], [180, 33, 0.4]])}" fill="${WASH}"/>`;
  if (mood === 'nudging') extra += `<path d="${brush([[170, 20, 5], [167, 44, 1]])}" fill="${SEAL}" filter="url(#edge${u})"/><circle cx="166" cy="54" r="4" fill="${SEAL}" filter="url(#edge${u})"/>`;
  if (mood === 'celebrating') extra += [[32, 40, 5, SUMI], [168, 40, 3.4, SEAL], [156, 18, 2.4, SUMI], [22, 68, 2.4, SEAL], [178, 66, 2, SUMI], [44, 22, 1.8, SUMI]].map(([x, y, r, c]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" filter="url(#edge${u})"/>`).join('');

  const seal = `<g transform="translate(160 160) rotate(-5)"><rect width="13" height="15" rx="1.5" fill="${SEAL}" filter="url(#edge${u})"/><path d="M4 4v8M4 4h3.4a2.6 2.6 0 0 1 0 5.2H4" fill="none" stroke="${PAPER}" stroke-width="1.6"/></g>`;
  const ox = 100, oy = 150;
  const sx = p.sx || 1, sy = p.sy || 1;
  return defs(u) + extra + seal +
    `<ellipse cx="100" cy="182" rx="${mood === 'celebrating' ? 26 : 38}" ry="4" fill="${WASH}" opacity=".18" filter="url(#soft${u})"/>` +
    `<g transform="translate(${p.tx} ${p.ty}) rotate(${p.rot} ${ox} ${oy}) translate(${ox} ${oy}) scale(${sx} ${sy}) translate(${-ox} ${-oy})">` +
    `<g class="legs">${legs}</g>` +
    `<path class="wash" d="M60 112 C60 80 84 62 110 62 C134 62 148 80 148 104 C148 136 126 150 100 150 C76 150 60 136 60 112Z" fill="${WASH}" opacity=".38" filter="url(#wet${u})"/>` +
    `<path class="wash2" d="M70 96 C78 74 100 62 124 66 C110 74 96 84 88 104 C80 118 68 116 70 96Z" fill="${WASH}" opacity=".45" filter="url(#wet${u})"/>` +
    `<path class="belly" d="${belly}" fill="${MID}" opacity=".7" filter="url(#edge${u})"/>` +
    `<g class="tail wing" transform="rotate(${p.tail} 96 110)"><g transform="rotate(${p.wing} 100 106)"><path d="${wing}" fill="${SUMI}" filter="url(#edge${u})"/></g></g>` +
    `<g class="head" transform="rotate(${p.head} 104 112)"><path d="${crown}" fill="${SUMI}" filter="url(#edge${u})"/>` +
    `<ellipse cx="124" cy="101" rx="9" ry="6.5" fill="${CHEEK}" opacity=".6" filter="url(#soft${u})"/>` +
    `<g class="eye">${eyeFor(mood)}</g>${beak}</g>` +
    `</g>`;
}

function glyph(mood, u) {
  const T = { idle: [0, 0], working: [12, 4], focus: [8, 6], break: [-4, 10], nudging: [-16, -6], celebrating: [-18, -4] }[mood];
  const crown = dryBrush([[86, 46, 4], [74, 22, 12], [44, 18, 13], [22, 34, 9], [12, 58, 2], [10, 70, 0.4]], { dry: 0.6, strands: 4, seed: 3 });
  let eye;
  if (mood === 'break') eye = `<path d="${brush([[52, 50, 1.2], [61, 57, 4.2], [70, 50, 1.2]])}" fill="${SUMI}"/>`;
  else if (mood === 'celebrating') eye = `<path d="${brush([[51, 57, 1.2], [61, 46, 4.4], [71, 57, 1.2]])}" fill="${SUMI}"/>`;
  else if (mood === 'focus') eye = `<path d="${brush([[50, 52, 2], [61, 52, 5.2], [72, 51, 2]])}" fill="${SUMI}"/>`;
  else eye = `<circle cx="61" cy="51" r="${mood === 'nudging' ? 9.5 : 8.5}" fill="${SUMI}"/><circle cx="64" cy="47.5" r="2.4" fill="${PAPER}"/>`;
  const open = mood === 'nudging' || mood === 'celebrating';
  const beak = open
    ? `<path d="${brush([[82, 46, 5], [99, 38, 0.6]])}" fill="${SUMI}"/><path d="${brush([[82, 55, 4], [96, 61, 0.6]])}" fill="${SUMI}"/>`
    : `<path d="${brush([[82, 48, 6], [100, 54, 0.6]])}" fill="${SUMI}"/>`;
  let back = '', front = '';
  if (mood === 'focus') back = `<path d="${dryBrush([[56, 3, 1], [92, 20, 4], [96, 64, 5.4], [60, 96, 5], [16, 84, 4], [4, 42, 2.6], [26, 10, 1.2]], { dry: 0.8, strands: 3, seed: 7 })}" fill="${MID}"/>`;
  if (mood === 'nudging') front = `<circle cx="86" cy="15" r="12" fill="${SEAL}"/><path d="M86 7v10" stroke="${PAPER}" stroke-width="4.4" stroke-linecap="round"/><circle cx="86" cy="23" r="2.4" fill="${PAPER}"/>`;
  if (mood === 'celebrating') front = `<circle cx="86" cy="14" r="6" fill="${SEAL}"/><circle cx="12" cy="22" r="4" fill="${SEAL}"/><circle cx="72" cy="4" r="3" fill="${SUMI}"/>`;
  if (mood === 'break') front = `<path d="M74 10h11l-11 11h11" fill="none" stroke="${WASH}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (mood === 'working') front = `<path d="${brush([[2, 66, 0.4], [14, 66, 2.8], [26, 67, 0.4]])}" fill="${MID}"/><path d="${brush([[6, 80, 0.4], [16, 80, 2.4], [26, 81, 0.4]])}" fill="${MID}"/>`;
  return `<circle cx="50" cy="50" r="50" fill="${PAPER}"/>` + back +
    `<g transform="translate(0 ${T[1]}) rotate(${T[0]} 50 70)">` +
    `<ellipse cx="48" cy="64" rx="38" ry="32" fill="${WASH}" opacity=".42"/>` +
    `<path d="${crown}" fill="${SUMI}"/><ellipse cx="58" cy="70" rx="11" ry="8" fill="${CHEEK}" opacity=".7"/>${eye}${beak}</g>` + front;
}

function icon() {
  const crown = brush([[86, 46, 5], [74, 20, 13], [42, 16, 14], [18, 36, 9], [10, 66, 1]]);
  return `<circle cx="50" cy="50" r="48" fill="${PAPER}"/><ellipse cx="48" cy="64" rx="38" ry="32" fill="${WASH}" opacity=".5"/><path d="${crown}" fill="${SUMI}"/><circle cx="61" cy="52" r="10" fill="${SUMI}"/><path d="${brush([[82, 48, 7], [100, 56, 1]])}" fill="${SUMI}"/><ellipse cx="56" cy="74" rx="11" ry="8" fill="${CHEEK}"/>`;
}

module.exports = {
  name: 'Sumi-e brush bird v2',
  idea: 'Crown pressed at the forehead and dragged back until it dries into bristles; wing and tail are one swoosh; a blue-grey wash bleeds past the round body; red only for the seal and for calls to attention.',
  faceBg: PAPER,
  draw, glyph, icon, brush, dryBrush,
};
