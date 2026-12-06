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
<feTurbulence type="fractalNoise" baseFrequency="0.02 0.9" numOctaves="1" seed="${seed + 5}" result="f"/>
<feColorMatrix in="f" type="matrix" values="0 0 0 0 0.3  0 0 0 0 0.18  0 0 0 0 0.08  ${0.7 * mottle} 0 0 0 ${-0.36 * mottle}" result="f2"/>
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
  working: { lean: 12, hy: 6, ht: 12, wing: -6, sq: 0.98, lift: 0, eye: 'focus' },
  focus: { lean: 3, hy: 18, ht: 2, wing: -10, sq: 0.84, lift: 0, eye: 'narrow' },
  break: { lean: -5, hy: 2, ht: -18, wing: -14, sq: 0.97, lift: 0, eye: 'sleep' },
  nudging: { lean: -8, hy: -16, ht: -14, wing: 38, sq: 1.08, lift: 0, eye: 'big' },
  celebrating: { lean: -4, hy: -6, ht: -10, wing: 70, sq: 1.04, lift: 20, eye: 'happy' },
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
      return `<path d="M${x - 6.5 * s} ${y - 1 * s}h${13 * s}a${6.5 * s} ${6.5 * s} 0 0 1 ${-13 * s} 0Z" fill="${INK}"/>`;
    case 'big':
      return `<circle cx="${x}" cy="${y}" r="${8 * s}" fill="${INK}"/><circle cx="${x + 2.6 * s}" cy="${y - 2.8 * s}" r="${2.6 * s}" fill="${FIBRE}"/>`;
    default:
      return `<circle cx="${x}" cy="${y}" r="${6.4 * s}" fill="${INK}"/><circle cx="${x + 2.1 * s}" cy="${y - 2.2 * s}" r="${2 * s}" fill="${FIBRE}"/>`;
  }
}

// Torn sand cap over a cream head: the tear runs just above the eye.
const CAP = 'M92 96C94 70 112 44 140 42C160 42 174 54 178 70L170 66L164 72L156 66L148 70L140 64L132 70L122 66L114 74L106 72L100 82Z';

function draw(mood, uid) {
  const p = POSE[mood];
  const F = (n) => `url(#${n}${uid})`;
  const defs = `<defs>
${paperFilter('pb' + uid, { seed: 3, rough: 1.2 })}
${paperFilter('pc' + uid, { seed: 6, rough: 3, deckle: 1.6, sh: 1.6, blur: 1 })}
${paperFilter('ph' + uid, { seed: 9, rough: 1.2, sh: 2.6 })}
${paperFilter('pw' + uid, { seed: 13, rough: 3, deckle: 1.6, sh: 3.2, blur: 1.8 })}
${paperFilter('ps' + uid, { seed: 21, rough: 0.8, sh: 1.4, blur: 0.8, mottle: 0 })}
<clipPath id="hc${uid}"><path d="${snip(138, 74, 38, 35, 15, 8, 0.035)}"/></clipPath>
<clipPath id="bc${uid}"><path d="${snip(92, 122, 56, 42, 17, 4, 0.03)}"/></clipPath>
</defs>`;
  const fy = 170 - p.lift;
  const legs =
    mood === 'break'
      ? `<path d="M95 ${fy - 32}L98 ${fy}L114 ${fy}L113 ${fy - 4}L104 ${fy - 4}L101 ${fy - 32}Z" fill="${TERRA}"/>`
      : mood === 'celebrating'
        ? `<path d="M84 ${fy - 30}L72 ${fy - 4}L78 ${fy}L91 ${fy - 28}Z" fill="${TERRA}"/><path d="M106 ${fy - 30}L118 ${fy - 2}L124 ${fy - 6}L113 ${fy - 32}Z" fill="${TERRA}"/>`
        : `<path d="M84 ${fy - 32}L86 ${fy}L99 ${fy}L98 ${fy - 4}L91 ${fy - 4}L90 ${fy - 32}Z" fill="${TERRA}"/><path d="M104 ${fy - 32}L106 ${fy}L120 ${fy}L119 ${fy - 4}L111 ${fy - 4}L110 ${fy - 32}Z" fill="${TERRA}"/>`;
  const bodyT = `translate(100 150) rotate(${p.lean}) scale(${1 / Math.sqrt(p.sq)} ${p.sq}) translate(-100 -150) translate(0 ${-p.lift})`;
  const shadow = `<ellipse cx="100" cy="174" rx="${44 - p.lift * 0.9}" ry="5" fill="#8A6A4A" opacity="${0.2 - p.lift * 0.005}"/>`;
  const tail = `<path d="M50 112L14 96L22 108L10 116L22 122L48 132Z" fill="${SAND}"/>`;
  const body = `<path d="${snip(92, 122, 56, 42, 17, 4, 0.03)}" fill="${CREAM}"/>`;
  const back = `<g clip-path="url(#bc${uid})"><path d="M20 70H170V112L160 108L152 116L142 110L132 118L120 112L110 120L98 114L86 122L74 116L62 124L50 118L38 126L20 124Z" fill="${SAND}"/></g>`;
  const wing = `<g transform="rotate(${-p.wing} 118 112)"><path d="M120 106C104 96 78 98 52 114C72 124 92 130 112 126C124 122 128 112 120 106Z" fill="${TERRA}"/></g>`;
  const head = `<g transform="translate(0 ${p.hy}) rotate(${p.ht} 132 92)">
<g filter="${F('ph')}"><path d="${snip(138, 74, 38, 35, 15, 8, 0.035)}" fill="${CREAM}"/></g>
<g filter="${F('pc')}"><g clip-path="url(#hc${uid})"><path d="${CAP}" fill="${SAND}"/></g></g>
<g filter="${F('ps')}"><path d="M172 72L190 79L171 86Z" fill="${TERRA}"/></g>
${eyeMark(p.eye, 154, 80)}
</g>`;
  let extra = '';
  if (mood === 'break')
    extra = `<g filter="${F('ps')}"><path d="M150 20h20l-20 22h20" fill="none" stroke="#7088BF" stroke-width="7" stroke-linejoin="round"/><path d="M178 6h11l-11 12h11" fill="none" stroke="#7088BF" stroke-width="4.5" stroke-linejoin="round"/></g>`;
  if (mood === 'nudging') extra = `<g filter="${F('ps')}"><path d="M178 6L190 7L185 40L176 40Z" fill="${TERRA}"/><path d="${snip(180, 50, 6, 6, 7, 2)}" fill="${TERRA}"/></g>`;
  if (mood === 'celebrating')
    extra = `<g filter="${F('ps')}"><path d="M26 44l8 -12 5 14z" fill="${TERRA}"/><rect x="44" y="14" width="12" height="7" transform="rotate(30 50 18)" fill="${SAND}"/><path d="${snip(176, 30, 6, 6, 7, 3)}" fill="#E8B640"/><path d="M182 104l12 -4 -3 12z" fill="${TERRA}"/><rect x="18" y="80" width="11" height="6" transform="rotate(-20 24 82)" fill="#E8B640"/><rect x="100" y="8" width="10" height="6" transform="rotate(14 104 10)" fill="#E8B640"/></g>`;
  return `${defs}${shadow}
<g filter="${F('ps')}">${legs}</g>
<g transform="${bodyT}">
<g filter="${F('pc')}">${tail}</g>
<g filter="${F('pb')}">${body}</g>
<g filter="${F('pc')}">${back}</g>
<g filter="${F('pw')}">${wing}</g>
</g>
<g transform="translate(${p.lean * 1.6} ${-p.lift}) translate(100 150) scale(1 ${p.sq}) translate(-100 -150)">${head}</g>
${extra}`;
}

const GCAP = 'M0 0H100V44L92 40L84 46L74 40L66 47L56 41L46 48L36 42L26 50L14 44L0 52Z';
function glyph(mood, uid) {
  const p = POSE[mood];
  const card = { idle: '#EFE2C8', working: '#F0CFAE', focus: '#C7D8C4', break: '#C9D2EA', nudging: '#F2A982', celebrating: '#F5D46A' }[mood];
  const tilt = { idle: 0, working: 12, focus: 0, break: -16, nudging: -14, celebrating: -8 }[mood];
  const dy = { idle: 0, working: 4, focus: 12, break: 2, nudging: -6, celebrating: -2 }[mood];
  const head = snip(46, 56, 40, 38, 13, 8, 0.04);
  return `<defs>${paperFilter('gh' + uid, { seed: 9, rough: 1, sh: 3.4, blur: 1.8, mottle: 0 })}${paperFilter('gc' + uid, { seed: 6, rough: 2.4, deckle: 1.3, sh: 1.6, blur: 1, mottle: 0 })}${paperFilter('gs' + uid, { seed: 2, rough: 0.6, sh: 1.8, blur: 1, mottle: 0 })}
<clipPath id="c${uid}"><circle cx="50" cy="50" r="50"/></clipPath><clipPath id="k${uid}"><path d="${head}"/></clipPath></defs>
<circle cx="50" cy="50" r="50" fill="${card}"/>
<g clip-path="url(#c${uid})"><g transform="translate(0 ${dy}) rotate(${tilt} 46 60)">
<g filter="url(#gh${uid})"><path d="${head}" fill="${CREAM}"/></g>
<g filter="url(#gc${uid})"><g clip-path="url(#k${uid})"><path d="${GCAP}" fill="${SAND}"/></g></g>
<g filter="url(#gs${uid})"><path d="M80 52L100 60L79 68Z" fill="${TERRA}"/></g>
${eyeMark(p.eye, 62, 58, 1.55)}
</g></g>`;
}

function icon() {
  return glyph('idle', 'icon');
}

module.exports = {
  name: 'XB Paper v2 — torn-cap collage plover',
  idea: 'Cream paper bird with a torn sand-paper cap and back laid over it (the deckled tear is the plover marking), terracotta torn wing, cut tail, short beak and paper-strip legs. Soft drop shadows between layers, faint mottling and fibre instead of speckle. Moods move whole pieces.',
  faceBg: '#EFE2C8',
  draw,
  glyph,
  icon,
};
