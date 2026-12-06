// Round one-body marker bird: the yb_minimal_v8 tapered marker line wrapped around a ball.
const { stroke, at, P } = require('./rd_minimal_engine.cjs');
const INK = '#3F2A1C';
const SAND = '#D9B37A';
const SAND_D = '#BE915A';
const CREAM = '#FBF3E2';
const BEAK = '#E2763A';
const CORAL = '#E8603C';
const GREEN = '#4E9E5E';
const RING = '#EDB52E';
const f1 = (n) => n.toFixed(1);

// ball with feet at (0,0); clockwise from the crown: crown 0, front 0.25, bottom 0.5, back 0.75
function ball(rx, ry, egg = 0.06) {
  const k = 0.5523, t = 1 - egg, b = 1 + egg;
  const cy = -ry;
  return `M0 ${f1(cy - ry)} C${f1(rx * k * t)} ${f1(cy - ry)} ${f1(rx)} ${f1(cy - ry * k)} ${f1(rx)} ${f1(cy)} C${f1(rx)} ${f1(cy + ry * k)} ${f1(rx * k * b)} 0 0 0 C${f1(-rx * k * b)} 0 ${f1(-rx)} ${f1(cy + ry * k)} ${f1(-rx)} ${f1(cy)} C${f1(-rx)} ${f1(cy - ry * k)} ${f1(-rx * k * t)} ${f1(cy - ry)} 0 ${f1(cy - ry)}Z`;
}
// normalised point: u across (-1 back .. 1 front), v down from centre (-1 crown .. 1 feet)
const N = (B, u, v) => [B.rx * u, -B.ry + v * B.ry];
const pt = (B, u, v) => N(B, u, v).map(f1).join(' ');

const PROF = [[0, 0], [0.1, 0.05], [0.2, 0.3], [0.28, 0.7], [0.36, 0.95], [0.45, 1], [0.52, 0.9], [0.6, 1], [0.7, 0.95], [0.75, 0.25], [0.82, 0.04], [1, 0]];
function outline(B, s, small) {
  const d = B.d;
  const o = { prof: PROF, wmin: (small ? 2.6 : 1.1) * s, wmax: (small ? 6.6 : 7.4) * s, jitter: 0.45 };
  if (small) return stroke(d, 0.02, 0.98, { ...o, tip0: 0.6, tip1: 0.4, jitter: 0 });
  return (
    stroke(d, 0.06, 0.205, { ...o, wmin: 0.7 * s, seed: 1, tip0: 0.2, os0: 2 }) +
    stroke(d, 0.24, 0.71, { ...o, seed: 3, os0: 3, tip1: 1 }) +
    stroke(d, 0.4, 0.6, { ...o, wmin: 0.5 * s, wmax: 2.4 * s, off: 2.6, seed: 5, tip0: 0.1, tip1: 0.1 }) +
    stroke(d, 0.79, 0.95, { ...o, wmin: 0.7 * s, seed: 4, os1: 4, tip0: 0.2 })
  );
}

function belly(B) {
  const [cx, cy] = N(B, 0.42, 0.38);
  return `<ellipse cx="${f1(cx)}" cy="${f1(cy)}" rx="${f1(B.rx * 1.02)}" ry="${f1(B.ry * 0.98)}" fill="${CREAM}"/>`;
}
function cap(B) {
  return `M${pt(B, 1.3, -0.52)} C${pt(B, 0.8, -0.56)} ${pt(B, 0.5, -0.56)} ${pt(B, 0.26, -0.36)} C${pt(B, 0.04, -0.18)} ${pt(B, -0.2, 0.3)} ${pt(B, -0.6, 0.56)} C${pt(B, -0.8, 0.68)} ${pt(B, -1, 0.7)} ${pt(B, -1.3, 0.7)} L${pt(B, -1.3, -1.3)} L${pt(B, 1.3, -1.3)}Z`;
}
const CRAYON = [[0.83, 0.9, 7, 2.6], [0.9, 0.99, 9, 3], [0.94, 1.03, 18, 2.2], [0.76, 0.81, 9, 2.4], [1.04, 1.09, 8, 2]];
const crayon = (B, s) => CRAYON.map(([a, b, d, w], i) =>
  stroke(B.d, a, b, { prof: [[0, 1], [1, 1]], wmin: w * s, wmax: w * s, off: d, tip0: 0.15, tip1: 0.25, color: SAND_D, seed: i + 9 })).join('');

// the belly stroke leaves the ball at the back and flicks out into the tail: one gesture
function tailPath(B) {
  const g = P(B.d), a = at(g, 0.7);
  const tip = N(B, -1.52, -0.08);
  const c1 = [a.x + a.tx * 12, a.y + a.ty * 12];
  return { a, tip, flick: `M${f1(a.x)} ${f1(a.y)} C${f1(c1[0])} ${f1(c1[1])} ${f1(tip[0] + 10)} ${f1(tip[1] + 8)} ${f1(tip[0])} ${f1(tip[1])}` };
}
function tail(B, s, small) {
  const { a, tip, flick } = tailPath(B);
  const back = N(B, -0.97, -0.22);
  const fill = `${flick} C${f1(tip[0] + 8)} ${f1(tip[1] - 2)} ${f1(back[0] - 8)} ${f1(back[1] + 2)} ${f1(back[0])} ${f1(back[1])} L${f1(a.x + 6)} ${f1(a.y)}Z`;
  const W = (small ? 3 : 1.1) * s, Wm = (small ? 6.6 : 7.4) * s * 0.95;
  return `<path d="${fill}" fill="${SAND_D}"/>` +
    stroke(flick, 0, 1, { prof: [[0, 1], [0.5, 0.75], [1, 0]], wmin: W * 0.3, wmax: Wm, tip0: 1, tip1: 0.1, seed: 2, jitter: small ? 0 : 0.3 }) +
    (small ? '' : `<path d="M${f1(tip[0])} ${f1(tip[1])} C${f1(tip[0] + 8)} ${f1(tip[1] - 2)} ${f1(back[0] - 8)} ${f1(back[1] + 2)} ${f1(back[0])} ${f1(back[1])}" fill="none" stroke="${INK}" stroke-width="${1.1 * s}" stroke-linecap="round"/>`);
}

const line = (d, w, extra = '') =>
  `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;

function eye(B, mood, s, small) {
  const [x, y] = N(B, 0.58, -0.24);
  const lw = (small ? 5 : 3.8) * s;
  if (mood === 'break') return line(`M${x - 7} ${y} q7 6 14 0`, lw);
  if (mood === 'celebrating') return line(`M${x - 7} ${y + 3} q7 -9 14 0`, lw);
  if (mood === 'focus') { const r = 8.2 * (small ? 1.25 : 1); return `<path d="M${f1(x - r)} ${f1(y - 1)} h${f1(2 * r)} a${f1(r)} ${f1(r * 0.85)} 0 0 1 ${f1(-2 * r)} 0Z" fill="${INK}"/>` + line(`M${f1(x - r - 2)} ${f1(y - 1.5)} h${f1(2 * r + 4)}`, lw * 0.9); }
  const r = (mood === 'nudging' ? 10.5 : 9) * (small ? 1.25 : 1);
  return `<ellipse cx="${x}" cy="${y}" rx="${r * 0.88}" ry="${r}" fill="${INK}"/><circle cx="${x + r * 0.32}" cy="${y - r * 0.38}" r="${r * 0.34}" fill="#fff"/>`;
}
function streak(B, mood, s, small) {
  const [x, y] = N(B, 0.58, -0.24);
  const R = (mood === 'nudging' ? 15 : 13.5) * (small ? 1.15 : 1);
  const a0 = -0.35, a1 = 1.25 * Math.PI;
  const P0 = [x + R * Math.cos(a0), y + R * Math.sin(a0)], P1 = [x + R * Math.cos(a1), y + R * Math.sin(a1)];
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return `<path d="M${f1(P0[0])} ${f1(P0[1])} A${R} ${R} 0 ${large} 1 ${f1(P1[0])} ${f1(P1[1])}" fill="none" stroke="${RING}" stroke-width="${(small ? 4.5 : 3.6) * s}" stroke-linecap="round"/>`;
}
function beak(B, small) {
  const [x, y] = N(B, 0.97, -0.2);
  const L = small ? 18 : 15;
  return `<path d="M${f1(x - 3)} ${f1(y - 7)} L${f1(x + L)} ${f1(y + 1)} L${f1(x - 2)} ${f1(y + 7)}Z" fill="${BEAK}" stroke="${BEAK}" stroke-width="2" stroke-linejoin="round"/>`;
}

const WING_REST = (B) => `M${pt(B, 0.14, 0.2)} C${pt(B, -0.06, 0.04)} ${pt(B, -0.44, 0.06)} ${pt(B, -0.7, 0.42)} C${pt(B, -0.44, 0.52)} ${pt(B, -0.1, 0.5)} ${pt(B, 0.14, 0.2)}Z`;
const WING = 'M-4 -64 C-6 -84 -20 -104 -44 -114 C-56 -119 -66 -112 -62 -102 C-70 -98 -70 -88 -62 -86 C-68 -80 -64 -70 -56 -70 C-58 -62 -48 -58 -40 -62 C-30 -56 -12 -58 -4 -64Z';
const WING_PROF = [[0, 0.25], [0.25, 0.3], [0.4, 0.5], [0.5, 0.8], [0.65, 1], [0.8, 0.9], [0.9, 0.4], [1, 0.1]];

const POSE = {
  idle: { rx: 62, ry: 58, rot: 0, lift: 0 },
  working: { rx: 64, ry: 55, rot: 14, lift: 0 },
  focus: { rx: 74, ry: 46, rot: 0, lift: 0 },
  break: { rx: 60, ry: 56, rot: -12, lift: 0 },
  nudging: { rx: 52, ry: 68, rot: -4, lift: 12 },
  celebrating: { rx: 60, ry: 62, rot: -8, lift: 26 },
};

function legs(mood, s, lw) {
  const w = lw || 3.4 * s;
  if (mood === 'focus') return '';
  if (mood === 'celebrating' || mood === 'nudging') return line('M-12 -2 l-5 14 l-7 2 M12 -2 l4 14 l8 1', w);
  if (mood === 'break') return line('M4 -2 L5 14 l10 0', w);
  if (mood === 'working') return line('M-10 -2 L-18 14 l-8 0 M12 -2 L18 14 l9 0', w);
  return line('M-12 -2 L-13 14 l-8 0 M12 -2 L13 14 l9 0', w);
}

function bird(mood, uid, s, { small = false, lw } = {}) {
  const p = POSE[mood];
  const B = { rx: p.rx, ry: p.ry };
  B.d = ball(B.rx, B.ry);
  const cl = 'c' + uid;
  const fly = mood === 'celebrating';
  const wingUp = `<g transform="translate(${-B.rx * (small ? 0.2 : 0.12)} ${-B.ry + 60}) rotate(${small ? -18 : -8} -4 -64)${small ? ' scale(0.8)' : ''}"><path d="${WING}" fill="#E6C48E"/>${stroke(WING, 0.03, 0.86, { prof: WING_PROF, wmin: (small ? 2.6 : 1) * s, wmax: 5.4 * s, seed: 6, tip0: 0.3, jitter: small ? 0 : 1 })}</g>`;
  const wingRest = `<path d="${WING_REST(B)}" fill="${SAND_D}"/>` + (small ? '' : stroke(WING_REST(B), 0.02, 0.48, { prof: [[0, 0.3], [0.2, 1], [0.48, 0.1]], wmin: 0.6 * s, wmax: 3.2 * s, seed: 8, tip0: 0.2, tip1: 0.1 }));
  return `<defs><clipPath id="${cl}"><path d="${B.d}"/></clipPath></defs>
${legs(mood, s, lw)}
<g transform="rotate(${p.rot} 0 ${-B.ry})">
<path d="${B.d}" fill="${SAND}"/>
<g clip-path="url(#${cl})">${small ? '' : crayon(B, s)}${belly(B)}</g>
${fly ? '' : wingRest}
${tail(B, s, small)}
${outline(B, s, small)}
${beak(B, small)}
${streak(B, mood, s, small)}
${eye(B, mood, s, small)}
${fly ? wingUp : ''}
</g>`;
}

const ticks = (d, w) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round"/>`;
const extras = (mood) => {
  if (mood === 'break') return ticks('M150 44h12l-12 14h12 M170 28h8l-8 9h8', 3.5);
  if (mood === 'nudging') return ticks('M164 54 l12 -8 M168 70 l14 -1 M158 40 l5 -12', 4);
  if (mood === 'celebrating') return ticks('M156 46 l8 -12 M166 62 l14 -4 M146 32 l2 -12', 3.5);
  if (mood === 'working') return ticks('M14 98 h16 M8 114 h20 M16 130 h12', 3.5);
  return '';
};
const DISC = { idle: '#D6E3E0', working: '#D3E8C2', focus: '#CBD5EC', break: '#E5DAF0', nudging: '#FFDCCB', celebrating: '#FBE3A0' };

module.exports = {
  name: 'RD minimal v6 — ringed marker ball',
  idea: 'The v8 tapered marker line wrapped round one ball: heavy under the belly, lifting off over the crown. Sand ball with a cream face-and-belly disc; the belly stroke flicks out into the tail; a gold marker eye-ring (the little ringed plover). Moods are squash, stretch and tilt.',
  faceBg: DISC.idle,
  draw(mood, uid) {
    const p = POSE[mood];
    const gy = 166 - p.lift - (mood === 'focus' ? -12 : 0);
    return `<ellipse cx="100" cy="182" rx="${p.lift ? 30 : 46}" ry="4" fill="#E6D9BE"/>
<g transform="translate(100 ${gy})">${bird(mood, uid, 1)}</g>${extras(mood)}`;
  },
  glyph(mood, uid) {
    const p = POSE[mood];
    const k = 0.58;
    const y = 50 + p.ry * k + (mood === 'focus' ? 8 : mood === 'celebrating' ? 2 : mood === 'nudging' ? 2 : 4);
    let over = '';
    const badge = (fill, inner) => `<circle cx="81" cy="19" r="17" fill="${fill}" stroke="#fff" stroke-width="4"/>${inner}`;
    if (mood === 'working') over = `<circle cx="50" cy="50" r="46" fill="none" stroke="#C3DDB4" stroke-width="7"/><path d="M50 4 A46 46 0 1 1 7.6 67.9" fill="none" stroke="${GREEN}" stroke-width="7" stroke-linecap="round"/>`;
    if (mood === 'nudging') over = `<circle cx="50" cy="50" r="46" fill="none" stroke="${CORAL}" stroke-width="8"/>` + badge(CORAL, `<path d="M81 10v11" stroke="#fff" stroke-width="6" stroke-linecap="round"/><circle cx="81" cy="28.5" r="3.4" fill="#fff"/>`);
    if (mood === 'focus') over = badge('#4A5BA6', `<circle cx="81" cy="19" r="8.5" fill="none" stroke="#fff" stroke-width="3.6"/><circle cx="81" cy="19" r="3" fill="#fff"/>`);
    if (mood === 'break') over = badge('#8566B5', `<path d="M74.5 12.5h12.5l-12.5 13h13" fill="none" stroke="#fff" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>`);
    if (mood === 'celebrating') over = badge('#E3A21F', `<path d="M81 8.5l3 6.6 7.2.8-5.4 4.9 1.5 7.1-6.3-3.6-6.3 3.6 1.5-7.1-5.4-4.9 7.2-.8Z" fill="#fff" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/>`);
    return `<circle cx="50" cy="50" r="50" fill="${DISC[mood]}"/><g transform="translate(${mood === 'focus' ? 50 : 54} ${y}) scale(${k})">${bird(mood, uid, 1.8, { small: true, lw: 9 })}</g>${over}`;
  },
  icon() {
    return `<circle cx="50" cy="50" r="47" fill="#E4EFEB" stroke="#fff" stroke-width="6"/><defs><clipPath id="icc"><circle cx="50" cy="50" r="47"/></clipPath></defs><g clip-path="url(#icc)"><g transform="translate(26 104) scale(0.86)">${bird('idle', 'ic', 1.7, { small: true, lw: 10 })}</g></g>`;
  },
};
