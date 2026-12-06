// softanime: Mochi as a key frame from a gentle hand-painted anime film.
// Thin warm-brown line, one cel shadow per part from a light at the upper left, soft painted wash on cap and wings.
const LINE = '#5E5040', EYE = '#352C22';
const C = {
  cream: '#FAF6EC', creamSh: '#E7DFCC',
  cap: '#D9CFB4', capSh: '#C2B795', capHi: '#E6DECA',
  wing: '#C9BC98', wingSh: '#AA9C76', wingHi: '#D7CCAD',
  amber: '#E3B55B', amberSh: '#C99A45', blush: '#EBC7B4',
  sage: '#5E7F6B', sageT: '#9FB4A5', ground: '#5E7F6B',
};
const LIGHT = [-4.5, -5.5];
const R = a => a * Math.PI / 180;
const rot = ([x, y], a) => [x * Math.cos(R(a)) - y * Math.sin(R(a)), x * Math.sin(R(a)) + y * Math.cos(R(a))];
const f = n => n.toFixed(2);

const cat = (p, closed, k = 10) => { const N = p.length, g = i => closed ? p[(i + N) % N] : p[Math.max(0, Math.min(N - 1, i))], o = []; for (let i = 0; i < (closed ? N : N - 1); i++) for (let j = 0; j < k; j++) { const u = j / k, [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)]; o.push([0, 1].map(q => .5 * (2 * b[q] + (c[q] - a[q]) * u + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * u * u + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * u * u * u))) } if (!closed) o.push(p[N - 1]); return o };
const poly = (p, z = true) => 'M' + p.map(q => q.map(f).join(' ')).join('L') + (z ? 'Z' : '');
const bump = (t, at, w) => Math.exp(-((((t - at + 540) % 360 - 180) / w) ** 2));
const ring = (cx, cy, rx, ry, m = () => 1, N = 120) => Array.from({ length: N }, (_, i) => { const t = i * 360 / N, a = R(t), k = m(t); return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k] });

// a cel-shaded part: shadow colour everywhere, lit colour where the light-shifted shape still covers it
function cel(id, d, lit, sh, off, line, lw, extra = '') {
  return `<clipPath id="${id}"><path d="${d}"/></clipPath>
<g clip-path="url(#${id})"><path d="${d}" fill="${sh}"/><path d="${d}" fill="${lit}" transform="translate(${f(off[0])} ${f(off[1])})"/>${extra}</g>
<path d="${d}" fill="none" stroke="${line}" stroke-width="${lw}" stroke-linejoin="round"/>`;
}

const defs = uid => `<defs>
<filter id="soft${uid}"><feGaussianBlur stdDeviation="1.6"/></filter>
<radialGradient id="capg${uid}" cx="0.3" cy="0.15" r="0.8"><stop offset="0" stop-color="${C.capHi}" stop-opacity=".9"/><stop offset=".6" stop-color="${C.capHi}" stop-opacity="0"/></radialGradient>
<radialGradient id="wg${uid}" cx="0.35" cy="0.2" r="0.8"><stop offset="0" stop-color="${C.wingHi}" stop-opacity=".45"/><stop offset=".7" stop-color="${C.wingHi}" stop-opacity="0"/></radialGradient>
</defs>`;

// head path around (cx,cy), soft cheeks
const headPts = (cx, cy, rx, ry) => ring(cx, cy, rx, ry, t => 1 + .1 * bump(t, 30, 32) + .1 * bump(t, 150, 32) - .03 * bump(t, 270, 40));

function head(uid, P, { cx = 100, cy = 82, rx = 55, ry = 47, lw = 1.6, mini = false } = {}) {
  const hp = headPts(cx, cy, rx, ry), d = poly(hp);
  const lo = rot(LIGHT, -P.tilt);
  // cap: the top of the head with a soft uneven lower edge
  const capD = `M${cx - rx - 10} ${cy - ry - 20}H${cx + rx + 10}V${cy - 4}C${cx + 36} ${cy - 8} ${cx + 18} ${cy - 13} ${cx + 2} ${cy - 11}C${cx - 16} ${cy - 9} ${cx - 34} ${cy - 15} ${cx - rx - 10} ${cy - 7}Z`;
  const capLayer = `<g clip-path="url(#hc${uid})"><path d="${capD}" fill="${C.capSh}"/><g clip-path="url(#hl${uid})"><path d="${capD}" fill="${C.cap}"/><path d="${capD}" fill="url(#capg${uid})"/></g>
${mini ? '' : `<g filter="url(#soft${uid})"><ellipse cx="${cx - 22}" cy="${cy - 34}" rx="20" ry="7" fill="${C.capHi}" opacity=".8" transform="rotate(-14 ${cx - 22} ${cy - 34})"/><ellipse cx="${cx + 30}" cy="${cy - 12}" rx="22" ry="5" fill="#B3A682" opacity=".55" transform="rotate(10 ${cx + 30} ${cy - 12})"/><path d="M${cx - 40} ${cy - 22}q20 -6 40 -3" stroke="${C.capHi}" stroke-width="2.4" fill="none" opacity=".7"/></g>`}</g>`;
  const hlClip = `<clipPath id="hl${uid}"><path d="${d}" transform="translate(${f(lo[0])} ${f(lo[1])})"/></clipPath>`;
  let o = hlClip + cel(`hc${uid}`, d, C.cream, C.creamSh, lo, LINE, lw, '');
  // insert cap inside: re-draw after base so line stays on top
  o = o.replace(`<path d="${d}" fill="none"`, capLayer + `<path d="${d}" fill="none"`);
  // face
  const gap = rx * (mini ? .44 : .46), ey = cy + 14 + P.look[1], ex = P.look[0];
  const s = rx / 55 * (mini ? 1.35 : 1);
  const eye = x => {
    const X = x + ex, Y = ey, w = lw * 1.25;
    switch (P.eyes) {
      case 'closed': return `<path d="M${f(X - 6 * s)} ${f(Y)}Q${f(X)} ${f(Y + 4.5 * s)} ${f(X + 6 * s)} ${f(Y)}" fill="none" stroke="${EYE}" stroke-width="${w}" stroke-linecap="round"/>`;
      case 'happy': return `<path d="M${f(X - 6 * s)} ${f(Y + 2 * s)}Q${f(X)} ${f(Y - 4.5 * s)} ${f(X + 6 * s)} ${f(Y + 2 * s)}" fill="none" stroke="${EYE}" stroke-width="${w}" stroke-linecap="round"/>`;
      case 'calm': return `<ellipse cx="${f(X)}" cy="${f(Y + 1 * s)}" rx="${f(3.5 * s)}" ry="${f(5.2 * s)}" fill="${EYE}"/>`;
      case 'down': return `<ellipse cx="${f(X)}" cy="${f(Y + 1.5 * s)}" rx="${f(3.7 * s)}" ry="${f(5.6 * s)}" fill="${EYE}"/>`;
      default: return `<ellipse cx="${f(X)}" cy="${f(Y)}" rx="${f(3.7 * s)}" ry="${f(7.4 * s)}" fill="${EYE}"/>` + (mini ? '' : `<circle cx="${f(X - 1.1 * s)}" cy="${f(Y - 3.4 * s)}" r="${f(1 * s)}" fill="#7A6E5C"/>`);
    }
  };
  o += `<g filter="url(#soft${uid})" opacity=".85">` + [-1, 1].map(q => `<ellipse cx="${f(cx + q * (gap + 8 * s) + ex * .4)}" cy="${f(cy + 27 * s)}" rx="${f(7 * s)}" ry="${f(4 * s)}" fill="${C.blush}"/>`).join('') + `</g>`;
  o += eye(cx - gap) + eye(cx + gap);
  const bx = cx + ex * .7, by = cy + 13 * s + P.look[1] * .6;
  const bk = `M${f(bx - 5 * s)} ${f(by)}Q${f(bx)} ${f(by - 2.6 * s)} ${f(bx + 5 * s)} ${f(by)}Q${f(bx + 3.4 * s)} ${f(by + 8 * s)} ${f(bx)} ${f(by + 12 * s)}Q${f(bx - 3.4 * s)} ${f(by + 8 * s)} ${f(bx - 5 * s)} ${f(by)}Z`;
  o += `<clipPath id="bk${uid}"><path d="${bk}"/></clipPath><g clip-path="url(#bk${uid})"><path d="${bk}" fill="${C.amberSh}"/><path d="${bk}" fill="${C.amber}" transform="translate(-1.6 -1.2)"/></g><path d="${bk}" fill="none" stroke="${LINE}" stroke-width="${f(lw * .8)}" stroke-linejoin="round"/>`;
  return o;
}

// folded wing, pivot at shoulder; pointing down in local space
const WING = cat([[0, 0], [8, 3], [12, 14], [11, 28], [6, 38], [1, 41], [-3, 34], [-5, 20], [-4, 8]], true);
function wing(uid, side, px, py, ang, bodyRot) {
  const k = ang < -60 ? 1.3 : 1;
  const d = poly(WING);
  const world = rot(LIGHT, -(ang * side + bodyRot));
  const lo = [world[0] * side, world[1]];
  const feather = `<path d="M2 10Q6 22 3 34" fill="none" stroke="${LINE}" stroke-width="1" opacity=".55" stroke-linecap="round"/>`;
  const extra = `<path d="${d}" fill="url(#wg${uid})"/><g filter="url(#soft${uid})"><ellipse cx="-1" cy="10" rx="3.5" ry="8" fill="${C.wingHi}" opacity=".5"/><ellipse cx="6" cy="30" rx="4" ry="8" fill="#9C8E68" opacity=".45"/></g>`;
  return `<g transform="translate(${f(px)} ${f(py)}) scale(${side * k} ${k}) rotate(${ang})">` +
    `<clipPath id="wl${uid}"><path d="${d}" transform="translate(${f(lo[0] * .7)} ${f(lo[1] * .7)})"/></clipPath>` +
    `<clipPath id="wc${uid}"><path d="${d}"/></clipPath><g clip-path="url(#wc${uid})"><path d="${d}" fill="${C.wingSh}"/><g clip-path="url(#wl${uid})"><path d="${d}" fill="${C.wing}"/>${extra}</g></g>` +
    `<path d="${d}" fill="none" stroke="${LINE}" stroke-width="1.5" stroke-linejoin="round"/>${feather}</g>`;
}

function foot(x, y, pose) {
  const s = `stroke="${LINE}" stroke-width="2" stroke-linecap="round" fill="none"`;
  if (pose === 'dangle') return `<path d="M${x} ${y}l-1 9M${x - 1} ${y + 9}l-5 4M${x - 1} ${y + 9}l0 6M${x - 1} ${y + 9}l4 5" ${s}/>`;
  if (pose === 'tuck') return `<path d="M${x - 5} ${y + 2}l10 0M${x} ${y + 2}l3 -2" ${s}/>`;
  if (pose === 'lift') return `<path d="M${x} ${y}l2 7M${x + 2} ${y + 7}l-6 2M${x + 2} ${y + 7}l2 6M${x + 2} ${y + 7}l6 1" ${s}/>`;
  return `<path d="M${x} ${y}l0 11M${x} ${y + 11}l-7 5M${x} ${y + 11}l-1 7M${x} ${y + 11}l6 5" ${s}/>`;
}

const MOOD = {
  idle: { lean: 2, tilt: -7, wl: 6, wr: -4, look: [-1, 0], eyes: 'open', feet: ['stand', 'stand'] },
  working: { lean: 7, tilt: 10, wl: 4, wr: 55, look: [3, 3], eyes: 'down', feet: ['stand', 'stand'], prop: 'write' },
  focus: { lean: 0, tilt: 3, wl: -22, wr: -18, look: [0, 1], eyes: 'calm', feet: ['stand', 'stand'], prop: 'leaf' },
  break: { lean: -3, tilt: -16, wl: -8, wr: -10, look: [0, 2], eyes: 'closed', feet: ['tuck', 'tuck'], sit: 10, prop: 'tea' },
  nudging: { lean: -4, tilt: -10, wl: 6, wr: -142, look: [-2, -1], eyes: 'open', feet: ['stand', 'lift'], prop: 'bang' },
  celebrating: { lean: 0, tilt: 6, wl: -150, wr: -128, look: [0, 0], eyes: 'happy', feet: ['dangle', 'dangle'], hop: 14, prop: 'joy' },
};

function bird(mood, uid) {
  const P = MOOD[mood] || MOOD.idle, hop = P.hop || 0, sit = P.sit || 0;
  const base = [100, 176];
  const bodyD = poly(ring(100, 136 + sit * .4, 39, 32 - sit * .2));
  const bl = rot([-7, -8], -P.lean);
  // body + head-cast shadow under the chin
  const chin = `<ellipse cx="102" cy="${118 + sit * .4}" rx="42" ry="12" fill="${C.creamSh}"/>`;
  const body = `<clipPath id="bl${uid}"><path d="${bodyD}" transform="translate(${f(bl[0])} ${f(bl[1])})"/></clipPath>` +
    `<clipPath id="bc${uid}"><path d="${bodyD}"/></clipPath><g clip-path="url(#bc${uid})"><path d="${bodyD}" fill="${C.creamSh}"/><g clip-path="url(#bl${uid})"><path d="${bodyD}" fill="${C.cream}"/></g>${chin}</g>` +
    `<path d="${bodyD}" fill="none" stroke="${LINE}" stroke-width="1.6"/>`;
  const fy = 165 + sit * .4;
  const feet = foot(88, fy, P.feet[0]) + foot(112, fy, P.feet[1]);
  const wy = 118 + sit * .4;
  const up = a => a < -60, wL = wing(uid + 'L', -1, up(P.wl) ? 63 : 66, up(P.wl) ? 128 : wy, P.wl, P.lean), wR = wing(uid + 'R', 1, up(P.wr) ? 137 : 134, up(P.wr) ? 128 : wy, P.wr, P.lean);
  const raisedL = P.wl < -60, raisedR = P.wr < -60;
  const hd = `<g transform="rotate(${P.tilt} 100 112)">${head(uid + 'h', P)}</g>`;
  // pencil + paper for working
  let front = '', back = '', over = '';
  if (P.prop === 'write') {
    back += `<path d="M118 172l52 -6 6 14 -52 6z" fill="#FBF8F0" stroke="${LINE}" stroke-width="1.4" stroke-linejoin="round"/><path d="M130 176l30 -3.5M131 180l22 -2.5" stroke="${C.sageT}" stroke-width="1.3" stroke-linecap="round"/>`;
    over += `<g transform="rotate(32 150 150)"><rect x="146" y="128" width="6" height="34" rx="1.5" fill="${C.cap}" stroke="${LINE}" stroke-width="1.4"/><path d="M146 162l3 7 3 -7z" fill="${C.amber}" stroke="${LINE}" stroke-width="1.2" stroke-linejoin="round"/><rect x="146" y="128" width="6" height="5" fill="${C.sage}"/></g>`;
  }
  if (P.prop === 'tea') {
    front += `<g><path d="M150 166h22l-2 14a4 4 0 0 1 -4 3.5h-10a4 4 0 0 1 -4 -3.5z" fill="${C.cream}" stroke="${LINE}" stroke-width="1.5" stroke-linejoin="round"/><path d="M151 170h20l-.6 4h-18.8z" fill="${C.sageT}" opacity=".7"/><path d="M172 169a5 5 0 0 1 0 9" fill="none" stroke="${LINE}" stroke-width="1.5"/>
<path d="M157 160q-3 -5 0 -9t0 -9M164 158q-3 -5 0 -9" fill="none" stroke="${C.sageT}" stroke-width="1.5" stroke-linecap="round" opacity=".8"/></g>`;
    over += `<g fill="${C.sage}" font-family="Georgia,serif" font-style="italic"><text x="142" y="44" font-size="15" opacity=".75">z</text><text x="154" y="32" font-size="11" opacity=".55">z</text></g>`;
  }
  if (P.prop === 'bang') over += `<g transform="rotate(10 168 40)"><path d="M168 24q-2 12 -1 20" stroke="${C.sage}" stroke-width="4.2" stroke-linecap="round" fill="none"/><circle cx="167.5" cy="51" r="2.6" fill="${C.sage}"/></g><path d="M178 70q7 6 6 15M186 64q9 8 8 20" fill="none" stroke="${C.sageT}" stroke-width="1.8" stroke-linecap="round"/>`;
  if (P.prop === 'joy') over += [[34, 52, 0], [168, 40, 1], [160, 92, 0], [42, 104, 1], [100, 14, 0]].map(([x, y, k]) => k ? `<path d="M${x} ${y - 5}q1 4 5 5q-4 1 -5 5q-1 -4 -5 -5q4 -1 5 -5z" fill="${C.cap}" stroke="${LINE}" stroke-width=".9"/>` : `<circle cx="${x}" cy="${y}" r="3" fill="${C.sageT}"/>`).join('');
  if (P.prop === 'leaf') over += `<path d="M160 52q12 -2 14 -12q-12 0 -14 12z" fill="${C.sageT}" stroke="${LINE}" stroke-width="1.1" stroke-linejoin="round"/><path d="M160 52q6 -6 12 -9" stroke="${LINE}" stroke-width=".8" fill="none"/>`;
  const shadowW = hop ? 26 : 40;
  const ground = `<ellipse cx="100" cy="183" rx="${shadowW}" ry="${hop ? 3 : 4.5}" fill="${C.ground}" opacity="${hop ? .12 : .16}"/>`;
  // folded wings sit over the body, beside the head; raised ones go behind the head
  const fig2 = feet + body + (raisedL ? wL : '') + (raisedR ? wR : '') + hd + (raisedL ? '' : wL) + (raisedR ? '' : wR);
  return defs(uid) + defs(uid + 'h') + defs(uid + 'L') + defs(uid + 'R') + ground + back + `<g transform="translate(0 ${-hop}) rotate(${P.lean} ${base[0]} ${base[1]})">${fig2}</g>` + front + over;
}

function face(mood, uid) {
  const P = { ...(MOOD[mood] || MOOD.idle) };
  P.tilt = Math.max(-8, Math.min(8, P.tilt * .5));
  if (P.eyes === 'down') P.look = [1, 2];
  const bang = mood === 'nudging' ? `<g stroke="${C.cream}" stroke-width="3" paint-order="stroke"><path d="M77 12q-1 8 -.6 13" stroke="${C.sage}" stroke-width="6.5" stroke-linecap="round" fill="none"/></g><circle cx="76.5" cy="33" r="3.8" fill="${C.sage}" stroke="${C.cream}" stroke-width="1.5"/>` : '';
  return defs(uid) + `<g transform="rotate(${P.tilt} 50 56)">${head(uid, P, { cx: 50, cy: 50, rx: 46, ry: 40, lw: 3.6, mini: true })}</g>` + bang;
}

module.exports = {
  name: 'softanime · a quiet key frame',
  idea: 'Mochi as a gentle hand-painted anime film: a thin warm-brown line, one cel shadow per part from a light at the upper left, a soft painted wash on the cap and wings, and small natural gestures (writing a note, a cup of tea, a wave).',
  bird, face,
};
