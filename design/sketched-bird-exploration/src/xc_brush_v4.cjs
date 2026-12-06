// Sumi-e brush bird v4: light face, the ink weight lives in one calligraphic contour and the back/wing.
const { brush, dryBrush } = require('./xc_brush_v2.cjs');
const SUMI = '#221F1C';
const MID = '#5C5852';
const WASH = '#86939C';
const WARM = '#D9B48C';
const CHEEK = '#EE8A55';
const SEAL = '#C9392A';
const PAPER = '#F6EFE2';

const defs = (u) => `<defs>
<filter id="edge${u}" x="-20%" y="-20%" width="140%" height="140%">
 <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed="7"/>
 <feDisplacementMap in="SourceGraphic" scale="2.2"/>
</filter>
<filter id="wet${u}" x="-40%" y="-40%" width="180%" height="180%">
 <feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="3" seed="2" result="t"/>
 <feDisplacementMap in="SourceGraphic" in2="t" scale="16" result="d"/>
 <feGaussianBlur in="d" stdDeviation="2" result="b"/>
 <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="5" result="g"/>
 <feColorMatrix in="g" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1.2 0.4" result="gm"/>
 <feComposite in="b" in2="gm" operator="in"/>
</filter>
<linearGradient id="bk${u}" x1="100" y1="62" x2="20" y2="122" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#4E5B66"/><stop offset=".55" stop-color="${WASH}"/><stop offset="1" stop-color="#A9B4BB"/></linearGradient>
<filter id="soft${u}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="3"/></filter>
</defs>`;

const POSE = {
  idle: { tx: 0, ty: 0, rot: 0, head: 0, wing: 0, tail: 0 },
  working: { tx: 6, ty: 8, rot: 16, head: 4, wing: -4, tail: 12 },
  focus: { tx: 0, ty: 18, rot: 2, head: 12, wing: 0, tail: -6, sx: 1.08, sy: 0.84 },
  break: { tx: -2, ty: 8, rot: -6, head: -8, wing: 4, tail: -16, sx: 1.04, sy: 0.94 },
  nudging: { tx: 0, ty: -14, rot: -14, head: -16, wing: 8, tail: 10, sx: 0.94, sy: 1.08 },
  celebrating: { tx: 0, ty: -20, rot: -6, head: -10, wing: 0, tail: 16 },
};

function eyeFor(mood) {
  if (mood === 'break') return `<path d="${brush([[117, 84, 0.6], [124, 89, 2.6], [131, 84, 0.6]])}" fill="${SUMI}"/>`;
  if (mood === 'celebrating') return `<path d="${brush([[117, 88, 0.6], [124, 80, 2.8], [131, 88, 0.6]])}" fill="${SUMI}"/>`;
  if (mood === 'focus') return `<path d="${brush([[116, 86, 1.2], [124, 86, 3.6], [132, 85, 1.2]])}" fill="${SUMI}"/>`;
  const r = mood === 'nudging' ? 7 : 6.2;
  return `<circle cx="124" cy="85" r="${r}" fill="${SUMI}"/><circle cx="126.4" cy="82.4" r="1.9" fill="${PAPER}"/>`;
}

function draw(mood, u) {
  const p = POSE[mood];
  // front contour: crown -> forehead -> chin -> belly, heavy at the forehead, hairline at the belly
  const face = dryBrush([[100, 61, 2.4], [118, 58, 4.6], [138, 70, 6.5], [146, 92, 4.5], [140, 118, 2.6], [120, 142, 1.6], [96, 150, 0.4]], { dry: 0.62, strands: 3, seed: 4 });
  // back: one broad mid-ink sweep from crown down into the tail
  const back = dryBrush([[100, 62, 2], [80, 72, 9], [66, 96, 11], [48, 116, 7], [22, 122, 2]], { dry: 0.55, strands: 6, seed: 2 });
  const crown = brush([[106, 60, 1], [114, 62, 5], [122, 70, 0.6]]);
  const wing = dryBrush([[100, 100, 3], [92, 108, 9], [74, 118, 7], [54, 124, 3], [36, 128, 0.6]], { dry: 0.5, strands: 5, seed: 5 });
  const upWing = dryBrush([[100, 100, 3], [92, 88, 9], [78, 64, 7.5], [64, 44, 3.5], [56, 30, 0.6]], { dry: 0.5, strands: 5, seed: 5 });
  const farWing = dryBrush([[86, 92, 2], [76, 70, 6], [64, 50, 3], [56, 40, 0.5]], { dry: 0.5, strands: 4, seed: 8 });
  const open = mood === 'nudging' || mood === 'celebrating';
  const beak = open
    ? `<path d="${brush([[143, 78, 3.4], [160, 71, 0.4]])}" fill="${SUMI}"/><path d="${brush([[143, 85, 2.4], [157, 89, 0.4]])}" fill="${SUMI}"/>`
    : `<path d="${brush([[142, 80, 4.2], [161, 85, 0.4]])}" fill="${SUMI}"/>`;
  const leg = (x1, y1, x2, y2, toes = true) => `<path d="${brush([[x1, y1, 2.2], [x2, y2, 0.8]])}" fill="${MID}"/>` + (toes ? `<path d="${brush([[x2 - 8, y2 + 1, 0.4], [x2, y2, 1.6], [x2 + 7, y2 + 1, 0.4]])}" fill="${MID}"/>` : '');
  const legs = mood === 'celebrating' ? leg(96, 148, 90, 166, false) + leg(112, 148, 120, 164, false)
    : mood === 'break' ? leg(106, 148, 106, 176) + `<path d="${brush([[96, 148, 2], [88, 156, 1.2], [96, 160, 0.4]])}" fill="${MID}"/>`
      : mood === 'focus' ? leg(96, 160, 95, 176) + leg(112, 160, 114, 176)
        : leg(96, 148, 94, 176) + leg(112, 148, 115, 176);

  let extra = '';
  if (mood === 'focus') extra += `<path d="${dryBrush([[120, 24, 2], [168, 54, 5], [176, 120, 6.5], [132, 170, 5.5], [64, 174, 4.4], [24, 128, 3.4], [28, 62, 2.2], [70, 28, 1.4]], { dry: 0.72, strands: 4, seed: 7 })}" fill="${MID}" opacity=".45"/>`;
  if (mood === 'working') extra += `<path d="${dryBrush([[40, 52, 2.4], [18, 56, 1.4], [2, 58, 0.3]], { dry: 0.3, strands: 3 })}" fill="${MID}" opacity=".5"/><path d="${dryBrush([[30, 74, 2.4], [10, 78, 1.4], [0, 80, 0.3]], { dry: 0.3, strands: 3, seed: 4 })}" fill="${MID}" opacity=".5"/>`;
  if (mood === 'break') extra += `<path d="${brush([[152, 46, 0.5], [162, 44, 2.4], [152, 58, 2.2], [166, 56, 0.5]])}" fill="${WASH}"/><path d="${brush([[172, 26, 0.4], [178, 25, 1.6], [172, 34, 1.4], [180, 33, 0.4]])}" fill="${WASH}"/>`;
  if (mood === 'nudging') extra += `<path d="${brush([[172, 18, 5.4], [168, 44, 1]])}" fill="${SEAL}" filter="url(#edge${u})"/><circle cx="167" cy="54" r="4.4" fill="${SEAL}" filter="url(#edge${u})"/>`;
  if (mood === 'celebrating') extra += [[36, 34, 5, SUMI], [170, 38, 4, SEAL], [158, 16, 2.4, SUMI], [20, 62, 2.6, SEAL], [180, 64, 2, SUMI], [52, 14, 1.8, SUMI], [30, 92, 1.6, SUMI]].map(([x, y, r, c]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" filter="url(#edge${u})"/>`).join('');

  const seal = `<g transform="translate(162 162) rotate(-5)"><rect width="12" height="14" rx="1.4" fill="${SEAL}" filter="url(#edge${u})"/><path d="M3.8 3.6v7.4M3.8 3.6h3.2a2.4 2.4 0 0 1 0 4.8H3.8" fill="none" stroke="${PAPER}" stroke-width="1.5"/></g>`;
  const ox = 100, oy = 150, sx = p.sx || 1, sy = p.sy || 1;
  const fw = mood === 'celebrating' || mood === 'nudging'
    ? `<g class="wing-far" transform="rotate(${mood === 'nudging' ? 30 : 0} 86 92)"><path d="${farWing}" fill="${MID}" filter="url(#edge${u})"/></g>` : '';
  return defs(u) + extra + seal +
    `<ellipse cx="102" cy="182" rx="${mood === 'celebrating' ? 24 : 36}" ry="4" fill="${WASH}" opacity=".2" filter="url(#soft${u})"/>` +
    `<g transform="translate(${p.tx} ${p.ty}) rotate(${p.rot} ${ox} ${oy}) translate(${ox} ${oy}) scale(${sx} ${sy}) translate(${-ox} ${-oy})">` +
    `<g class="legs">${legs}</g>` + fw +
    `<path class="wash" d="M64 110 C64 80 86 62 112 62 C134 62 146 80 146 102 C146 134 126 148 102 148 C80 148 64 134 64 110Z" fill="${WARM}" opacity=".32" filter="url(#wet${u})"/>` +
    `<g class="tail" transform="rotate(${p.tail} 70 100)"><path class="back" d="${back}" fill="url(#bk${u})" filter="url(#edge${u})"/></g>` +
    (mood === 'celebrating' ? `<g class="wing"><path d="${upWing}" fill="${SUMI}" filter="url(#edge${u})"/></g>` : '') +
    `<g class="head" transform="rotate(${p.head} 104 116)">` +
    `<path class="face" d="${face}" fill="${SUMI}" filter="url(#edge${u})"/>` +
        `<ellipse cx="124" cy="102" rx="9" ry="6.5" fill="${CHEEK}" opacity=".7" filter="url(#soft${u})"/>` +
    `<g class="eye">${eyeFor(mood)}</g>${beak}</g>` +
    (mood === 'celebrating' ? '' : `<g class="wing" transform="rotate(${p.wing} 98 102)"><path d="${wing}" fill="${SUMI}" filter="url(#edge${u})"/></g>`) +
    `</g>`;
}

function glyph(mood, u) {
  const T = { idle: [0, 0], working: [14, 4], focus: [8, 8], break: [-6, 10], nudging: [-16, -4], celebrating: [-20, -2] }[mood];
  // bold calligraphic C for the face profile: pressed at the forehead, lifts at the chin
  const face = brush([[22, 26, 1.4], [42, 12, 8], [66, 12, 9], [82, 26, 5], [86, 40, 2], [84, 58, 2.6], [74, 78, 3.4], [56, 90, 0.6]], 12);
  const back = dryBrush([[40, 80, 4], [24, 84, 7], [8, 80, 3], [0, 74, 0.4]], { dry: 0.5, strands: 4, seed: 6 });
  let eye;
  if (mood === 'break') eye = `<path d="${brush([[46, 46, 1.4], [56, 54, 4.6], [66, 46, 1.4]])}" fill="${SUMI}"/>`;
  else if (mood === 'celebrating') eye = `<path d="${brush([[45, 54, 1.4], [56, 42, 4.8], [67, 54, 1.4]])}" fill="${SUMI}"/>`;
  else if (mood === 'focus') eye = `<path d="${brush([[44, 48, 2.2], [56, 48, 5.6], [68, 47, 2.2]])}" fill="${SUMI}"/>`;
  else eye = `<circle cx="56" cy="47" r="${mood === 'nudging' ? 10 : 9}" fill="${SUMI}"/><circle cx="59.5" cy="43.5" r="2.8" fill="${PAPER}"/>`;
  const open = mood === 'nudging' || mood === 'celebrating';
  const beak = open
    ? `<path d="${brush([[84, 38, 5], [100, 28, 0.6]])}" fill="${SUMI}"/><path d="${brush([[84, 50, 4.4], [99, 56, 0.6]])}" fill="${SUMI}"/>`
    : `<path d="${brush([[84, 40, 6.4], [102, 46, 0.6]])}" fill="${SUMI}"/>`;
  let bg = '', front = '';
  if (mood === 'focus') bg = `<path d="${brush([[56, 3, 1], [92, 20, 4], [96, 64, 5.4], [60, 96, 5], [16, 84, 4], [4, 42, 2.6], [26, 10, 1.2]], 10)}" fill="${MID}" opacity=".55"/>`;
  if (mood === 'nudging') front = `<circle cx="84" cy="14" r="12" fill="${SEAL}"/><path d="M84 6.5v10" stroke="${PAPER}" stroke-width="4.6" stroke-linecap="round"/><circle cx="84" cy="22" r="2.5" fill="${PAPER}"/>`;
  if (mood === 'celebrating') front = `<circle cx="86" cy="12" r="6" fill="${SEAL}"/><circle cx="14" cy="18" r="4.4" fill="${SEAL}"/><circle cx="70" cy="4" r="3" fill="${SUMI}"/>`;
  if (mood === 'break') front = `<path d="M76 8h11l-11 11h11" fill="none" stroke="${MID}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (mood === 'working') front = `<path d="${brush([[0, 70, 0.4], [10, 70, 3], [22, 71, 0.4]])}" fill="${MID}"/><path d="${brush([[4, 84, 0.4], [13, 84, 2.6], [24, 85, 0.4]])}" fill="${MID}"/>`;
  return `<circle cx="50" cy="50" r="50" fill="${PAPER}"/>` + bg +
    `<g transform="translate(${mood === 'working' ? 4 : 0} ${T[1] + 6}) rotate(${T[0]} 50 70)">` +
    `<ellipse cx="52" cy="54" rx="32" ry="34" fill="${WARM}" opacity=".4"/><path d="${back}" fill="#4E5B66"/>` +
    `<path d="${face}" fill="${SUMI}"/><ellipse cx="54" cy="66" rx="11" ry="8" fill="${CHEEK}" opacity=".75"/>${eye}${beak}</g>` + front;
}

function icon() {
  const face = brush([[28, 18, 2], [56, 10, 8], [82, 26, 12], [90, 52, 10], [80, 78, 5], [60, 92, 1]], 12);
  return `<circle cx="50" cy="50" r="48" fill="${PAPER}"/><path d="${brush([[34, 18, 3], [14, 38, 10], [8, 66, 9], [16, 88, 1]], 12)}" fill="${WASH}"/><path d="${face}" fill="${SUMI}"/><circle cx="56" cy="50" r="11" fill="${SUMI}"/><path d="${brush([[88, 44, 7], [102, 52, 1]])}" fill="${SUMI}"/><ellipse cx="52" cy="72" rx="11" ry="8" fill="${CHEEK}"/>`;
}

module.exports = {
  name: 'Sumi-e brush bird v4',
  idea: 'The face is one calligraphic C (pressed at the forehead, hairline at the belly); a blue-grey sweep makes back and tail, a dark dry-brush flick the wing; warm wash body, cheek wash, red seal used only for calls to attention.',
  faceBg: PAPER,
  draw, glyph, icon,
};
