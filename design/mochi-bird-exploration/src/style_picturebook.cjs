// Mochi as a gentle European picture-book illustration: gouache fills with dry-brush edges, a crayon line
// that drifts over and under the colour, crayon strokes on the wings and a dab of cheek.
const BR = '#6B5A3E', CREAM = '#FAF6EC', SAND = '#D9CFB4', SAND2 = '#C8BB98', SAGE = '#5E7F6B', AMBER = '#E3B55B', CHEEK = '#E9BFAA', INK = '#2F4236';
const f2 = v => v.toFixed(1);
const ring = (cx, cy, rx, ry, w = () => 1, N = 72) => Array.from({ length: N }, (_, i) => { const a = i / N * Math.PI * 2, m = w(a); return [cx + Math.cos(a) * rx * m, cy + Math.sin(a) * ry * m]; });
const smooth = (p, closed = true) => { const N = p.length, g = i => closed ? p[(i + N) % N] : p[Math.max(0, Math.min(N - 1, i))]; let d = `M${f2(p[0][0])} ${f2(p[0][1])}`;
  for (let i = 0; i < (closed ? N : N - 1); i++) { const a = g(i - 1), b = g(i), c = g(i + 1), e = g(i + 2);
    d += `C${f2(b[0] + (c[0] - a[0]) / 6)} ${f2(b[1] + (c[1] - a[1]) / 6)} ${f2(c[0] - (e[0] - b[0]) / 6)} ${f2(c[1] - (e[1] - b[1]) / 6)} ${f2(c[0])} ${f2(c[1])}`; }
  return d + (closed ? 'Z' : ''); };
const wob = (k, ph, n = 3) => a => 1 + k * Math.sin(n * a + ph);

function defs(u, small) {
  return `<defs>
<filter id="gw${u}" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="${small ? .09 : .05}" numOctaves="2" seed="3" result="n"/>
 <feDisplacementMap in="SourceGraphic" in2="n" scale="${small ? 1.6 : 3.2}" xChannelSelector="R" yChannelSelector="G" result="d"/>
 <feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="2" seed="8" result="g"/>
 <feColorMatrix in="g" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 -.7 .42" result="gm"/>
 <feComposite in="gm" in2="d" operator="in" result="gi"/><feMerge><feMergeNode in="d"/><feMergeNode in="gi"/></feMerge></filter>
<filter id="db${u}" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".03 .25" numOctaves="2" seed="5" result="n"/>
 <feDisplacementMap in="SourceGraphic" in2="n" scale="${small ? 2.5 : 6}" xChannelSelector="R" yChannelSelector="G"/></filter>
<filter id="cr${u}" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".06" numOctaves="1" seed="11" result="w"/>
 <feDisplacementMap in="SourceGraphic" in2="w" scale="${small ? .8 : 1.4}" xChannelSelector="R" yChannelSelector="G" result="d"/>
 <feTurbulence type="fractalNoise" baseFrequency="${small ? '.6 .6' : '1.5 .5'}" numOctaves="2" seed="2" result="g"/>
 <feColorMatrix in="g" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 ${small ? '-1 1.5' : '-1.6 1.62'}" result="m"/>
 <feComposite in="d" in2="m" operator="in"/></filter>
<filter id="wa${u}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2"/><feTurbulence type="fractalNoise" baseFrequency=".04" seed="7"/><feDisplacementMap in="SourceGraphic" scale="8" xChannelSelector="R" yChannelSelector="G"/></filter>
</defs>`;
}
const G = (u, d, fill, f = 'gw') => `<path d="${d}" fill="${fill}" filter="url(#${f}${u})"/>`;
const L = (u, d, w = 3, col = BR, op = 1) => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="${op}" filter="url(#cr${u})"/>`;

// wing in local coords, shoulder at 0,0, hanging down
const WING = [[0, 0], [-9, 5], [-13, 18], [-11, 32], [-3, 42], [4, 34], [7, 18], [5, 5]];
function wing(u, x, y, rot, side, s = 1.15) {
  const p = WING.map(([a, b]) => [a * s, b * s]);
  const out = p.map(([a, b], i) => [a * 1.04 + (i % 2 ? 1.6 : -1.2) + .8, b + (i % 3 ? 1.2 : -1.4)]);
  const t = `translate(${x} ${y}) scale(${side} 1) rotate(${rot})`;
  return `<g transform="${t}">${G(u, smooth(p), SAND)}${G(u, smooth(p.map(([a, b]) => [a * .55 + 1, b * .8 + 6])), SAND2, 'db')}
${L(u, smooth(out), 3.4)}${L(u, `M-5 ${f2(16 * s)}q1 6 3 10M0 ${f2(15 * s)}q0 6 2 9`, 1.8, BR, .55)}</g>`;
}
function eyes(kind, Y, gap = 24, dx = 0) {
  const e = (x) => {
    if (kind === 'closed') return `<path d="M${x - 5} ${Y}q5 4.5 10 0" fill="none" stroke="${BR}" stroke-width="2.8" stroke-linecap="round"/>`;
    if (kind === 'happy') return `<path d="M${x - 5} ${Y + 2}q5 -6 10 0" fill="none" stroke="${BR}" stroke-width="2.8" stroke-linecap="round"/>`;
    if (kind === 'down') return `<ellipse cx="${x}" cy="${Y + 3}" rx="3.6" ry="5.6" fill="#4A3E2B"/>`;
    return `<ellipse cx="${x}" cy="${Y}" rx="3.8" ry="7.4" fill="#4A3E2B"/>`;
  };
  return e(100 - gap + dx) + e(100 + gap + dx);
}
// head centred at 100,84
function head(u, o) {
  const hd = ring(100, 84, 54, 46, a => 1 + .1 * Math.exp(-(((a - .55) % 6.28) ** 2) / .2) + .1 * Math.exp(-(((a - 2.6)) ** 2) / .2));
  const hdL = ring(101.6, 82.6, 53.6, 46.2, wob(.028, 1.3, 3));
  const capClip = `<clipPath id="hc${u}"><path d="${smooth(hd)}"/></clipPath>`;
  const Y = 96, dx = o.look || 0;
  return `${capClip}${G(u, smooth(hd), CREAM)}
<g clip-path="url(#hc${u})">${G(u, 'M30 20H170V66C150 72 128 62 100 64C74 66 52 74 30 68Z', SAND, 'db')}
${L(u, 'M60 52q10 -8 22 -10M112 41q12 0 22 7', 1.5, BR, .45)}</g>
${L(u, smooth(hdL), 3.8)}
${G(u, `M${100 - 32 + dx} ${Y + 12}a7 4.2 0 1 0 14 0a7 4.2 0 1 0 -14 0M${100 + 18 + dx} ${Y + 12}a7 4.2 0 1 0 14 0a7 4.2 0 1 0 -14 0`, CHEEK)}
${eyes(o.eyes || 'open', Y, 24, dx)}
${G(u, `M${95 + dx} ${Y}q5 -3 10 0l-2.5 8q-2.5 3 -5 0z`, AMBER)}
${L(u, `M${95 + dx} ${Y}q5 -3 10 0l-2.5 8q-2.5 3 -5 0z`, 1.8)}`;
}
function body(u) {
  const bd = ring(100, 144, 37, 30), bl = ring(98.6, 145.2, 38.4, 30, wob(.035, 2, 3));
  return `${G(u, smooth(bd), CREAM)}${G(u, smooth(ring(100, 150, 22, 18)), '#FFFCF4')}${L(u, smooth(bl.slice(3, 35), false), 3.6)}
${L(u, 'M88 156l2 3M98 160l1 3M109 156l1.5 3', 1.3, BR, .5)}`;
}
const foot = (u, x, y, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r})">${L(u, 'M0 0V10M0 10l-6 5M0 10l0 6M0 10l5 5', 2.6)}</g>`;
const ground = u => `<ellipse cx="100" cy="186" rx="58" ry="7" fill="${SAGE}" opacity=".22" filter="url(#wa${u})"/>`;

function bird(mood, uid) {
  const u = 'p' + uid; let o = defs(u) + ground(u);
  const B = (inner, t) => `<g transform="${t}">${inner}</g>`;
  if (mood === 'idle') {
    o += foot(u, 87, 170, 4) + foot(u, 114, 169, -8) + body(u) + wing(u, 67, 122, 10, 1) + wing(u, 133, 121, 4, -1);
    o += B(head(u, { look: 2 }), 'rotate(-6 100 120)');
  } else if (mood === 'working') {
    o += B(foot(u, 86, 170, 0) + foot(u, 113, 170, -6) + body(u), 'rotate(4 100 175)');
    o += `<g transform="translate(70 150) rotate(-8)">${G(u, 'M0 0h58l-4 22h-58z', CREAM)}${L(u, 'M0 0h58l-4 22h-58z', 2.2)}${G(u, 'M-4 22h58l2 4h-60z', SAGE)}
${L(u, 'M8 8h24M8 14h30', 1.4, SAGE, .7)}</g>`;
    o += `<g transform="translate(118 160) rotate(-38)">${G(u, 'M0 0h30v5h-30z', SAND2)}${G(u, 'M30 0l7 2.5l-7 2.5z', '#EFE4CB')}${L(u, 'M0 0h30v5h-30zM30 0l7 2.5l-7 2.5', 1.6)}</g>`;
    o += wing(u, 68, 124, -20, 1) + wing(u, 132, 122, -48, -1);
    o += B(head(u, { eyes: 'down', look: 6 }), 'translate(4 8) rotate(9 100 120)');
  } else if (mood === 'focus') {
    o += foot(u, 88, 170, 0) + foot(u, 112, 170, 0) + body(u);
    o += `<g transform="translate(100 150) rotate(-3)">${G(u, 'M-34 -14q17 -6 34 2q17 -8 34 -2v26q-17 -6 -34 2q-17 -8 -34 -2z', SAGE)}
${G(u, 'M-30 -14q15 -5 30 2q15 -7 30 -2v24q-15 -5 -30 2q-15 -7 -30 -2z', CREAM)}${L(u, 'M-30 -14q15 -5 30 2q15 -7 30 -2v24q-15 -5 -30 2q-15 -7 -30 -2zM0 -12v24', 2)}
${L(u, 'M-24 -5q10 -3 18 0M-24 1q10 -3 18 0M6 -5q10 -3 18 0', 1.2, SAGE, .7)}</g>`;
    o += wing(u, 68, 124, -30, 1, .95) + wing(u, 132, 124, -36, -1, .95);
    o += B(head(u, { eyes: 'down', look: -2 }), 'translate(0 6) rotate(-4 100 120)');
  } else if (mood === 'break') {
    o += `<g transform="translate(0 10)">${body(u)}${L(u, 'M82 166q-6 4 -4 8M120 168q6 2 6 6', 2.6)}</g>`;
    o += wing(u, 70, 134, -6, 1, 1.05) + wing(u, 130, 134, -10, -1, 1.05);
    o += B(head(u, { eyes: 'closed' }), 'translate(-2 14) rotate(-16 100 120)');
    o += `<g transform="translate(140 34)">${L(u, 'M0 0h10l-10 11h10M16 -16h7l-7 8h7', 2.4, SAGE)}</g>`;
  } else if (mood === 'nudging') {
    o += foot(u, 86, 170, 6) + foot(u, 113, 167, -24) + body(u) + wing(u, 68, 122, 12, 1);
    o += wing(u, 138, 120, 122, -1);
    o += B(head(u, { look: 3 }), 'rotate(-10 100 120)');
    o += `<g transform="translate(170 24) rotate(8)">${L(u, 'M0 0l1 22', 5, SAGE)}${G(u, 'M-2.4 31a3.2 3.2 0 1 0 6.4 0a3.2 3.2 0 1 0 -6.4 0', SAGE)}</g>`;
  } else {
    o = defs(u) + `<ellipse cx="100" cy="190" rx="40" ry="5" fill="${SAGE}" opacity=".2" filter="url(#wa${u})"/>`;
    o += `<g transform="translate(0 -10)">${foot(u, 88, 168, 22) + foot(u, 112, 168, -16) + body(u)}${wing(u, 62, 120, 118, 1)}${wing(u, 138, 120, 110, -1)}
${B(head(u, { eyes: 'happy' }), 'rotate(5 100 120)')}</g>`;
    o += L(u, 'M24 60l8 3M30 40l4 7M168 52l-8 4M176 76l-9 1', 2.4, SAGE) + G(u, 'M38 92a3 3 0 1 0 6 0a3 3 0 1 0 -6 0M158 98a3 3 0 1 0 6 0a3 3 0 1 0 -6 0', SAND2);
  }
  return `<g transform="translate(100 190) scale(1.07) translate(-100 -188)">${o}</g>`;
}

function face(mood, uid) {
  const u = 'f' + uid, E = { working: 'down', focus: 'down', break: 'closed', celebrating: 'happy' }[mood] || 'open';
  const tilt = { idle: -6, working: 8, focus: -3, break: -14, nudging: -10, celebrating: 4 }[mood];
  const hd = ring(50, 52, 44, 37, a => 1 + .09 * Math.exp(-(((a - .55)) ** 2) / .2) + .09 * Math.exp(-(((a - 2.6)) ** 2) / .2));
  const Y = 60, e = x => E === 'closed' ? `<path d="M${x - 6} ${Y}q6 5 12 0" fill="none" stroke="${INK}" stroke-width="4.4" stroke-linecap="round"/>`
    : E === 'happy' ? `<path d="M${x - 6} ${Y + 3}q6 -8 12 0" fill="none" stroke="${INK}" stroke-width="4.4" stroke-linecap="round"/>`
    : `<ellipse cx="${x}" cy="${Y + (E === 'down' ? 2 : 0)}" rx="6.2" ry="${E === 'down' ? 8.6 : 10.8}" fill="${INK}"/>`;
  return defs(u, true) + `<g transform="translate(49 50) scale(1.02) translate(-50 -52) rotate(${tilt} 50 55)"><clipPath id="fc${u}"><path d="${smooth(hd)}"/></clipPath>${G(u, smooth(hd), CREAM)}
<g clip-path="url(#fc${u})">${G(u, 'M0 0H100V40C84 45 66 37 50 39C34 41 18 46 0 42Z', SAND, 'db')}</g>
${L(u, smooth(ring(51.2, 51, 44, 37.4, wob(.02, 1, 3))), 5.6)}
${G(u, 'M19 71a7 4.6 0 1 0 14 0a7 4.6 0 1 0 -14 0M67 71a7 4.6 0 1 0 14 0a7 4.6 0 1 0 -14 0', CHEEK)}
${e(33)}${e(67)}<path d="M44 62q6 -4 12 0l-3 10q-3 3.5 -6 0z" fill="${AMBER}" stroke="${BR}" stroke-width="2"/></g>`;
}

module.exports = {
  name: 'Picture book · Mochi on a storybook page',
  idea: 'Gouache-flat, opaque colour with a dry-brush edge; a coloured-crayon line that drifts over and under it; a few crayon strokes on the wings, a dab of cheek, a soft wash of ground. Poses read like a page: writing, reading, dozing, waving, hopping.',
  bird, face,
};
