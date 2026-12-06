// Ink-puff sparrow v1: one round ball of wet grey wash with a pooled rim, crisp brush accents on wing and tail.
const { brush, dryBrush } = require('./zb_inkpuff_brush.cjs');
const SUMI = '#1F1D1B';
const INK = '#4A4743';
const BROWN = '#7B5E48';
const CHEEK = '#EE9A6E';
const SEAL = '#B8352A';
const PAPER = '#F7F1E4';

const f1 = (v) => v.toFixed(1);
function ball(R, k = 0.035, ph = 0.7) {
  const n = 28, P = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = R * (1 + k * 0.5 * Math.sin(7 * a + ph) + k * 0.4 * Math.sin(2 * a + 2.1));
    P.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  let d = `M${f1(P[0][0])} ${f1(P[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = P[(i - 1 + n) % n], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[(i + 2) % n];
    d += `C${f1(p1[0] + (p2[0] - p0[0]) / 6)} ${f1(p1[1] + (p2[1] - p0[1]) / 6)} ${f1(p2[0] - (p3[0] - p1[0]) / 6)} ${f1(p2[1] - (p3[1] - p1[1]) / 6)} ${f1(p2[0])} ${f1(p2[1])}`;
  }
  return d + 'Z';
}

const defs = (u) => `<defs>
<filter id="wet${u}" x="-30%" y="-30%" width="160%" height="160%">
 <feTurbulence type="fractalNoise" baseFrequency="0.018" numOctaves="2" seed="4" result="t"/>
 <feDisplacementMap in="SourceGraphic" in2="t" scale="6" result="d"/>
 <feTurbulence type="fractalNoise" baseFrequency="0.6" numOctaves="1" seed="2" result="fz"/>
 <feDisplacementMap in="d" in2="fz" scale="1.6" result="d2"/>
 <feTurbulence type="fractalNoise" baseFrequency="0.028" numOctaves="3" seed="9" result="g"/>
 <feColorMatrix in="g" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1.3 0.2" result="gm"/>
 <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="1" seed="5" result="gr"/>
 <feColorMatrix in="gr" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.5 0.62" result="grm"/>
 <feComposite in="gm" in2="grm" operator="arithmetic" k1="1" result="mask"/>
 <feComposite in="d2" in2="mask" operator="in"/>
</filter>
<filter id="edge${u}" x="-20%" y="-20%" width="140%" height="140%">
 <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed="7"/>
 <feDisplacementMap in="SourceGraphic" scale="2"/>
</filter>
<filter id="b06${u}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="0.9"/></filter>
<filter id="b1${u}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1.6"/></filter>
<filter id="b4${u}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="5"/></filter>
<linearGradient id="rim${u}" x1="-50" y1="-50" x2="50" y2="50" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${SUMI}" stop-opacity=".85"/><stop offset="1" stop-color="${INK}" stop-opacity=".35"/></linearGradient>
</defs>`;

const POSE = {
  idle: { x: 100, y: 112, rot: 0, sx: 1.03, sy: 0.97, wing: 0, tail: 0 },
  working: { x: 104, y: 116, rot: 16, sx: 1.08, sy: 0.9, wing: -8, tail: 14 },
  focus: { x: 100, y: 126, rot: 0, sx: 1.13, sy: 0.85, wing: 4, tail: -6 },
  break: { x: 98, y: 116, rot: -12, sx: 1.06, sy: 0.94, wing: 8, tail: -14 },
  nudging: { x: 100, y: 102, rot: -6, sx: 0.9, sy: 1.1, wing: 6, tail: 10 },
  celebrating: { x: 100, y: 90, rot: -4, sx: 0.98, sy: 1.02, wing: 0, tail: 18 },
};

function eye(mood, s = 1) {
  const ex = 24, ey = mood === 'focus' ? -8 : -14;
  if (mood === 'break') return `<path d="${brush([[ex - 8, ey - 1, 0.5], [ex, ey + 4, 2.4], [ex + 8, ey - 1, 0.5]])}" fill="${SUMI}"/>`;
  if (mood === 'celebrating') return `<path d="${brush([[ex - 8, ey + 4, 0.5], [ex, ey - 4, 2.8], [ex + 8, ey + 4, 0.5]])}" fill="${SUMI}"/>`;
  if (mood === 'focus') return `<path d="${brush([[ex - 9, ey, 1], [ex, ey + 1, 3.4], [ex + 9, ey - 1, 1]])}" fill="${SUMI}"/>`;
  const r = (mood === 'nudging' ? 9.5 : 8.5) * s;
  return `<circle cx="${ex}" cy="${ey}" r="${r}" fill="${SUMI}"/><circle cx="${ex + r * 0.35}" cy="${ey - r * 0.38}" r="${r * 0.32}" fill="#fff"/><circle cx="${ex - r * 0.35}" cy="${ey + r * 0.4}" r="${r * 0.14}" fill="#fff" opacity=".8"/>`;
}

function bird(mood, u) {
  const p = POSE[mood];
  const B = ball(52);
  const open = mood === 'nudging' || mood === 'celebrating';
  const beak = mood === 'break' ? `<path d="${brush([[46, -4, 3], [54, 4, 0.4]])}" fill="${SUMI}"/>` : open
    ? `<path d="M46 -14 L60 -17 L48 -9Z M47 -6 L58 -2 L46 -2Z" fill="${SUMI}"/>`
    : `<path d="${brush([[46, -11, 3.6], [60, -6, 0.4]])}" fill="${SUMI}"/>`;
  const leg = (x1, x2, y2 = 74, toes = true) => `<path d="${brush([[x1, 46, 2.4], [x1 + (x2 - x1) * 0.5 - 2, 60, 1.5], [x2, y2, 1]])}" fill="${INK}"/>` +
    (toes ? `<path d="${brush([[x2 - 9, y2 + 1, 0.4], [x2, y2, 1.6], [x2 + 8, y2 + 1, 0.3]])}" fill="${INK}"/>` : '');
  const legs = mood === 'focus' ? '' : mood === 'celebrating' ? leg(-6, -10, 66, false) + leg(10, 14, 64, false)
    : mood === 'break' ? leg(4, 4) + `<path d="${brush([[-8, 46, 1.8], [-14, 54, 1.2], [-6, 58, 0.4]])}" fill="${INK}"/>`
      : leg(-8, -10) + leg(10, 12);
  const LEAF = 'M0 -6 C-10 -14 -34 -2 -48 20 C-30 24 -10 16 2 4 C6 0 5 -4 0 -6Z';
  const leaf = (t, far) => {
    const lc = `lc${far ? 'f' : 'n'}${u}`;
    return `<g transform="${t}"><clipPath id="${lc}"><path d="${LEAF}"/></clipPath>` +
      `<g filter="url(#wet${u})"><path d="${LEAF}" fill="#5E4E41" opacity="${far ? 0.38 : 0.6}"/>` +
      `<path d="${LEAF}" fill="none" stroke="${SUMI}" stroke-width="3.2" opacity=".55" clip-path="url(#${lc})" filter="url(#b06${u})"/></g>` +
      `<g filter="url(#edge${u})" opacity="${far ? 0.6 : 1}"><path d="${brush([[-22, 12, 0.6], [-34, 18, 3], [-50, 24, 0.3]])}" fill="${SUMI}"/>` +
      `<path d="${brush([[-16, 18, 0.6], [-28, 24, 2.4], [-42, 28, 0.3]])}" fill="${SUMI}"/></g></g>`;
  };
  const wing = `<g class="wing">` + (mood === 'celebrating' ? leaf('translate(-20 0) rotate(46)') : leaf(`translate(10 -6) rotate(${p.wing})`)) + '</g>';
  const farWing = '';
  const tail = `<g class="tail" transform="rotate(${p.tail} -44 12)" filter="url(#edge${u})">` +
    `<path d="${brush([[-44, 8, 2.4], [-58, 0, 3.6], [-72, -10, 0.4]])}" fill="${SUMI}"/>` +
    `<path d="${brush([[-44, 16, 2], [-60, 12, 2.8], [-74, 4, 0.4]])}" fill="${INK}"/></g>`;
  const cl = `cl${u}`;
  const body = `<clipPath id="${cl}"><path d="${B}"/></clipPath>` +
    `<g class="body" filter="url(#wet${u})">` +
    `<path d="${B}" fill="${INK}" opacity=".24"/>` +
    `<g clip-path="url(#${cl})">` +
    `<ellipse cx="-22" cy="-18" rx="42" ry="36" fill="${INK}" opacity=".32" filter="url(#b4${u})"/>` +
    `<ellipse cx="8" cy="-38" rx="30" ry="15" transform="rotate(16 8 -38)" fill="${BROWN}" opacity=".62" filter="url(#b4${u})"/>` +
    `<ellipse cx="18" cy="28" rx="30" ry="22" fill="${PAPER}" opacity=".75" filter="url(#b4${u})"/>` +
    `<circle cx="-30" cy="6" r="9" fill="${PAPER}" opacity=".3" filter="url(#b1${u})"/>` +
    `<circle cx="-12" cy="-30" r="6" fill="${PAPER}" opacity=".3" filter="url(#b1${u})"/>` +
    `<path d="${B}" fill="none" stroke="url(#rim${u})" stroke-width="5" filter="url(#b06${u})"/>` +
    `</g></g>`;
  const face = `<g class="face"><ellipse cx="32" cy="4" rx="10" ry="6.5" fill="${CHEEK}" opacity=".55" filter="url(#b1${u})"/>` +
    `<g class="eye">${eye(mood)}</g>${beak}</g>`;
  return `<g transform="translate(${p.x} ${p.y}) rotate(${p.rot})">` +
    `<g class="legs">${legs}</g>${farWing}${tail}` +
    `<g transform="scale(${p.sx} ${p.sy})">${body}${face}</g>${wing}</g>`;
}

function extras(mood, u) {
  const e = `filter="url(#edge${u})"`;
  if (mood === 'focus') return `<path d="${dryBrush([[120, 30, 1.5], [166, 58, 4], [176, 122, 5.5], [132, 172, 4.6], [64, 174, 3.8], [24, 128, 3], [28, 64, 2], [76, 32, 1]], { dry: 0.75, strands: 4, seed: 7 })}" fill="${INK}" opacity=".28" ${e}/>`;
  if (mood === 'working') return `<g opacity=".35" ${e}><path d="${brush([[30, 74, 0.4], [16, 76, 2], [2, 78, 0.3]])}" fill="${INK}"/><path d="${brush([[34, 96, 0.4], [18, 98, 2.2], [4, 100, 0.3]])}" fill="${INK}"/></g>`;
  if (mood === 'break') return `<g fill="${INK}" opacity=".5" ${e}><path d="${brush([[150, 46, 0.5], [160, 44, 2.2], [150, 58, 2], [164, 56, 0.5]])}"/><path d="${brush([[170, 26, 0.4], [176, 25, 1.5], [170, 34, 1.3], [178, 33, 0.4]])}"/></g>`;
  if (mood === 'nudging') return `<g fill="${SEAL}" ${e}><path d="${brush([[168, 22, 5], [165, 46, 1]])}"/><circle cx="164" cy="56" r="4.2"/></g>`;
  if (mood === 'celebrating') return [[34, 40, 4.5, SUMI], [168, 40, 3.6, SEAL], [156, 16, 2.2, SUMI], [22, 76, 2.4, SEAL], [180, 74, 2, SUMI], [52, 14, 1.8, SUMI]].map(([x, y, r, c]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" ${e}/>`).join('');
  return '';
}

function seal(u) {
  return `<g transform="translate(164 158) rotate(-4)" filter="url(#edge${u})"><rect width="11" height="13" rx="1" fill="${SEAL}" opacity=".85"/>` +
    `<path d="M3 3.5h5M5.5 3.5v6M3 9.5h5.5M3 6.5h2" fill="none" stroke="${PAPER}" stroke-width="1.1"/></g>`;
}

function draw(mood, u) {
  return defs(u) + extras(mood, u) + seal(u) +
    `<ellipse cx="100" cy="${POSE[mood].y + 74}" rx="${mood === 'celebrating' ? 22 : 34}" ry="3.6" fill="${INK}" opacity=".16" filter="url(#b1${u})"/>`.replace(/cy="[^"]+"/, `cy="188"`) +
    bird(mood, u);
}

const DISC = { idle: '#F3EADB', working: '#E4EEE2', focus: '#C9DCCB', break: '#DEE3EF', nudging: '#F8DCD2', celebrating: '#F6E3AE' };
const GP = {
  idle: { x: 46, y: 58, rot: 0, sx: 1.02, sy: 0.98 },
  working: { x: 50, y: 60, rot: 16, sx: 1.08, sy: 0.9 },
  focus: { x: 46, y: 64, rot: 0, sx: 1.14, sy: 0.84 },
  break: { x: 46, y: 60, rot: -12, sx: 1, sy: 1 },
  nudging: { x: 46, y: 56, rot: -6, sx: 0.9, sy: 1.12 },
  celebrating: { x: 46, y: 56, rot: -8, sx: 1, sy: 1 },
};
function badge(mood) {
  const b = (fill, inner) => `<circle cx="82" cy="18" r="17" fill="${fill}" stroke="#fff" stroke-width="4"/>${inner}`;
  return {
    idle: '',
    working: `<path d="${brush([[50, 5, 3.6], [80, 14, 4.2], [95, 44, 3.6], [90, 70, 2.6], [78, 86, 0.6]], 12)}" fill="#3F8A5A"/>`,
    focus: b('#3C6F50', '<circle cx="82" cy="18" r="8" fill="none" stroke="#fff" stroke-width="3.6"/><circle cx="82" cy="18" r="3" fill="#fff"/>'),
    break: b('#4F5F99', '<path d="M75 11h13l-13 14h13" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'),
    nudging: `<circle cx="50" cy="50" r="46" fill="none" stroke="${SEAL}" stroke-width="7"/><g transform="rotate(-5 82 18)"><rect x="66" y="2" width="32" height="32" rx="4" fill="${SEAL}" stroke="#fff" stroke-width="4"/><path d="M82 9v12" stroke="#fff" stroke-width="5.5" stroke-linecap="round"/><circle cx="82" cy="27" r="3.2" fill="#fff"/></g>`,
    celebrating: b('#D99A1E', (() => { let d = ''; for (let i = 0; i < 10; i++) { const a = (Math.PI / 5) * i - Math.PI / 2, rr = i % 2 ? 4.6 : 10.5; d += (i ? 'L' : 'M') + f1(82 + Math.cos(a) * rr) + ' ' + f1(18 + Math.sin(a) * rr); } return `<path d="${d}Z" fill="#fff"/>`; })()),
  }[mood];
}
function glyph(mood, u) {
  const p = GP[mood], B = ball(39, 0.03);
  const cl = `gc${u}`;
  let ey = mood === 'focus' ? -4 : -9, ex = 17;
  let eyeM;
  if (mood === 'break') eyeM = `<path d="${brush([[ex - 7, ey, 1], [ex, ey + 5, 3.2], [ex + 7, ey, 1]])}" fill="${SUMI}"/>`;
  else if (mood === 'celebrating') eyeM = `<path d="${brush([[ex - 7, ey + 4, 1], [ex, ey - 4, 3.4], [ex + 7, ey + 4, 1]])}" fill="${SUMI}"/>`;
  else if (mood === 'focus') eyeM = `<path d="${brush([[ex - 8, ey, 1.4], [ex, ey + 1, 4], [ex + 8, ey - 1, 1.4]])}" fill="${SUMI}"/>`;
  else { const r = mood === 'nudging' ? 9.6 : 8.6; eyeM = `<circle cx="${ex}" cy="${ey}" r="${r}" fill="${SUMI}"/><circle cx="${ex + 3}" cy="${ey - 3.2}" r="2.8" fill="#fff"/>`; }
  const beak = mood === 'break' ? `<path d="${brush([[32, -2, 3.4], [40, 6, 0.6]])}" fill="${SUMI}"/>` : `<path d="${brush([[32, -8, 4], [44, -4, 0.6]])}" fill="${SUMI}"/>`;
  const GLEAF = 'M0 -4 C-8 -10 -26 -2 -36 14 C-22 18 -6 12 2 2 C4 0 3 -3 0 -4Z';
  const wingM = `<g transform="${mood === 'celebrating' ? 'translate(-14 -2) rotate(46)' : 'translate(4 2)'}"><path d="${GLEAF}" fill="#6B5A4B"/>` +
    `<path d="${brush([[-18, 9, 0.6], [-28, 14, 2.6], [-40, 18, 0.4]])}" fill="${SUMI}"/></g>`;
  const motion = mood === 'working' ? `<path d="${brush([[2, 54, 0.4], [10, 55, 2.4], [18, 56, 0.4]])}" fill="${INK}"/><path d="${brush([[4, 68, 0.4], [11, 69, 2.2], [18, 70, 0.4]])}" fill="${INK}"/>` : '';
  return `<defs><clipPath id="${cl}"><path d="${B}"/></clipPath><linearGradient id="gr${u}" x1="-30" y1="-34" x2="30" y2="34" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${SUMI}"/><stop offset="1" stop-color="${INK}" stop-opacity=".55"/></linearGradient><filter id="ge${u}" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.08" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="3"/></filter></defs><circle cx="50" cy="50" r="50" fill="${DISC[mood]}"/>${motion}` +
    `<g transform="translate(${p.x} ${p.y}) rotate(${p.rot}) scale(${p.sx} ${p.sy})">` +
    `<g filter="url(#ge${u})"><path d="${B}" fill="#B0A99F"/><g clip-path="url(#${cl})"><ellipse cx="-16" cy="-14" rx="30" ry="26" fill="#8E877E"/><ellipse cx="8" cy="-28" rx="22" ry="11" fill="${BROWN}" opacity=".7"/><ellipse cx="14" cy="22" rx="22" ry="16" fill="${PAPER}" opacity=".85"/></g>` +
    `<path d="${B}" fill="none" stroke="url(#gr${u})" stroke-width="3.6"/></g>` +
    `<ellipse cx="22" cy="4" rx="7" ry="5" fill="${CHEEK}" opacity=".8"/>${wingM}${eyeM}${beak}</g>` + badge(mood);
}

function icon() {
  const B = ball(40, 0.03);
  return `<circle cx="50" cy="50" r="48" fill="${PAPER}"/><g transform="translate(46 54)"><path d="${B}" fill="#9E978D"/><ellipse cx="14" cy="22" rx="22" ry="14" fill="${PAPER}" opacity=".85"/><path d="${B}" fill="none" stroke="${SUMI}" stroke-width="4"/><circle cx="16" cy="-10" r="9" fill="${SUMI}"/><circle cx="19" cy="-13" r="2.8" fill="#fff"/><path d="${brush([[34, -8, 5], [48, -3, 0.8]])}" fill="${SUMI}"/></g>`;
}

module.exports = {
  name: 'Ink-puff sparrow v7',
  idea: 'A fukura-suzume: head and body are one puffed ball of wet grey wash with a pooled, dried rim, blooms and a soft brown crown wash; a warm leaf-stroke wing with two crisp primaries, a two-stroke tail, twig legs, big bright eyes and a warm cheek. Moods are the puff itself; the pill uses tinted discs and white-rimmed badges, a red seal for nudging.',
  faceBg: DISC.idle,
  draw, glyph, icon, bird, ball, POSE, DISC, badge,
};
