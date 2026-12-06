// Cut-and-torn paper collage plover, v2.
const SAND = '#D49A55';
const CREAM = '#F7EEDC';
const TERRA = '#C85A3A';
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
    const t = (i / n) * Math.PI * 2 + (r() - 0.5) * 0.22;
    const k = 1 + (r() - 0.5) * jit * 2;
    const x = Math.cos(t) * rx * k, y = Math.sin(t) * ry * k;
    pts.push([cx + x * Math.cos(a0) - y * Math.sin(a0), cy + x * Math.sin(a0) + y * Math.cos(a0)]);
  }
  return 'M' + pts.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'Z';
}

// Irregular torn line from (x0,y0) to (x1,y1): low wobble plus a few bigger bites.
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

// Paper piece: rough edge, optional deckled fibre rim, soft mottling, drop shadow.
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

// wing: rotation about the shoulder (positive lifts the tip). ht: head tilt.
const POSE = {
  idle: { lean: 0, hy: 0, ht: 0, wing: 0, sq: 1, lift: 0, eye: 'open' },
  working: { lean: 12, hy: 10, ht: 16, wing: -6, sq: 0.98, lift: 0, eye: 'focus' },
  focus: { lean: 3, hy: 18, ht: 2, wing: -10, sq: 0.84, lift: 0, eye: 'narrow' },
  break: { lean: -5, hy: 2, ht: -18, wing: -14, sq: 0.97, lift: 0, eye: 'sleep' },
  nudging: { lean: -8, hy: -16, ht: -14, wing: 26, sq: 1.08, lift: 0, eye: 'big' },
  celebrating: { lean: -4, hy: -6, ht: -10, wing: 34, sq: 1.04, lift: 20, eye: 'happy' },
};

function eyeMark(kind, x, y, s = 1) {
  const w = 4.4 * s;
  switch (kind) {
    case 'sleep':
      return `<path d="M${x - 7 * s} ${y - 1}q${7 * s} ${7 * s} ${14 * s} 0" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round"/>`;
    case 'happy':
      return `<path d="M${x - 7 * s} ${y + 3}q${7 * s} ${-10 * s} ${14 * s} 0" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round"/>`;
    case 'narrow':
      return `<path d="M${x - 7 * s} ${y + 1}q${7 * s} ${-3 * s} ${14 * s} 0" fill="none" stroke="${INK}" stroke-width="${w * 1.15}" stroke-linecap="round"/>`;
    case 'focus':
      return `<circle cx="${x + 1.5 * s}" cy="${y + 1.5 * s}" r="${6 * s}" fill="${INK}"/><circle cx="${x + 3.6 * s}" cy="${y + 0.6 * s}" r="${1.8 * s}" fill="${FIBRE}"/>`;
    case 'big':
      return `<circle cx="${x}" cy="${y}" r="${8 * s}" fill="${INK}"/><circle cx="${x + 2.6 * s}" cy="${y - 2.8 * s}" r="${2.6 * s}" fill="${FIBRE}"/>`;
    default:
      return `<circle cx="${x}" cy="${y}" r="${6.4 * s}" fill="${INK}"/><circle cx="${x + 2.1 * s}" cy="${y - 2.2 * s}" r="${2 * s}" fill="${FIBRE}"/>`;
  }
}

const BODY = 'M150 112L154 128L148 144L134 156L114 162L94 162L76 157L60 147L48 134L36 120L20 105L38 99L56 92L78 86L102 83L126 86L142 97Z';
const HEAD = snip(140, 78, 38, 36, 15, 8, 0.035);
const CAP = `M90 20H180L172 44L${tear(172, 44, 104, 104, 12, 4, 5)}L96 108L90 108Z`;
const BACK = `M0 40H170V102L154 104L${tear(154, 104, 14, 112, 15, 5, 11)}L0 114Z`;

function draw(mood, uid) {
  const p = POSE[mood];
  const F = (n) => `url(#${n}${uid})`;
  const defs = `<defs>
${paperFilter('pb' + uid, { seed: 3, rough: 1.2 })}
${paperFilter('pc' + uid, { seed: 6, rough: 2.4, deckle: 1.6, sh: 1.6, blur: 1 })}
${paperFilter('ph' + uid, { seed: 9, rough: 1.2, sh: 2.6 })}
${paperFilter('pw' + uid, { seed: 13, rough: 3, deckle: 1.6, sh: 3.2, blur: 1.8 })}
${paperFilter('ps' + uid, { seed: 21, rough: 0.8, sh: 1.4, blur: 0.8, mottle: 0 })}
<clipPath id="hc${uid}"><path d="${HEAD}"/></clipPath>
<clipPath id="bc${uid}"><path d="${BODY}"/></clipPath>
</defs>`;
  const fy = 172 - p.lift;
  const legs =
    mood === 'break'
      ? `<path d="M99 ${fy - 30}L102 ${fy}L118 ${fy}L117 ${fy - 4}L108 ${fy - 4}L105 ${fy - 30}Z" fill="${TERRA}"/>`
      : mood === 'celebrating'
        ? `<path d="M88 ${fy - 28}L76 ${fy - 4}L82 ${fy}L95 ${fy - 26}Z" fill="${TERRA}"/><path d="M110 ${fy - 28}L122 ${fy - 2}L128 ${fy - 6}L117 ${fy - 30}Z" fill="${TERRA}"/>`
        : `<path d="M90 ${fy - 30}L92 ${fy}L105 ${fy}L104 ${fy - 4}L97 ${fy - 4}L96 ${fy - 30}Z" fill="${TERRA}"/><path d="M110 ${fy - 30}L112 ${fy}L126 ${fy}L125 ${fy - 4}L117 ${fy - 4}L116 ${fy - 30}Z" fill="${TERRA}"/>`;
  const bodyT = `translate(100 160) rotate(${p.lean}) scale(${1 / Math.sqrt(p.sq)} ${p.sq}) translate(-100 -160) translate(0 ${-p.lift})`;
  const shadow = `<ellipse cx="104" cy="176" rx="${48 - p.lift}" ry="5" fill="#8A6A4A" opacity="${0.2 - p.lift * 0.005}"/>`;
  const tail = `<path d="M50 114L10 97L17 108L6 118L18 122L46 131Z" fill="${TERRA}"/>`;
  const body = `<path d="${BODY}" fill="${CREAM}"/>`;
  const back = `<g clip-path="url(#bc${uid})"><path d="${BACK}" fill="${SAND}"/></g>`;
  const far = `<g transform="rotate(${p.wing * 1.6} 120 100)"><path d="M122 96C106 86 82 88 60 102C78 110 96 114 112 112C124 110 128 102 122 96Z" fill="#9E4229"/></g>`;
  const wing = `<g transform="rotate(${p.wing * 0.6} 122 108)"><path d="M124 104C108 94 80 96 54 112C74 122 94 128 114 124C126 120 130 110 124 104Z" fill="${TERRA}"/></g>`;
  const head = `<g transform="translate(0 ${p.hy}) rotate(${p.ht} 136 104)">
<g filter="${F('ph')}"><path d="${HEAD}" fill="${CREAM}"/></g>
<g filter="${F('pc')}"><g clip-path="url(#hc${uid})"><path d="${CAP}" fill="${SAND}"/></g></g>
<g filter="${F('ps')}"><path d="M174 77L196 86L173 96Z" fill="${TERRA}"/></g>
${eyeMark(p.eye, 157, 85, 1.15)}
</g>`;
  let extra = '';
  if (mood === 'break')
    extra = `<g filter="${F('ps')}"><path d="M150 20h20l-20 22h20" fill="none" stroke="#7088BF" stroke-width="7" stroke-linejoin="round"/><path d="M178 6h11l-11 12h11" fill="none" stroke="#7088BF" stroke-width="4.5" stroke-linejoin="round"/></g>`;
  if (mood === 'nudging') extra = `<g filter="${F('ps')}"><path d="M178 6L190 7L185 40L176 40Z" fill="${TERRA}"/><path d="${snip(180, 50, 6, 6, 7, 2)}" fill="${TERRA}"/></g>`;
  if (mood === 'celebrating')
    extra = `<g filter="${F('ps')}"><path d="M26 44l8 -12 5 14z" fill="${TERRA}"/><rect x="44" y="14" width="12" height="7" transform="rotate(30 50 18)" fill="${SAND}"/><path d="${snip(176, 30, 6, 6, 7, 3)}" fill="#E8B640"/><path d="M182 118l12 -4 -3 12z" fill="${TERRA}"/><rect x="18" y="70" width="11" height="6" transform="rotate(-20 24 72)" fill="#E8B640"/><rect x="100" y="8" width="10" height="6" transform="rotate(14 104 10)" fill="#E8B640"/></g>`;
  return `${defs}${shadow}
<g filter="${F('ps')}">${legs}</g>
<g transform="${bodyT}">
${p.wing > 10 ? `<g filter="${F('pw')}">${far}</g>` : ''}
<g filter="${F('pc')}">${tail}</g>
<g filter="${F('pb')}">${body}</g>
<g filter="${F('pc')}">${back}</g>
<g filter="${F('pw')}">${wing}</g>
</g>
<g transform="translate(${p.lean * 0.9} ${-p.lift}) translate(100 160) scale(1 ${p.sq}) translate(-100 -160)">${head}</g>
${extra}`;
}

const GHEAD = snip(46, 56, 40, 38, 13, 8, 0.04);
const GCAP = `M0 0H84L78 14L${tear(78, 14, 6, 66, 9, 5, 5)}L0 72Z`;
function glyph(mood, uid) {
  const p = POSE[mood];
  const card = { idle: '#EFE2C8', working: '#EDB98A', focus: '#C7D8C4', break: '#C9D2EA', nudging: '#F2A982', celebrating: '#F5D46A' }[mood];
  const tilt = { idle: 0, working: 12, focus: 0, break: -16, nudging: -14, celebrating: -8 }[mood];
  const dy = { idle: 0, working: 4, focus: 12, break: 2, nudging: -6, celebrating: -2 }[mood];
  return `<defs>${paperFilter('gh' + uid, { seed: 9, rough: 1, sh: 3.4, blur: 1.8, mottle: 0 })}${paperFilter('gc' + uid, { seed: 6, rough: 2, deckle: 1.4, sh: 1.8, blur: 1, mottle: 0 })}${paperFilter('gs' + uid, { seed: 2, rough: 0.6, sh: 1.8, blur: 1, mottle: 0 })}
<clipPath id="c${uid}"><circle cx="50" cy="50" r="50"/></clipPath><clipPath id="k${uid}"><path d="${GHEAD}"/></clipPath></defs>
<circle cx="50" cy="50" r="50" fill="${card}"/>
<g clip-path="url(#c${uid})"><g transform="translate(0 ${dy}) rotate(${tilt} 46 60)">
<g filter="url(#gh${uid})"><path d="${GHEAD}" fill="${CREAM}"/></g>
<g filter="url(#gc${uid})"><g clip-path="url(#k${uid})"><path d="${GCAP}" fill="${SAND}"/></g></g>
<g filter="url(#gs${uid})"><path d="M78 50L100 61L77 74Z" fill="${TERRA}"/></g>
${eyeMark(p.eye, 60, 56, 1.9)}
</g></g>${badge(mood, uid)}`;
}

function badge(mood, uid) {
  const f = `filter="url(#gs${uid})"`;
  if (mood === 'nudging') return `<g ${f}><path d="M70 2L94 4L96 30L72 32Z" fill="${TERRA}"/><path d="M80 7h6l-1 13h-4Z" fill="${FIBRE}"/><circle cx="83" cy="25" r="2.8" fill="${FIBRE}"/></g>`;
  if (mood === 'celebrating') return `<g ${f}><path d="M82 2L87 14L99 16L90 24L93 36L82 29L71 36L74 24L65 16L77 14Z" fill="${TERRA}"/></g>`;
  if (mood === 'break') return `<g ${f}><path d="M74 6h18l-18 18h18" fill="none" stroke="#4F64A0" stroke-width="6.5" stroke-linejoin="round"/></g>`;
  return '';
}

function icon() {
  return glyph('idle', 'icon');
}

module.exports = {
  name: 'XB Paper v6 — torn-crown collage plover',
  idea: 'v6: crown tear runs diagonally from forehead to nape (between v4 hood and v5 strip). v5: cap shrunk to a torn crown over the back of the head so the face is open cream; near wing lifts less and the far wing more for celebrating. v4: rounder body, bigger head, cap tear slanted off the forehead so the eye sits on open cream, far wing appears when the wing lifts, cut-paper badges on the pill. Cream paper bird with a torn sand-paper cap and back laid over it (the deckled tear is the plover marking), terracotta torn wing, cut tail, short beak and paper-strip legs. Soft drop shadows between layers, faint mottling and fibre instead of speckle. Moods move whole pieces.',
  faceBg: '#EFE2C8',
  draw,
  glyph,
  icon,
};
