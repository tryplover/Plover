// Mochi as 1950s mid-century limited animation: geometric ovals and teardrops, a thin ink line printed
// slightly off-register from flat colour, dry-brush sand, and poses made from a few bold shape swaps.
const INK = '#2F4236', CREAM = '#FAF6EC', SAND = '#D9CFB4', SAND_D = '#BFAE86', SAND_L = '#E8E0CB', AMBER = '#E3B55B';
const BLUSH = '#EBC7B4', SAGE = '#5E7F6B', SAGE_L = '#DCE5DC';
const f = n => +n.toFixed(2);
const rad = a => a * Math.PI / 180;

// teardrop: tip at T, round end of radius r centred L away along angle a
function tear([tx, ty], a, L, r) {
  const cx = tx + L * Math.cos(rad(a)), cy = ty + L * Math.sin(rad(a));
  const b = Math.acos(r / L), back = rad(a) + Math.PI;
  const p1 = [cx + r * Math.cos(back + b), cy + r * Math.sin(back + b)];
  const p2 = [cx + r * Math.cos(back - b), cy + r * Math.sin(back - b)];
  return `M${f(tx)} ${f(ty)}L${f(p1[0])} ${f(p1[1])}A${r} ${r} 0 1 1 ${f(p2[0])} ${f(p2[1])}Z`;
}
const oval = (cx, cy, rx, ry) => `M${f(cx - rx)} ${cy}a${rx} ${ry} 0 1 0 ${f(2 * rx)} 0a${rx} ${ry} 0 1 0 ${f(-2 * rx)} 0Z`;

function defs(u) {
  return `<defs>
<filter id="db${u}" x="-20%" y="-20%" width="140%" height="140%">
 <feTurbulence type="fractalNoise" baseFrequency="0.018 0.32" numOctaves="2" seed="7" result="n"/>
 <feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -3.2 0 0 0 2.45" result="m"/>
 <feComposite in="SourceGraphic" in2="m" operator="in"/>
</filter></defs>`;
}

const RIG = {
  idle: { lean: -3, hop: 0, tilt: -7, eyes: 'open', look: [0, 0],
    wl: [100, 28, 11], wr: [72, 27, 10.5], feet: ['stand', 'toe'], extra: '' },
  working: { lean: 7, hop: 2, tilt: 10, eyes: 'down', look: [3, 4],
    wl: [104, 27, 11], wr: [128, 26, 10.5], feet: ['stand', 'stand'], extra: 'pencil' },
  focus: { lean: 0, hop: 0, tilt: 3, eyes: 'calm', look: [0, 1],
    wl: [96, 28, 11], wr: [86, 28, 11], feet: ['stand', 'stand'], extra: 'focus' },
  break: { lean: -4, hop: 9, tilt: -14, eyes: 'shut', look: [0, 2], squat: 1,
    wl: [112, 26, 11.5], wr: [70, 26, 11.5], feet: ['tuck', 'tuck'], extra: 'zz' },
  nudging: { lean: -5, hop: -2, tilt: 9, eyes: 'wide', look: [3, 0],
    wl: [104, 28, 11], wr: [-50, 30, 11], feet: ['toe', 'stand'], extra: 'bang' },
  celebrating: { lean: 2, hop: -14, tilt: -5, eyes: 'happy', look: [0, 0],
    wl: [-145, 30, 11], wr: [-30, 31, 11.5], feet: ['dangle', 'dangle2'], extra: 'stars' },
};

function feet(kind, x, s) {
  const y0 = 164;
  const P = {
    stand: `M${x} ${y0}L${x} 176M${x} 176L${x - 7 * s} 181M${x} 176L${x + s} 183M${x} 176L${x + 7 * s} 180`,
    toe: `M${x} ${y0}L${x + 4 * s} 171L${x + 1 * s} 177M${x + s} 177L${x - 6 * s} 180M${x + s} 177L${x + 2 * s} 183M${x + s} 177L${x + 8 * s} 179`,
    tuck: `M${x - 6} 172L${x - 1} 176L${x + 6} 173M${x - 1} 176L${x} 179`,
    dangle: `M${x} ${y0}L${x - 3} 174M${x - 3} 174L${x - 9} 178M${x - 3} 174L${x - 4} 181M${x - 3} 174L${x + 2} 180`,
    dangle2: `M${x} ${y0}L${x + 4} 172M${x + 4} 172L${x - 1} 179M${x + 4} 172L${x + 5} 180M${x + 4} 172L${x + 10} 177`,
  };
  return `<path d="${P[kind]}" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
}

function eyes(kind, hx, hy, [lx, ly]) {
  const out = [];
  for (const q of [-1, 1]) {
    const x = hx + q * 19 + lx, y = hy + 9 + ly;
    if (kind === 'open') out.push(`<ellipse cx="${x}" cy="${y}" rx="3.4" ry="6" fill="${INK}"/>`);
    if (kind === 'wide') out.push(`<ellipse cx="${x}" cy="${y - 1}" rx="3.8" ry="6.8" fill="${INK}"/>`);
    if (kind === 'down') out.push(`<ellipse cx="${x}" cy="${y}" rx="3.4" ry="4.6" fill="${INK}"/>`);
    if (kind === 'calm') out.push(`<ellipse cx="${x}" cy="${y + 2}" rx="3.2" ry="4.4" fill="${INK}"/>`);
    if (kind === 'shut') out.push(`<path d="M${x - 5.5} ${y}q5.5 5 11 0" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>`);
    if (kind === 'happy') out.push(`<path d="M${x - 5.5} ${y + 2}l5.5 -6l5.5 6" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`);
  }
  return out.join('');
}

function head(m, u, hx, hy, rg, off, lw, mini) {
  const H = oval(hx, hy, 50, 41);
  const cap = `M${hx - 60} ${hy - 50}H${hx + 60}V${hy - 4}L${hx + 30} ${hy - 9}Q${hx} ${hy + 3} ${hx - 30} ${hy - 9}L${hx - 60} ${hy - 4}Z`;
  const open = m === 'celebrating';
  const beak = open
    ? `M${hx - 6} ${hy + 14}L${hx + 6} ${hy + 14}L${hx + 0.5} ${hy + 20}ZM${hx - 4.5} ${hy + 21.5}L${hx + 5} ${hy + 21.5}L${hx + 0.5} ${hy + 26}Z`
    : `M${hx - 6.5} ${hy + 14}L${hx + 6} ${hy + 14}L${hx + 0.5} ${hy + 24}Z`;
  const fill = `<g transform="translate(${off})">
<path d="${H}" fill="${CREAM}"/>
<clipPath id="hc${u}"><path d="${H}"/></clipPath>
<g clip-path="url(#hc${u})"><path d="${cap}" fill="${SAND_L}"/><path d="${cap}" fill="${SAND}" filter="url(#db${u})"/></g>
<ellipse cx="${hx - 29}" cy="${hy + 20}" rx="6.5" ry="3.6" fill="${BLUSH}"/><ellipse cx="${hx + 29}" cy="${hy + 20}" rx="6.5" ry="3.6" fill="${BLUSH}"/>
<path d="${beak}" fill="${AMBER}"/></g>`;
  const line = `<path d="${H}" fill="none" stroke="${INK}" stroke-width="${lw}" pathLength="100" stroke-dasharray="58 3 39 0"/>
${mini ? '' : `<path d="M${hx - 3} ${hy - 40}l-3 -8M${hx + 1} ${hy - 40}l2 -9M${hx + 4} ${hy - 39}l6 -6" stroke="${INK}" stroke-width="${lw}" stroke-linecap="round"/>`}
${mini ? `<g transform="translate(${hx} ${hy + 9}) scale(1.3) translate(${-hx} ${-hy - 9})">${eyes(rg.eyes, hx, hy, rg.look)}</g>` : eyes(rg.eyes, hx, hy, rg.look)}
<path d="${beak}" fill="none" stroke="${INK}" stroke-width="${lw * .8}" stroke-linejoin="round"/>`;
  return fill + line;
}

function wing(u, S, [a, L, r], off, lw) {
  const d = tear(S, a, L, r);
  return `<g transform="translate(${off})"><path d="${d}" fill="${SAND_L}"/><path d="${d}" fill="${SAND_D}" filter="url(#db${u})"/></g>
<path d="${d}" fill="none" stroke="${INK}" stroke-width="${lw}" stroke-linejoin="round"/>`;
}

const BACK = {
  idle: 'M38 120C30 84 62 60 104 66C146 72 176 92 168 128C160 162 128 150 100 160C68 172 46 152 38 120Z',
  working: 'M30 128C26 96 54 74 92 78C136 82 178 96 172 132C166 166 120 160 92 168C60 176 34 158 30 128Z',
  focus: 'M100 52a68 64 0 1 0 0.1 0Z',
  break: 'M34 150C30 118 60 104 98 108C140 112 176 120 170 150C164 178 130 172 100 178C66 184 38 176 34 150Z',
  nudging: 'M40 112C34 72 74 54 114 60C156 66 178 100 166 134C156 162 120 152 94 162C62 172 44 146 40 112Z',
  celebrating: 'M100 34L114 72L156 60L132 96L170 120L126 124L134 166L100 140L66 166L74 124L30 120L68 96L44 60L86 72Z',
};

function extra(kind) {
  if (kind === 'pencil') return `<g transform="rotate(-28 128 150)"><rect x="106" y="146" width="40" height="7" fill="${SAGE}"/><path d="M106 146l-8 3.5l8 3.5Z" fill="${SAND}"/>
<path d="M106 146h40v7h-40ZM106 146l-8 3.5l8 3.5" fill="none" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/><path d="M98 149.5l2.6 -1.1v2.2Z" fill="${INK}"/></g>`;
  if (kind === 'zz') return `<path d="M146 46h10l-10 11h10M162 30h7l-7 8h7" fill="none" stroke="${SAGE}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (kind === 'bang') return `<g transform="rotate(10 168 40)"><path d="M168 20l11 20l-11 20l-11 -20Z" fill="${SAND}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>
<path d="M168 31v11" stroke="${INK}" stroke-width="3" stroke-linecap="round"/><circle cx="168" cy="48" r="1.8" fill="${INK}"/></g>
<path d="M176 76l8 -3M174 88l9 1" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>`;
  if (kind === 'stars') return [[34, 50, 7, SAGE], [168, 40, 9, SAND_D], [176, 96, 5, SAGE]].map(([x, y, s, c]) =>
    `<path d="M${x} ${y - s}L${x + s * .25} ${y - s * .25}L${x + s} ${y}L${x + s * .25} ${y + s * .25}L${x} ${y + s}L${x - s * .25} ${y + s * .25}L${x - s} ${y}L${x - s * .25} ${y - s * .25}Z" fill="${c}"/>`).join('');
  return '';
}

function bird(m, u) {
  const rg = RIG[m], off = '3 -2.2', lw = 1.8;
  const hx = 100, hy = 74 + (rg.squat ? 8 : 0);
  const body = tear([100, 96], 90, 45 - (rg.squat ? 3 : 0), 35);
  const tail = 'M124 160L146 170L128 172Z';
  let o = defs(u) + `<path d="${BACK[m]}" fill="${m === 'celebrating' ? '#EFE3BE' : SAGE_L}" transform="translate(-4 3)"/>`;
  o += extra(rg.extra === 'pencil' ? '' : rg.extra);
  let b = '';
  b += feet(rg.feet[0], 88, 1) + feet(rg.feet[1], 112, -1);
  b += `<g transform="translate(${off})"><path d="${tail}" fill="${SAND_D}"/></g><path d="${tail}" fill="none" stroke="${INK}" stroke-width="${lw}" stroke-linejoin="round"/>`;
  b += `<g transform="translate(${off})"><path d="${body}" fill="${CREAM}"/></g><path d="${body}" fill="none" stroke="${INK}" stroke-width="${lw}" pathLength="100" stroke-dasharray="70 4 26 0"/>`;
  b += `<path d="M96 168q-3 -4 0 -8" fill="none" stroke="${INK}" stroke-width="1.2" opacity=".5"/>`;
  b += wing(u, [72, 116], rg.wl, off, lw);
  b += `<g transform="rotate(${rg.tilt} ${hx} ${hy + 36})">${head(m, u, hx, hy, rg, off, lw)}</g>`;
  b += wing(u, [128, 116], rg.wr, off, lw);
  if (rg.extra === 'pencil') b += extra('pencil');
  o += `<g transform="translate(0 ${rg.hop}) rotate(${rg.lean} 100 175)">${b}</g>`;
  return o;
}

function face(m, u) {
  const rg = RIG[m];
  return defs(u) + `<g transform="rotate(${rg.tilt * .6} 50 54) translate(50 53) scale(.96) translate(-100 -80)">${head(m, u, 100, 80, rg, '3 -2.4', 4.2, true)}</g>`;
}

module.exports = {
  name: 'Mid-century · Mochi in 1950s limited animation',
  idea: 'Mochi built from geometric ovals and teardrops, a thin ink line printed a little off-register from the flat colour, dry-brush sand on the cap and wings, and a flat kidney shape behind. Each mood is a few bold shape swaps, not smooth motion.',
  bird, face,
};
