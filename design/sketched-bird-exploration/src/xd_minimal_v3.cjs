// Pebble on stilts: a lopsided river stone (sand top, cream belly) on two hairline legs.
const INK = '#3F2A1C';
const SAND = '#D9B37A';
const CREAM = '#FBF3E2';
const BEAK = '#E2763A';
const DISC = '#CFE1E0';

// local coords: origin = point where legs meet body bottom; beak faces right
const STONE = 'M44 -46 C48 -70 30 -84 4 -84 C-24 -84 -44 -70 -52 -48 C-56 -38 -60 -30 -70 -26 C-62 -18 -58 -14 -48 -8 C-34 2 -8 4 14 2 C38 0 52 -14 50 -28 C49 -34 42 -38 44 -46Z';
const CAP = 'M-80 -100 H70 V-50 C58 -46 44 -50 34 -44 C18 -34 0 -40 -14 -36 C-30 -32 -50 -36 -80 -24Z';
const WING = 'M-34 -46 C-16 -54 6 -50 12 -38 C4 -30 -18 -28 -40 -34 C-38 -40 -37 -43 -34 -46Z';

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
  const wingSvg = !wing && !fly
    ? ''
    : fly
      ? `<g transform="rotate(-64 -34 -44)"><path d="${WING}" fill="${SAND}" transform="translate(-2 1.5)"/>${outline(WING, s * 0.75)}</g>`
      : `<path d="${WING}" fill="#C79A5E" transform="translate(-1.5 1.5)"/>${line(WING, 2.4 * s, 'pathLength="100" stroke-dasharray="0 6 66 100"')}`;
  return `<defs><clipPath id="${cl}"><path d="${STONE}"/></clipPath></defs>
${legs(mood, s, lw)}
<g transform="${POSE[mood].body}">
<path d="${STONE}" fill="${CREAM}" transform="translate(-2 1.5)"/>
<g clip-path="url(#${cl})"><path d="${CAP}" fill="${SAND}" transform="translate(-3 2)"/></g>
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
  name: 'XD minimal v3 — pebble on stilts',
  idea: 'A lopsided river stone (sand back, cream belly) balanced on two hairline legs. Mood lives in the legs and the tilt: stride, sit as a loaf, turn away on one leg for a break, tiptoe, jump with the wing up. The 30px glyph is the whole bird, not a face crop.',
  faceBg: DISC,
  draw(mood, uid) {
    const f = 'e' + uid;
    const gy = 180 - GROUND[mood] + (LIFT[mood] || 0);
    return `<defs>${edge(f)}</defs><ellipse cx="100" cy="182" rx="${mood === 'celebrating' ? 28 : 40}" ry="4" fill="#E6D9BE"/>
<g transform="translate(100 ${gy}) scale(1.15)${FLIP(mood)}" filter="url(#${f})">${bird(mood, uid, 0.85)}</g>${extras(mood)}`;
  },
  glyph(mood, uid) {
    const k = 0.5;
    const y = mood === 'celebrating' ? 66 : mood === 'focus' ? 70 : 84 - GROUND[mood] * k;
    return `<circle cx="50" cy="50" r="50" fill="${DISC}"/><g transform="translate(${mood === 'break' ? 54 : 48} ${y}) scale(${k})${FLIP(mood)}">${bird(mood, uid, 2.1, { wing: false, lw: 8 })}</g>`;
  },
  icon() {
    return `<circle cx="50" cy="50" r="50" fill="${DISC}"/><g transform="translate(47 72) scale(0.66)">${bird('focus', 'ic', 2.4, { wing: false })}</g>`;
  },
};
