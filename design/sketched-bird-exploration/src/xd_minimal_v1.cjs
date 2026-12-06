// Pebble plover: one lopsided pebble = head+body, one dot eye, one orange beak nib, one cowlick quill.
const INK = '#47301F';
const BODY_C = '#EBC890';
const BELLY = '#F8EBD2';
const BEAK = '#E57A35';
const DISC = '#F5EDDC';

// local coords: origin = ground point under the pebble, beak faces right
const PEBBLE = 'M50 -66 C52 -92 34 -110 6 -110 C-26 -110 -48 -90 -52 -62 C-54 -48 -62 -36 -80 -27 C-64 -18 -48 -4 -18 -1 C22 2 52 -14 56 -36 C58 -46 50 -54 50 -66Z';
const BELLY_P = 'M54 -40 C50 -14 24 -2 -10 -2 C-30 -2 -40 -8 -46 -14 C-20 -12 20 -18 54 -40Z';
const WING = 'M-30 -56 C-12 -62 8 -56 14 -42 C2 -34 -18 -34 -40 -40 C-36 -46 -34 -52 -30 -56Z';

const grain = (id) =>
  `<filter id="${id}" x="-15%" y="-15%" width="130%" height="130%"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="7" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.2 1.55" result="a"/><feComposite in="SourceGraphic" in2="a" operator="in"/></filter>`;

// marker outline: thin line all round, heavier pressure on the lower/back side, one lift
const outline = (d, s) =>
  `<path d="${d}" pathLength="100" fill="none" stroke="${INK}" stroke-width="${3.4 * s}" stroke-dasharray="0 2 61 3 34 0"/>` +
  `<path d="${d}" pathLength="100" fill="none" stroke="${INK}" stroke-width="${6.2 * s}" stroke-dasharray="0 30 30 100"/>`;

const POSE = {
  idle: { t: '', sx: 1, sy: 1 },
  working: { t: 'rotate(14)', sx: 1.06, sy: 0.94 },
  focus: { t: '', sx: 1.14, sy: 0.78 },
  break: { t: 'rotate(-12)', sx: 1.04, sy: 0.92 },
  nudging: { t: 'translate(0 -6) rotate(-6)', sx: 0.9, sy: 1.16 },
  celebrating: { t: 'translate(0 -22) rotate(-8)', sx: 0.96, sy: 1.06 },
};

const TUFT = {
  idle: 'M4 -108 C2 -122 10 -130 18 -126',
  working: 'M0 -108 C-8 -118 -18 -120 -26 -116',
  focus: 'M2 -108 C4 -116 6 -122 8 -128',
  break: 'M4 -108 C14 -116 24 -112 26 -102',
  nudging: 'M2 -108 C0 -124 4 -136 2 -146',
  celebrating: 'M4 -108 C0 -124 12 -136 22 -128 C28 -122 20 -114 14 -120',
};

function eyeMark(mood, s) {
  const x = 26, y = -74;
  if (mood === 'break') return `<path d="M${x - 8} ${y} q8 7 16 0" fill="none" stroke="${INK}" stroke-width="${4 * s}" stroke-linecap="round"/>`;
  if (mood === 'celebrating') return `<path d="M${x - 8} ${y + 3} q8 -10 16 0" fill="none" stroke="${INK}" stroke-width="${4 * s}" stroke-linecap="round"/>`;
  if (mood === 'focus') return `<path d="M${x - 8} ${y} h16" fill="none" stroke="${INK}" stroke-width="${5 * s}" stroke-linecap="round"/>`;
  const r = mood === 'nudging' ? 8 : 6.4;
  return `<ellipse cx="${x}" cy="${y}" rx="${r * 0.86}" ry="${r}" fill="${INK}"/>`;
}

function legs(mood, s) {
  const st = `stroke="${INK}" stroke-width="${3.4 * s}" fill="none" stroke-linecap="round" stroke-linejoin="round"`;
  if (mood === 'focus') return '';
  if (mood === 'celebrating') return `<path d="M-6 -2 l-6 12 l6 4 M14 -2 l8 12 l8 0" ${st}/>`;
  if (mood === 'break') return `<path d="M6 -2 l0 18 M-2 16 h14" ${st}/>`;
  if (mood === 'working') return `<path d="M-6 -2 l-12 18 M14 -2 l6 18 M-24 16 h10 M18 16 h10" ${st}/>`;
  return `<path d="M-6 -2 l-2 18 M14 -2 l2 18 M-14 16 h10 M14 16 h10" ${st}/>`;
}

function pebble(mood, uid, s, { wing = true } = {}) {
  const p = POSE[mood];
  const cl = 'c' + uid;
  const fly = mood === 'celebrating';
  const w = wing
    ? fly
      ? `<g transform="rotate(-70 -30 -50)"><path d="${WING}" fill="${BODY_C}"/>${outline(WING, s * 0.8)}</g>`
      : `<path d="${WING}" fill="#D9AE70"/><path d="${WING}" pathLength="100" fill="none" stroke="${INK}" stroke-width="${2.6 * s}" stroke-dasharray="0 4 70 100" stroke-linecap="round"/>`
    : '';
  return `<defs><clipPath id="${cl}"><path d="${PEBBLE}"/></clipPath></defs>
<g transform="${p.t}">
${mood === 'celebrating' ? '' : `<g transform="translate(0 ${mood === 'focus' ? 0 : 0})">${legs(mood, s)}</g>`}
${mood === 'celebrating' ? legs(mood, s) : ''}
<g transform="scale(${p.sx} ${p.sy})">
<path d="${PEBBLE}" fill="${BODY_C}" transform="translate(-2.5 2)"/>
<g clip-path="url(#${cl})"><path d="${BELLY_P}" fill="${BELLY}" transform="translate(-2 1)"/></g>
${fly ? '' : w}
${outline(PEBBLE, s)}
<path d="${TUFT[mood]}" fill="none" stroke="${INK}" stroke-width="${4 * s}" stroke-linecap="round"/>
<path d="M50 -72 L68 -66 L51 -60Z" fill="${BEAK}" stroke="${INK}" stroke-width="${1.6 * s}" stroke-linejoin="round"/>
${eyeMark(mood, s)}
${fly ? w : ''}
</g></g>`;
}

const extras = (mood) => {
  if (mood === 'break') return `<g fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"><path d="M150 40h12l-12 14h12"/><path d="M170 24h8l-8 9h8" stroke-width="2.8"/></g>`;
  if (mood === 'nudging') return `<g fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"><path d="M160 46 l10 -8 M164 60 l14 -2 M156 34 l4 -12"/></g>`;
  if (mood === 'celebrating') return `<g fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"><path d="M40 40 l-6 -10 M30 54 l-12 -4 M166 40 l8 -10 M172 56 l12 -2"/></g>`;
  return '';
};

module.exports = {
  name: 'XD minimal v1 — pebble plover',
  idea: 'One lopsided pebble is the whole bird: dot eye, orange nib, one cowlick quill that carries the mood. The whole silhouette leans, squashes, stretches or hops.',
  faceBg: DISC,
  draw(mood, uid) {
    const f = 'g' + uid;
    return `<defs>${grain(f)}</defs><ellipse cx="100" cy="186" rx="${mood === 'celebrating' ? 30 : 46}" ry="4" fill="#E6D9BE"/>
<g transform="translate(100 172)"><g filter="url(#${f})">${pebble(mood, uid, 1)}</g></g>${extras(mood)}`;
  },
  glyph(mood, uid) {
    const f = 'g' + uid;
    return `<defs>${grain(f)}</defs><circle cx="50" cy="50" r="50" fill="${DISC}"/>
<g transform="translate(48 ${mood === 'celebrating' ? 90 : 84}) scale(0.58)">${pebble(mood, uid, 1.7, { wing: false })}</g>`;
  },
  icon() {
    return `<circle cx="50" cy="50" r="50" fill="${DISC}"/><g transform="translate(48 86) scale(0.62)">${pebble('idle', 'ic', 1.9, { wing: false })}</g>`;
  },
};
