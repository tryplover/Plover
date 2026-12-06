// Cut-and-torn paper collage plover.
const OCHRE = '#D9A25A';
const CREAM = '#F5E9D2';
const TERRA = '#C9603E';
const INK = '#2E211B';
const FIBRE = '#FCF6EA';

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

// Scissor-cut blob: an ellipse made of short straight snips with small jitter.
function snip(cx, cy, rx, ry, n, seed, jit = 0.06, rot = 0) {
  const r = rng(seed);
  const a0 = (rot * Math.PI) / 180;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2 + (r() - 0.5) * 0.25;
    const k = 1 + (r() - 0.5) * jit * 2;
    const x = Math.cos(t) * rx * k, y = Math.sin(t) * ry * k;
    pts.push([cx + x * Math.cos(a0) - y * Math.sin(a0), cy + x * Math.sin(a0) + y * Math.cos(a0)]);
  }
  return 'M' + pts.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'Z';
}

// cut: scissor edge, slight roughness. torn: deckled pale fibre rim. Both get grain + a drop shadow.
function paperFilter(id, { seed = 1, rough = 1.2, deckle = 0, sh = 2, blur = 1.4, grain = true } = {}) {
  const fibre = deckle
    ? `<feMorphology in="cut" operator="dilate" radius="${deckle}" result="dil"/>
<feTurbulence type="fractalNoise" baseFrequency="0.45" numOctaves="2" seed="${seed + 7}" result="t2"/>
<feDisplacementMap in="dil" in2="t2" scale="${deckle * 3}" xChannelSelector="R" yChannelSelector="G" result="fray"/>
<feFlood flood-color="${FIBRE}"/><feComposite in2="fray" operator="in" result="fibre"/>`
    : '';
  const base = deckle ? 'fray' : 'cut';
  return `<filter id="${id}" x="-25%" y="-25%" width="150%" height="150%" color-interpolation-filters="sRGB">
<feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="3" seed="${seed}" result="t"/>
<feDisplacementMap in="SourceGraphic" in2="t" scale="${rough}" xChannelSelector="R" yChannelSelector="G" result="cut"/>
${fibre}
<feGaussianBlur in="${base}" stdDeviation="${blur}" result="b"/><feOffset dx="${sh * 0.5}" dy="${sh}" result="o"/>
<feFlood flood-color="#4A2E1A" flood-opacity="0.38"/><feComposite in2="o" operator="in" result="shadow"/>
${grain ? `<feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="${seed + 3}" result="g"/>
<feColorMatrix in="g" type="matrix" values="0 0 0 0 0.35 0 0 0 0 0.22 0 0 0 0 0.1 0 0 0 -2.2 1.25" result="g2"/>
<feComposite in="g2" in2="cut" operator="in" result="grain"/>` : ''}
<feMerge><feMergeNode in="shadow"/>${deckle ? '<feMergeNode in="fibre"/>' : ''}<feMergeNode in="cut"/>${grain ? '<feMergeNode in="grain"/>' : ''}</feMerge>
</filter>`;
}

const POSE = {
  idle: { lean: 0, hy: 0, ht: 0, wing: 0, sq: 1, lift: 0, eye: 'open' },
  working: { lean: 10, hy: 4, ht: 8, wing: -10, sq: 1, lift: 0, eye: 'focus' },
  focus: { lean: 4, hy: 16, ht: 4, wing: 14, sq: 0.86, lift: 0, eye: 'narrow' },
  break: { lean: -6, hy: 2, ht: -16, wing: 22, sq: 0.96, lift: 0, eye: 'sleep' },
  nudging: { lean: -6, hy: -14, ht: -12, wing: -55, sq: 1.08, lift: 0, eye: 'big' },
  celebrating: { lean: -4, hy: -6, ht: -8, wing: -95, sq: 1.04, lift: 18, eye: 'happy' },
};

function eyeMark(kind, x, y, s = 1) {
  const w = 4.2 * s;
  switch (kind) {
    case 'sleep':
      return `<path d="M${x - 7 * s} ${y - 1}q${7 * s} ${7 * s} ${14 * s} 0" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round"/>`;
    case 'happy':
      return `<path d="M${x - 7 * s} ${y + 3}q${7 * s} ${-9 * s} ${14 * s} 0" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round"/>`;
    case 'narrow':
      return `<path d="M${x - 7 * s} ${y}h${14 * s}" stroke="${INK}" stroke-width="${w * 1.1}" stroke-linecap="round"/>`;
    case 'focus':
      return `<ellipse cx="${x}" cy="${y + 1}" rx="${5.5 * s}" ry="${4.2 * s}" fill="${INK}"/><path d="M${x - 8 * s} ${y - 5 * s}l${15 * s} ${2 * s}" stroke="${INK}" stroke-width="${w * 0.8}" stroke-linecap="round"/>`;
    case 'big':
      return `<circle cx="${x}" cy="${y}" r="${7.5 * s}" fill="${INK}"/><circle cx="${x + 2.4 * s}" cy="${y - 2.6 * s}" r="${2.4 * s}" fill="${FIBRE}"/>`;
    default:
      return `<circle cx="${x}" cy="${y}" r="${6 * s}" fill="${INK}"/><circle cx="${x + 2 * s}" cy="${y - 2 * s}" r="${1.9 * s}" fill="${FIBRE}"/>`;
  }
}

function draw(mood, uid) {
  const p = POSE[mood];
  const F = (n) => `url(#${n}${uid})`;
  const defs = `<defs>
${paperFilter('pb' + uid, { seed: 3, rough: 1.4 })}
${paperFilter('ph' + uid, { seed: 9, rough: 1.4, sh: 2.4 })}
${paperFilter('pt' + uid, { seed: 5, rough: 2.5, deckle: 1.4, sh: 1.6 })}
${paperFilter('pw' + uid, { seed: 13, rough: 3, deckle: 1.6, sh: 3, blur: 1.8 })}
${paperFilter('ps' + uid, { seed: 21, rough: 1, sh: 1.2, blur: 0.8, grain: false })}
</defs>`;
  const fy = 168 - p.lift;
  const legs =
    mood === 'break'
      ? `<path d="M96 ${fy - 30}L99 ${fy}L114 ${fy}L113 ${fy - 4}L104 ${fy - 4}L102 ${fy - 30}Z" fill="${TERRA}"/>`
      : mood === 'celebrating'
        ? `<path d="M86 ${fy - 28}L76 ${fy - 2}L82 ${fy}L92 ${fy - 26}Z" fill="${TERRA}"/><path d="M108 ${fy - 28}L118 ${fy - 2}L124 ${fy - 5}L114 ${fy - 30}Z" fill="${TERRA}"/>`
        : `<path d="M86 ${fy - 30}L88 ${fy}L100 ${fy}L99 ${fy - 4}L93 ${fy - 4}L92 ${fy - 30}Z" fill="${TERRA}"/><path d="M106 ${fy - 30}L108 ${fy}L121 ${fy}L120 ${fy - 4}L113 ${fy - 4}L112 ${fy - 30}Z" fill="${TERRA}"/>`;
  const bodyT = `translate(100 ${148 - p.lift}) rotate(${p.lean}) scale(${1 / Math.sqrt(p.sq)} ${p.sq}) translate(-100 -148)`;
  const shadow = `<ellipse cx="102" cy="172" rx="${46 - p.lift * 0.8}" ry="5" fill="#8A6A4A" opacity="${0.18 - p.lift * 0.004}"/>`;
  const tail = `<path d="M60 116L18 98L26 112L14 122L58 132Z" fill="${TERRA}"/>`;
  const body = `<path d="${snip(94, 116, 54, 44, 17, 4, 0.04)}" fill="${OCHRE}"/>`;
  const belly = `<path d="M62 128C74 112 96 104 122 108C138 110 148 118 150 124C146 148 120 162 96 160C78 158 64 146 62 128Z" fill="${CREAM}"/>`;
  const wing = `<g transform="rotate(${p.wing} 108 108)"><path d="M108 104C92 98 70 102 50 118C66 124 84 132 104 126C114 122 116 110 108 104Z" fill="${TERRA}"/></g>`;
  const eyeK = p.eye;
  const head = `<g transform="translate(0 ${p.hy}) rotate(${p.ht} 134 76)">
<g filter="${F('ph')}"><path d="${snip(134, 76, 34, 32, 15, 8, 0.05)}" fill="${OCHRE}"/></g>
<g filter="${F('pt')}"><path d="M120 86C126 76 146 74 160 82C164 94 156 106 140 108C128 108 118 98 120 86Z" fill="${CREAM}"/></g>
<g filter="${F('ps')}"><path d="M164 72L190 82L163 90Z" fill="${TERRA}"/></g>
${eyeMark(eyeK, 146, 72)}
</g>`;
  let extra = '';
  if (mood === 'break') extra = `<g filter="${F('ps')}"><path d="M150 26h18l-18 20h18" fill="none" stroke="#7E95C9" stroke-width="6" stroke-linejoin="round"/><path d="M174 12h10l-10 11h10" fill="none" stroke="#7E95C9" stroke-width="4" stroke-linejoin="round"/></g>`;
  if (mood === 'nudging') extra = `<g filter="${F('ps')}"><path d="M176 14L186 15L182 46L174 46Z" fill="${TERRA}"/><circle cx="178" cy="56" r="5" fill="${TERRA}"/></g>`;
  if (mood === 'celebrating')
    extra = `<g filter="${F('ps')}"><path d="M28 40l6 -10 4 12z" fill="${TERRA}"/><rect x="40" y="16" width="10" height="6" transform="rotate(30 45 19)" fill="${OCHRE}"/><circle cx="172" cy="34" r="5" fill="#E6B84A"/><path d="M182 60l10 -4 -2 10z" fill="${TERRA}"/><rect x="20" y="70" width="9" height="5" transform="rotate(-20 24 72)" fill="#E6B84A"/></g>`;
  if (mood === 'focus') extra = '';
  return `${defs}${shadow}
<g filter="${F('ps')}">${legs}</g>
<g transform="${bodyT}">
<g filter="${F('pt')}">${tail}</g>
<g filter="${F('pb')}">${body}</g>
<g filter="${F('pt')}">${belly}</g>
<g filter="${F('pw')}">${wing}</g>
</g>
<g transform="translate(${p.lean * 1.4} ${-p.lift}) translate(100 148) scale(1 ${p.sq}) translate(-100 -148)">${head}</g>
${extra}`;
}

function glyph(mood, uid) {
  const p = POSE[mood];
  const card = { idle: '#F2E4C8', working: '#E9C9A6', focus: '#C9D7C2', break: '#CBD3E6', nudging: '#F3B58C', celebrating: '#F6D66E' }[mood];
  const tilt = { idle: 0, working: 10, focus: 0, break: -14, nudging: -12, celebrating: -6 }[mood];
  const dy = mood === 'focus' ? 8 : mood === 'nudging' ? -4 : 0;
  return `<defs>${paperFilter('gh' + uid, { seed: 9, rough: 1.2, sh: 3, blur: 1.6 })}${paperFilter('gt' + uid, { seed: 5, rough: 2, deckle: 1.2, sh: 1.6 })}${paperFilter('gs' + uid, { seed: 2, rough: 0.8, sh: 1.6, blur: 1, grain: false })}
<clipPath id="c${uid}"><circle cx="50" cy="50" r="50"/></clipPath></defs>
<circle cx="50" cy="50" r="50" fill="${card}"/>
<g clip-path="url(#c${uid})"><g transform="translate(0 ${dy}) rotate(${tilt} 46 56)">
<g filter="url(#gh${uid})"><path d="${snip(44, 58, 38, 36, 13, 8, 0.05)}" fill="${OCHRE}"/></g>
<g filter="url(#gt${uid})"><path d="M28 70C36 58 60 56 76 64C80 80 66 94 48 94C34 92 26 82 28 70Z" fill="${CREAM}"/></g>
<g filter="url(#gs${uid})"><path d="M76 48L98 58L75 66Z" fill="${TERRA}"/></g>
${eyeMark(p.eye, 58, 50, 1.5)}
</g></g>`;
}

function icon() {
  return glyph('idle', 'icon');
}

module.exports = {
  name: 'XB Paper v1 — cut-paper plover',
  idea: 'Layered scissor-cut and torn coloured papers (ochre body + head, cream torn belly and cheek, terracotta tail, wing, beak, legs) with drop shadows and grain. No outlines. Moods move the pieces.',
  faceBg: '#F2E4C8',
  draw,
  glyph,
  icon,
};
