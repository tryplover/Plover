// Round one-body torn-paper plover, v1.
const SAND = '#D49A55';
const CREAM = '#F7EEDC';
const TERRA = '#C85A3A';
const TERRA_D = '#9E4229';
const TOAST = '#A9683A';
const TOAST_D = '#87502C';
const INK = '#2E211B';
const FIBRE = '#FFFBF2';

function rng(seed) {
  let s = seed >>> 0;
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
}
function snip(cx, cy, rx, ry, n, seed, jit = 0.04, rot = 0) {
  const r = rng(seed);
  const a0 = (rot * Math.PI) / 180;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2 + (r() - 0.5) * 0.12;
    const k = 1 + (r() - 0.5) * jit * 2;
    const x = Math.cos(t) * rx * k, y = Math.sin(t) * ry * k;
    pts.push([cx + x * Math.cos(a0) - y * Math.sin(a0), cy + x * Math.sin(a0) + y * Math.cos(a0)]);
  }
  return 'M' + pts.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'Z';
}
function tear(x0, y0, x1, y1, n, amp, seed) {
  const r = rng(seed);
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
  const out = [];
  let drift = 0;
  for (let i = 1; i < n; i++) {
    const t = i / n;
    drift = drift * 0.6 + (r() - 0.5) * amp;
    const o = drift + Math.sin(t * Math.PI * 2.3 + seed) * amp * 0.4;
    out.push(`${(x0 + dx * t + nx * o).toFixed(1)} ${(y0 + dy * t + ny * o).toFixed(1)}`);
  }
  return out.join('L');
}
function paperFilter(id, { seed = 1, rough = 1.2, deckle = 0, sh = 2, blur = 1.4, mottle = 1 } = {}) {
  const fibre = deckle
    ? `<feMorphology in="cut" operator="dilate" radius="${deckle}" result="dil"/>
<feTurbulence type="fractalNoise" baseFrequency="0.5" numOctaves="2" seed="${seed + 7}" result="t2"/>
<feDisplacementMap in="dil" in2="t2" scale="${deckle * 3.2}" xChannelSelector="R" yChannelSelector="G" result="fray"/>
<feFlood flood-color="${FIBRE}"/><feComposite in2="fray" operator="in" result="fibre"/>`
    : '';
  const base = deckle ? 'fray' : 'cut';
  const mot = mottle
    ? `<feTurbulence type="fractalNoise" baseFrequency="0.035 0.06" numOctaves="3" seed="${seed + 3}" result="m"/>
<feColorMatrix in="m" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  ${0.9 * mottle} 0 0 0 ${-0.42 * mottle}" result="m2"/>
<feComposite in="m2" in2="cut" operator="in" result="light"/>
<feTurbulence type="fractalNoise" baseFrequency="0.03 0.6" numOctaves="1" seed="${seed + 5}" result="f"/>
<feColorMatrix in="f" type="matrix" values="0 0 0 0 0.3  0 0 0 0 0.18  0 0 0 0 0.08  ${0.5 * mottle} 0 0 0 ${-0.3 * mottle}" result="f2"/>
<feComposite in="f2" in2="cut" operator="in" result="fib"/>`
    : '';
  return `<filter id="${id}" x="-25%" y="-25%" width="150%" height="150%" color-interpolation-filters="sRGB">
<feTurbulence type="fractalNoise" baseFrequency="0.08" numOctaves="3" seed="${seed}" result="t"/>
<feDisplacementMap in="SourceGraphic" in2="t" scale="${rough}" xChannelSelector="R" yChannelSelector="G" result="cut"/>
${fibre}
<feGaussianBlur in="${base}" stdDeviation="${blur}" result="b"/><feOffset dx="${sh * 0.4}" dy="${sh}" result="o"/>
<feFlood flood-color="#4A2E1A" flood-opacity="0.34"/><feComposite in2="o" operator="in" result="shadow"/>
${mot}
<feMerge><feMergeNode in="shadow"/>${deckle ? '<feMergeNode in="fibre"/>' : ''}<feMergeNode in="cut"/>${mottle ? '<feMergeNode in="light"/><feMergeNode in="fib"/>' : ''}</feMerge>
</filter>`;
}

// sx/sy: squash-stretch about the feet. lean: rotation about the feet. lift: hop.
const POSE = {
  idle: { lean: 0, sx: 1, sy: 1, lift: 0, wing: 0, eye: 'open', feet: 'two' },
  working: { lean: 18, sx: 1.03, sy: 0.96, lift: 0, wing: -14, eye: 'ahead', feet: 'stride' },
  focus: { lean: 0, sx: 1.14, sy: 0.82, lift: 0, wing: -4, eye: 'slit', feet: 'none' },
  break: { lean: -12, sx: 1, sy: 0.96, lift: 0, wing: 8, eye: 'sleep', feet: 'one' },
  nudging: { lean: -4, sx: 0.9, sy: 1.12, lift: 8, wing: 22, eye: 'big', feet: 'two' },
  celebrating: { lean: -6, sx: 1, sy: 1.03, lift: 22, wing: 0, up: 1, eye: 'happy', feet: 'tuck' },
};

const CX = 100, CY = 102, R = 58;
const BODY = snip(CX, CY, R + 2, R, 26, 4, 0.025);
const BACK = `M0 0H140L${tear(140, 38, 30, 142, 16, 6, 11)}L0 150Z`;
const WING = 'M104 110C94 100 74 102 56 116C66 130 84 138 100 132C110 128 112 118 104 110Z';
const WING_UP = 'M104 104C98 86 80 58 50 30C46 52 54 84 78 108C88 116 104 114 104 104Z';
const BEAK = 'M154 94L169 98Q173 102 169 107L154 111Z';
const TAIL = 'M48 120L22 112L30 124L20 134L50 136Z';

function eyeMark(kind, x, y, s = 1) {
  const w = 4.6 * s;
  switch (kind) {
    case 'sleep':
      return `<path d="M${x - 7 * s} ${y - 1}q${7 * s} ${7 * s} ${14 * s} 0" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round"/>`;
    case 'happy':
      return `<path d="M${x - 7 * s} ${y + 3}q${7 * s} ${-10 * s} ${14 * s} 0" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round"/>`;
    case 'slit':
      return `<path d="M${x - 8 * s} ${y + 1}h${16 * s}" fill="none" stroke="${INK}" stroke-width="${w * 1.2}" stroke-linecap="round"/>`;
    case 'ahead':
      return `<circle cx="${x}" cy="${y}" r="${6.6 * s}" fill="${INK}"/><circle cx="${x + 3.4 * s}" cy="${y - 1.4 * s}" r="${2.1 * s}" fill="${FIBRE}"/>`;
    case 'set':
      return `<path d="M${x - 6.6 * s} ${y - 2 * s}h${13.2 * s}a${6.6 * s} ${6.6 * s} 0 0 1 ${-13.2 * s} 0Z" fill="${INK}"/>`;
    case 'big':
      return `<circle cx="${x}" cy="${y}" r="${8.4 * s}" fill="${INK}"/><circle cx="${x + 2.8 * s}" cy="${y - 3 * s}" r="${2.8 * s}" fill="${FIBRE}"/>`;
    default:
      return `<circle cx="${x}" cy="${y}" r="${6.6 * s}" fill="${INK}"/><circle cx="${x + 2.2 * s}" cy="${y - 2.3 * s}" r="${2.1 * s}" fill="${FIBRE}"/>`;
  }
}

function feet(kind, fy) {
  const leg = (x, dx = 0) => `<path d="M${x} ${fy - 24}L${x + 2 + dx} ${fy}L${x + 16 + dx} ${fy}L${x + 15 + dx} ${fy - 4}L${x + 7 + dx} ${fy - 4}L${x + 6} ${fy - 24}Z" fill="${TERRA}"/>`;
  if (kind === 'none') return '';
  if (kind === 'one') return leg(98);
  if (kind === 'stride') return leg(84, -8) + leg(108, 6);
  if (kind === 'tuck') return `<path d="M86 ${fy - 26}L80 ${fy - 10}L86 ${fy - 8}L92 ${fy - 24}Z" fill="${TERRA}"/><path d="M110 ${fy - 26}L116 ${fy - 10}L122 ${fy - 12}L116 ${fy - 26}Z" fill="${TERRA}"/>`;
  return leg(86) + leg(106);
}

function draw(mood, uid) {
  const p = POSE[mood];
  const F = (n) => `url(#${n}${uid})`;
  const defs = `<defs>
${paperFilter('pb' + uid, { seed: 3, rough: 1.4, deckle: 1.2, sh: 3, blur: 1.8 })}
${paperFilter('pc' + uid, { seed: 6, rough: 2.4, deckle: 1.6, sh: 1.6, blur: 1 })}
${paperFilter('pw' + uid, { seed: 13, rough: 3, deckle: 1.4, sh: 3, blur: 1.6 })}
${paperFilter('ps' + uid, { seed: 21, rough: 0.8, sh: 1.4, blur: 0.8, mottle: 0 })}
<clipPath id="bc${uid}"><path d="${BODY}"/></clipPath>
</defs>`;
  const fy = 174;
  const T = `translate(0 ${-p.lift}) translate(100 ${fy - 14}) rotate(${p.lean}) scale(${p.sx} ${p.sy}) translate(-100 ${-(fy - 14)})`;
  const shadow = `<ellipse cx="102" cy="176" rx="${50 - p.lift * 0.8}" ry="5" fill="#8A6A4A" opacity="${0.22 - p.lift * 0.005}"/>`;
  const far = false ? `<g filter="${F('pw')}"><g transform="rotate(22 104 104)"><path d="${WING_UP}" fill="${TOAST_D}"/></g></g>` : '';
  const wing = `<g filter="${F('pw')}"><g transform="rotate(${p.wing} 110 112)"><path d="${p.up ? WING_UP : WING}" fill="${TOAST}"/></g></g>`;
  let extra = '';
  if (mood === 'working')
    extra = `<g filter="${F('ps')}"><path d="M14 92h26l-2 5h-24z" fill="${SAND}"/><path d="M6 112h30l-2 5h-28z" fill="${SAND}"/><path d="M16 132h20l-2 4h-18z" fill="${SAND}"/></g>`;
  if (mood === 'break')
    extra = `<g filter="${F('ps')}"><path d="M150 26h18l-18 20h18" fill="none" stroke="#7088BF" stroke-width="7" stroke-linejoin="round"/><path d="M176 10h10l-10 11h10" fill="none" stroke="#7088BF" stroke-width="4.5" stroke-linejoin="round"/></g>`;
  if (mood === 'nudging')
    extra = `<g filter="${F('ps')}"><path d="M174 14L186 15L182 46L173 46Z" fill="${TERRA}"/><path d="${snip(178, 56, 6, 6, 7, 2)}" fill="${TERRA}"/></g>`;
  if (mood === 'celebrating')
    extra = `<g filter="${F('ps')}"><path d="M26 44l8 -12 5 14z" fill="${TERRA}"/><rect x="44" y="14" width="12" height="7" transform="rotate(30 50 18)" fill="${SAND}"/><path d="${snip(170, 26, 6, 6, 7, 3)}" fill="#E8B640"/><path d="M180 110l12 -4 -3 12z" fill="${TERRA}"/><rect x="16" y="86" width="11" height="6" transform="rotate(-20 24 88)" fill="#E8B640"/><rect x="108" y="6" width="10" height="6" transform="rotate(14 112 8)" fill="#E8B640"/></g>`;
  return `${defs}${shadow}
<g transform="translate(0 ${-p.lift})" filter="${F('ps')}">${feet(p.feet, fy)}</g>
<g transform="${T}">
${far}
<g filter="${F('pc')}"><path d="${TAIL}" fill="${TERRA}"/></g>
<g filter="${F('pb')}"><path d="${BODY}" fill="${CREAM}"/></g>
<g filter="${F('pc')}"><g clip-path="url(#bc${uid})"><path d="${BACK}" fill="${SAND}"/></g></g>
${wing}
<g filter="${F('ps')}"><path d="${BEAK}" fill="${TERRA}"/></g>
${eyeMark(p.eye, 134, 88, 1.3)}
</g>
${extra}`;
}

// ---------- 30px glyph: flat paper pieces, one soft shadow each ----------
const DISC = { idle: '#EFE2C8', working: '#F3E3CC', focus: '#C7D8C4', break: '#CDD5EC', nudging: '#F8D2BF', celebrating: '#F7DE8A' };
const GB = snip(46, 51, 29, 28, 18, 4, 0.025);
const GBACK = `M0 0H56L${tear(56, 22, 12, 68, 8, 3.5, 11)}L0 80Z`;
const GPOSE = {
  idle: { lean: 0, sx: 1, sy: 1, dy: 0 },
  working: { lean: 14, sx: 1, sy: 0.97, dy: 2 },
  focus: { lean: 0, sx: 1.16, sy: 0.8, dy: 6 },
  break: { lean: -14, sx: 1, sy: 0.96, dy: 2 },
  nudging: { lean: -4, sx: 0.9, sy: 1.1, dy: -4 },
  celebrating: { lean: -6, sx: 1, sy: 1, dy: -4 },
};
function star(cx, cy, r, fill) {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI / 5) * i - Math.PI / 2, rr = i % 2 ? r * 0.45 : r;
    d += (i ? 'L' : 'M') + (cx + Math.cos(a) * rr).toFixed(1) + ' ' + (cy + Math.sin(a) * rr).toFixed(1);
  }
  return `<path d="${d}Z" fill="${fill}"/>`;
}
function cue(mood, uid) {
  const b = (fill, inner) => `<g filter="url(#gs${uid})"><path d="${snip(81, 19, 17, 17, 14, 5, 0.03)}" fill="${fill}" stroke="#FFFFFF" stroke-width="4"/></g>${inner}`;
  return {
    idle: '',
    working: `<circle cx="50" cy="50" r="45.5" fill="none" stroke="${TERRA}" stroke-opacity="0.22" stroke-width="7"/><circle cx="50" cy="50" r="45.5" fill="none" stroke="${TERRA}" stroke-width="7" stroke-linecap="round" pathLength="100" stroke-dasharray="62 100" transform="rotate(-90 50 50)"/>`,
    focus: b('#3F7A55', '<circle cx="81" cy="19" r="8.5" fill="none" stroke="#fff" stroke-width="4"/><circle cx="81" cy="19" r="3.2" fill="#fff"/>'),
    break: b('#5468A6', '<path d="M74 12h14l-14 14h14" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'),
    nudging: `<circle cx="50" cy="50" r="45.5" fill="none" stroke="${TERRA}" stroke-width="7.5"/>` + b(TERRA, '<path d="M81 9v12" stroke="#fff" stroke-width="6" stroke-linecap="round"/><circle cx="81" cy="29" r="3.4" fill="#fff"/>'),
    celebrating: b('#E09A1E', star(81, 19, 11, '#fff')),
  }[mood];
}
function glyph(mood, uid) {
  const p = POSE[mood], g = GPOSE[mood];
  const T = `translate(0 ${g.dy}) translate(46 78) rotate(${g.lean}) scale(${g.sx} ${g.sy}) translate(-46 -78)`;
  const wing = mood === 'celebrating'
    ? `<path d="M46 52C42 40 32 28 18 22C18 38 26 52 40 60Z" fill="${TOAST}"/>`
    : `<path d="M44 58C38 52 28 53 21 60C26 68 34 71 41 68C47 65 47 61 44 58Z" fill="${TOAST}"/>`;
  const legs = {
    idle: 'M40 76v10h6M52 76v10h6', nudging: 'M40 76v10h6M52 76v10h6', working: 'M40 76l-5 10h6M52 76l5 10h6',
    break: 'M46 76v10h6', focus: '', celebrating: 'M40 76l-3 7M52 76l3 7',
  }[mood];
  const speed = mood === 'working' ? `<path d="M6 42h11M4 54h9M8 66h8" stroke="${SAND}" stroke-width="4.5" stroke-linecap="round"/>` : '';
  return `<defs>
<filter id="gs${uid}" x="-30%" y="-30%" width="160%" height="160%"><feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="1.4" result="c"/><feDropShadow in="c" dx="0.6" dy="1.6" stdDeviation="1" flood-color="#4A2E1A" flood-opacity="0.35"/></filter>
<clipPath id="c${uid}"><circle cx="50" cy="50" r="50"/></clipPath><clipPath id="k${uid}"><path d="${GB}"/></clipPath></defs>
<circle cx="50" cy="50" r="50" fill="${DISC[mood]}"/>
<g clip-path="url(#c${uid})">${speed}<g transform="${T}">
${legs ? `<path d="${legs}" fill="none" stroke="${TERRA}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
<g filter="url(#gs${uid})"><path d="${GB}" fill="${CREAM}"/></g>
<g clip-path="url(#k${uid})"><path d="${GBACK}" fill="${SAND}"/></g>
<g filter="url(#gs${uid})">${wing}</g>
<path d="M73 46L81 48.5Q83.5 52 81 55L73 57Z" fill="${TERRA}"/>
${eyeMark(p.eye, 60, 43, 1.25)}
</g></g>${cue(mood, uid)}`;
}

function icon() {
  return glyph('idle', 'icon');
}

module.exports = {
  name: 'RB Paper v4 — round torn-paper plover',
  idea: 'v4: raised wing is one slim torn piece whose tip clears the ball. v3: wing re-cut in toasted brown so it never reads as a mouth at 30px; bigger eye. v2: glyph bird shrunk to fit the disc with feet, blunt rounded wedge beak, working gets an open forward-looking eye plus lean and speed strips. One round piece of cream paper for head and body, a torn sand sheet laid diagonally over the back and crown, a toasted-brown torn wing, terracotta blunt wedge beak, paper-strip feet. Moods squash, stretch, lean and hop the whole ball.',
  faceBg: '#EFE2C8',
  draw,
  glyph,
  icon,
};
