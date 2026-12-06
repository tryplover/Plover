// Pebble on stilts: a lopsided river stone (sand top, cream belly) on two hairline legs.
const INK = '#3F2A1C';
const SAND = '#D9B37A';
const CREAM = '#FBF3E2';
const BEAK = '#E2763A';
const DISC = '#CFE1E0';

// local coords: origin = point where legs meet body bottom; beak faces right
const STONE = 'M44 -46 C48 -70 31 -85 4 -84 C-22 -83 -40 -70 -48 -52 C-54 -40 -62 -36 -76 -42 C-80 -43 -82 -40 -79 -36 C-70 -20 -58 -10 -44 -5 C-30 1 -8 4 14 2 C38 0 52 -14 50 -28 C49 -34 42 -38 44 -46Z';
const CAP = 'M-90 -100 H70 V-48 C62 -46 52 -49 44 -45 C36 -41 30 -36 22 -36 C14 -36 10 -40 2 -38 C-8 -36 -14 -30 -26 -29 C-38 -28 -46 -33 -58 -30 C-70 -27 -78 -24 -90 -20Z';
const WING = 'M-24 -58 C-44 -66 -66 -84 -72 -106 C-60 -104 -54 -98 -50 -100 C-46 -94 -40 -92 -36 -94 C-28 -84 -18 -74 -12 -62 C-15 -56 -20 -55 -24 -58Z';
const WING_REST = 'M-46 -46 C-34 -54 -12 -56 4 -50 C-8 -42 -30 -38 -46 -46Z';

const grain = (id) =>
  `<filter id="${id}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.55" numOctaves="2" seed="9" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -5 3.9" result="a"/><feComposite in="SourceGraphic" in2="a" operator="in"/></filter>`;
const edge = (id) =>
  `<filter id="${id}" x="-15%" y="-15%" width="130%" height="130%"><feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="1" seed="4"/><feDisplacementMap in="SourceGraphic" scale="1.6"/></filter>`;

const line = (d, w, extra = '') =>
  `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
// marker outline: thin top, heavy belly/back, one lift near the beak
const outline = (d, s) =>
  line(d, 3 * s, 'pathLength="100" stroke-dasharray="0 3 92 5"') + line(d, 5.6 * s, 'pathLength="100" stroke-dasharray="0 34 44 100"');

const POSE = {
  idle: { body: '', L: 42 },
  working: { body: 'rotate(14)', L: 38 },
  focus: { body: 'translate(0 -4) scale(1.12 0.84)', L: 0 },
  break: { body: 'rotate(-14)', L: 42 },
  nudging: { body: 'rotate(-10) scale(0.92 1.1)', L: 60 },
  celebrating: { body: 'rotate(-14)', L: 0 },
};

function legs(mood, s, lw) {
  const w = lw || 3.2 * s;
  const L = POSE[mood].L;
  if (mood === 'focus') return '';
  if (mood === 'celebrating') return line('M-8 -2 l-6 22 l-9 3 M12 -2 l8 22 l9 1', w);
  if (mood === 'working') return line(`M-6 -2 L-24 ${L} l-9 1 M12 -2 L22 ${L} l9 0`, w);
  if (mood === 'break') return line(`M4 -2 L6 ${L} l10 0 M-10 -2 l-4 14 l12 6`, w);
  return line(`M-8 -2 L-9 ${L} l-8 0 M10 -2 L11 ${L} l9 0`, w);
}

function eye(mood, s) {
  const x = 24, y = -58;
  if (mood === 'break') return line(`M${x - 7} ${y} q7 6 14 0`, 3.8 * s);
  if (mood === 'celebrating') return line(`M${x - 7} ${y + 3} q7 -9 14 0`, 3.8 * s);
  if (mood === 'focus') return line(`M${x - 7} ${y} h14`, 4.6 * s);
  const r = mood === 'nudging' ? 7.6 : 6;
  return `<ellipse cx="${x}" cy="${y}" rx="${r * 0.85}" ry="${r}" fill="${INK}"/>`;
}

function bird(mood, uid, s, { wing = true, lw } = {}) {
  const cl = 'c' + uid;
  const fly = mood === 'celebrating';
  const wingSvg = fly
    ? `<path d="${WING}" fill="${SAND}" transform="translate(-2 1.5)"/>${outline(WING, s * 0.8)}`
    : wing ? `<path d="${WING_REST}" fill="#C4975C" transform="translate(-1 1)"/>` + line(WING_REST, 2 * s, 'pathLength="100" stroke-dasharray="0 52 40 100"') : '';
  const gr = 'r' + uid;
  return `<defs><clipPath id="${cl}"><path d="${STONE}"/></clipPath>${s < 1.5 ? grain(gr) : ''}</defs>
${legs(mood, s, lw)}
<g transform="${POSE[mood].body}">
<path d="${STONE}" fill="${CREAM}" transform="translate(-2 1.5)"/>
<g clip-path="url(#${cl})"><path d="${CAP}" fill="${SAND}" transform="translate(-3 2)" ${s < 1.5 ? `filter="url(#${gr})"` : ''}/></g>
${fly ? '' : wingSvg}
${outline(STONE, s)}
<path d="M44 -56 L60 -51 L45 -46Z" fill="${BEAK}"/>
${eye(mood, s)}
${fly ? wingSvg : ''}
</g>`;
}

const extras = (mood) => {
  const g = (d, w = 3.5) => `<g fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></g>`;
  if (mood === 'break') return g('M150 44h12l-12 14h12 M170 28h8l-8 9h8');
  if (mood === 'nudging') return g('M164 54 l12 -8 M168 70 l14 -1 M158 40 l5 -12', 4);
  if (mood === 'celebrating') return g('M44 50 l-6 -10 M34 64 l-12 -4 M160 44 l8 -10 M168 60 l12 -2');
  return '';
};

const GROUND = { idle: 42, working: 39, focus: 0, break: 42, nudging: 60, celebrating: 0 };
const LIFT = { celebrating: -30 };
const FLIP = (m) => (m === 'break' ? ' scale(-1 1)' : '');

module.exports = {
  name: 'XD minimal v5 — comma on stilts',
  idea: 'A lopsided river stone with one upturned tail flick (a comma) (sand back, cream belly) balanced on two hairline legs. Mood lives in the legs and the tilt: stride, sit as a loaf, turn away on one leg for a break, tiptoe, jump with the wing up. The 30px glyph is the whole bird, not a face crop.',
  faceBg: DISC,
  draw(mood, uid) {
    const f = 'e' + uid;
    const gy = 180 - GROUND[mood] + (LIFT[mood] || 0);
    return `<defs>${edge(f)}</defs><ellipse cx="100" cy="182" rx="${mood === 'celebrating' ? 28 : 40}" ry="4" fill="#E6D9BE"/>
<g transform="translate(100 ${gy}) scale(1.15)${FLIP(mood)}" filter="url(#${f})">${bird(mood, uid, 0.85)}</g>${extras(mood)}`;
  },
  glyph(mood, uid) {
    const k = 0.54;
    const y = mood === 'celebrating' ? 72 : mood === 'focus' ? 70 : 84 - GROUND[mood] * k;
    return `<circle cx="50" cy="50" r="50" fill="${DISC}"/><g transform="translate(${mood === 'break' ? 54 : 48} ${y}) scale(${k})${FLIP(mood)}">${bird(mood, uid, 2, { wing: false, lw: 7.6 })}</g>`;
  },
  icon() {
    return `<circle cx="50" cy="50" r="50" fill="${DISC}"/><g transform="translate(47 72) scale(0.66)">${bird('focus', 'ic', 2.4, { wing: false })}</g>`;
  },
};
