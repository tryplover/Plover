// Stop-motion puppet Mochi: a clay head and body with felt wings, lit softly, standing on a little set.
const INK = '#2F4236', SAGE = '#5E7F6B', CREAM = '#F3EEE1', SAND = '#D9CFB4', AMBER = '#E3B55B';

const f = n => n.toFixed(2);
function blob(cx, cy, rx, ry, seed, amp = 0.035, N = 14) {
  const p = [];
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2;
    const m = 1 + amp * Math.sin(3 * t + seed) + amp * 0.6 * Math.sin(5 * t + seed * 2.3);
    p.push([cx + Math.cos(t) * rx * m, cy + Math.sin(t) * ry * m]);
  }
  return smooth(p);
}
function smooth(p) {
  const N = p.length, g = i => p[(i + N) % N];
  let d = `M${f(p[0][0])} ${f(p[0][1])}`;
  for (let i = 0; i < N; i++) {
    const a = g(i - 1), b = g(i), c = g(i + 1), e = g(i + 2);
    d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`;
  }
  return d + 'Z';
}

const defs = u => `<defs>
<filter id="clay${u}" x="-10%" y="-10%" width="120%" height="120%">
 <feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="2" seed="4" result="n"/>
 <feDiffuseLighting in="n" surfaceScale="1.1" lighting-color="#fff" result="l"><feDistantLight azimuth="225" elevation="58"/></feDiffuseLighting>
 <feComposite in="l" in2="SourceGraphic" operator="arithmetic" k1=".22" k3=".82" result="t"/>
 <feComposite in="t" in2="SourceGraphic" operator="in"/></filter>
<filter id="felt${u}" x="-20%" y="-20%" width="140%" height="140%">
 <feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves="2" seed="9" result="n"/>
 <feDisplacementMap in="SourceGraphic" in2="n" scale="1.8" result="d"/>
 <feDiffuseLighting in="n" surfaceScale="1.6" lighting-color="#fff" result="l"><feDistantLight azimuth="225" elevation="55"/></feDiffuseLighting>
 <feComposite in="l" in2="d" operator="arithmetic" k1=".3" k3=".78" result="t"/>
 <feComposite in="t" in2="d" operator="in"/></filter>
<filter id="soft${u}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter>
<filter id="soft2${u}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.2"/></filter>
<radialGradient id="body${u}" cx=".4" cy=".3" r=".75"><stop offset="0" stop-color="#FCF9F1"/><stop offset=".55" stop-color="${CREAM}"/><stop offset="1" stop-color="#D5CAAE"/></radialGradient>
<radialGradient id="cap${u}" cx=".4" cy=".25" r=".8"><stop offset="0" stop-color="#E7E0CB"/><stop offset=".55" stop-color="${SAND}"/><stop offset="1" stop-color="#B5A884"/></radialGradient>
<radialGradient id="wing${u}" cx=".35" cy=".2" r=".9"><stop offset="0" stop-color="#B8AA85"/><stop offset="1" stop-color="#8E8061"/></radialGradient>
<radialGradient id="beak${u}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#F0CC80"/><stop offset=".6" stop-color="${AMBER}"/><stop offset="1" stop-color="#BF9343"/></radialGradient>
<radialGradient id="eye${u}" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#3A4E41"/><stop offset="1" stop-color="#22302A"/></radialGradient>
<radialGradient id="sage${u}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#7C9A86"/><stop offset="1" stop-color="#4C6857"/></radialGradient>
</defs>`;

// Wing: a felt piece hanging from a pivot at (0,0); tip at about (0,40).
const WING = 'M0 -6C-11 -4 -15 13 -11 27C-9 34 -4 39 1 41C5 34 7 20 6 8C5 0 3 -6 0 -6Z';
const STITCH = 'M-0.5 -1C-8 1 -10 13 -7.5 25C-6 30 -3 34 0.5 35.5';
const wing = (x, y, side, a, u) => `<g transform="translate(${x} ${y}) scale(${side * 1.2} 1.2) rotate(${a})">
 <path d="${WING}" transform="translate(1.5 2.5)" fill="#2F4236" opacity=".22" filter="url(#soft2${u})"/>
 <path d="${WING}" fill="url(#wing${u})" filter="url(#felt${u})"/>
 <path d="${STITCH}" fill="none" stroke="#E4DBC3" stroke-width="1.1" stroke-dasharray="2.2 2.4" stroke-linecap="round" opacity=".9"/></g>`;

function eyes(type, gap, y, rx, ry, u) {
  return [-1, 1].map(s => {
    const x = s * gap;
    if (type === 'closed') return `<path d="M${x - rx * 1.6} ${y}Q${x} ${y + ry * .8} ${x + rx * 1.6} ${y}" fill="none" stroke="${INK}" stroke-width="${rx * .75}" stroke-linecap="round"/>`;
    if (type === 'happy') return `<path d="M${x - rx * 1.5} ${y + ry * .3}Q${x} ${y - ry * .9} ${x + rx * 1.5} ${y + ry * .3}" fill="none" stroke="${INK}" stroke-width="${rx * .75}" stroke-linecap="round"/>`;
    const r2 = type === 'half' ? ry * .6 : ry, yy = type === 'half' ? y + ry * .3 : y;
    const lid = type === 'half' ? `<path d="M${x - rx - .8} ${yy - r2 * .25}Q${x} ${yy - r2 * .55} ${x + rx + .8} ${yy - r2 * .25}" stroke="#E6DCC4" stroke-width="${rx * .55}" fill="none" stroke-linecap="round"/>` : '';
    return `<ellipse cx="${x}" cy="${yy + .9}" rx="${rx + 1}" ry="${r2 + 1}" fill="#B5A884" opacity=".45" filter="url(#soft2${u})"/>
<ellipse cx="${x}" cy="${yy}" rx="${rx}" ry="${r2}" fill="url(#eye${u})"/>${lid}`;
  }).join('');
}

// Head centred on (0,0), about 112 x 92.
function head(o, u, big) {
  const k = big ? 1.7 : 1;
  const hd = blob(0, 0, 56, 45, 1.3, .03);
  const capEdge = `M-70 -70H70V-13C48 -8 30 -21 6 -16C-14 -12 -40 -8 -70 -11Z`;
  const ey = 6 + (o.look || 0), gap = big ? 23 : 22;
  return `<clipPath id="hc${u}"><path d="${hd}"/></clipPath>
<g filter="url(#clay${u})"><path d="${hd}" fill="url(#body${u})"/>
 <g clip-path="url(#hc${u})"><path d="${capEdge}" fill="url(#cap${u})"/>
 <path d="${capEdge}" fill="none" stroke="#FFFFFF" stroke-width="2" opacity=".25" transform="translate(0 1.5)"/>
 <ellipse cx="6" cy="44" rx="58" ry="14" fill="#B5A884" opacity=".35" filter="url(#soft${u})"/></g></g>
<g opacity=".09" fill="none" stroke="${INK}" stroke-width=".6">${[5, 8, 11].map(r => `<path d="M${33 - r} -20A${r} ${r * .8} 0 0 1 ${33 + r} -20"/>`).join('')}<path d="M-38 22a6 5 0 0 1 10 0"/></g>
<path d="${hd}" fill="none" stroke="#3B3426" stroke-width="2.2" opacity=".22" filter="url(#soft2${u})"/>
${[-1, 1].map(s => `<ellipse cx="${s * (gap + 11)}" cy="${ey + 14}" rx="${7 * k}" ry="${4.2 * k}" fill="#E8BFAA" opacity=".75" filter="url(#soft2${u})"/>`).join('')}
${eyes(o.eyes || 'open', gap, ey, 4.4 * k, 6.8 * k, u)}
<g transform="translate(0 ${ey + 6}) scale(${k})"><path d="M-5.5 -3C-3 -5.5 3 -5.5 5.5 -3C5 2 2 6.5 0 8C-2 6.5 -5 2 -5.5 -3Z" fill="url(#beak${u})" filter="url(#clay${u})"/>
${o.open ? '<path d="M-3.4 3.5Q0 5.2 3.4 3.5" stroke="#8C6A2E" stroke-width="1" fill="none" opacity=".7"/>' : ''}</g>`;
}

const POSE = {
  idle: { lean: -3, tilt: 7, wl: 14, wr: 20, eyes: 'open' },
  working: { lean: 9, tilt: 13, dx: 4, wl: 10, wr: -62, eyes: 'open', look: 4, prop: 'pencil' },
  focus: { lean: 3, tilt: -4, wl: 8, wr: 6, eyes: 'half' },
  break: { lean: -8, tilt: -16, squash: .9, wl: 4, wr: 2, eyes: 'closed', prop: 'z' },
  nudging: { lean: -6, tilt: -10, wl: 18, wr: 150, eyes: 'open', open: true, prop: '!' },
  celebrating: { lean: 4, tilt: 6, hop: 10, wl: 160, wr: 142, behind: true, eyes: 'happy', open: true, prop: 'bits' },
};

const clayBall = (d, fill, u) => `<path d="${d}" transform="translate(1.2 1.8)" fill="${INK}" opacity=".2" filter="url(#soft2${u})"/><path d="${d}" fill="${fill}" filter="url(#clay${u})"/>`;

function prop(kind, u) {
  if (kind === 'pencil') return `<g transform="translate(150 150) rotate(-38)">
 <rect x="-3.5" y="-24" width="7" height="34" rx="3" transform="translate(1 2)" fill="${INK}" opacity=".2" filter="url(#soft2${u})"/>
 <rect x="-3.5" y="-24" width="7" height="34" rx="3" fill="${SAND}" filter="url(#clay${u})"/>
 <path d="M-3.4 10L0 18L3.4 10Z" fill="#C8BB98"/><path d="M-1.2 15L0 18L1.2 15Z" fill="${INK}"/></g>`;
  if (kind === '!') return `<g transform="translate(160 40) rotate(10)">${clayBall('M-4 -18C-2 -21 3 -21 4 -18L2 3C1 5 -1 5 -2 3Z', `url(#sage${u})`, u)}${clayBall(blob(0, 11, 3.6, 3.6, 2), `url(#sage${u})`, u)}</g>`;
  if (kind === 'z') return `<g fill="none" stroke="${SAGE}" stroke-linecap="round" stroke-linejoin="round" opacity=".85">
 <path d="M150 52h9l-9 10h9" stroke-width="3.2"/><path d="M166 34h6l-6 7h6" stroke-width="2.4"/></g>`;
  if (kind === 'bits') return [[38, 40, SAGE, 20], [166, 34, '#B8AA85', -30], [170, 70, SAGE, 50], [30, 82, '#B8AA85', 10], [150, 14, SAGE, 70]]
    .map(([x, y, c, a]) => `<g transform="translate(${x} ${y}) rotate(${a})">${clayBall(blob(0, 0, 5, 3, x), c, u)}</g>`).join('');
  return '';
}

function bird(mood, uid) {
  const u = '-sm' + uid, o = POSE[mood];
  const hop = o.hop || 0, sq = o.squash || 1, dx = o.dx || 0;
  const by = 140 + (1 - sq) * 36;
  const feet = [-1, 1].map(s => `<g transform="translate(${100 + s * 15} 172)">${clayBall(`M-2.5 -8L2.5 -8L2 2L${s * -7} 6C${s * -8} 8 ${s * 4} 8 ${s * 7} 6L-2 2Z`, '#9C8C69', u)}</g>`).join('');
  const body = blob(100, by, 42, 36 * sq, 2.1, .04);
  return `${defs(u)}
<ellipse cx="${100 + dx}" cy="181" rx="${46 - hop * .9}" ry="${7 - hop * .12}" fill="#2F4236" opacity="${.22 - hop * .005}" filter="url(#soft${u})"/>
${prop(o.prop === 'bits' ? 'bits' : '', u)}
<g transform="translate(${dx} ${-hop}) translate(100 178) scale(1.1) translate(-100 -178) rotate(${o.lean} 100 176)">
 ${mood === 'break' ? '' : feet}
 <g filter="url(#clay${u})"><path d="${body}" fill="url(#body${u})"/></g>
 <g opacity=".08" fill="none" stroke="${INK}" stroke-width=".6">${[4, 7, 10].map(r => `<path d="M${118 - r} ${by + 12}A${r} ${r * .7} 0 0 0 ${118 + r} ${by + 12}"/>`).join('')}</g>
 <path d="${body}" fill="none" stroke="#3B3426" stroke-width="2.2" opacity=".2" filter="url(#soft2${u})"/>
 ${o.wl < 90 ? wing(66, 124, 1, o.wl, u) : o.behind ? wing(52, 112, 1, o.wl, u) : ''}${o.wr < 90 ? wing(134, 124, -1, o.wr, u) : o.behind ? wing(148, 112, -1, o.wr, u) : ''}
 <g transform="translate(100 ${88 + (1 - sq) * 30}) rotate(${o.tilt} 0 40)">${head(o, u, false)}</g>
 ${o.wl >= 90 && !o.behind ? wing(58, 118, 1, o.wl, u) : ''}${o.wr >= 90 && !o.behind ? wing(142, 118, -1, o.wr, u) : ''}
 ${o.prop === 'pencil' ? prop('pencil', u) : ''}
</g>
${o.prop === '!' || o.prop === 'z' ? prop(o.prop, u) : ''}`;
}

function face(mood, uid) {
  const u = '-sf' + uid, o = POSE[mood];
  return `${defs(u)}<g transform="translate(50 46) rotate(${o.tilt * .5}) scale(.98)">${head({ ...o, look: mood === 'working' ? 3 : 0 }, u, true)}</g>`;
}

module.exports = {
  name: 'Stop-motion · a clay and felt puppet Mochi',
  idea: 'A handmade puppet on a tabletop set: soft-lit clay head and body with faint fingerprints, felt wings stitched on, matte bead eyes, a pressed clay beak, and a soft contact shadow. No outline, only a soft rim. Each mood is a held puppet pose.',
  bird, face,
};
