// Fine 0.3mm HB mechanical pencil: one crisp even line per mark, ruled parallel hatching (crossed in the core shadow), faint construction lines.
const make = require('./zf_stroke_base.cjs');
const HB = '#3B3E44';
function lines(H, ang, gap, w, alpha, seed, box) {
  const [x0, y0, x1, y1] = box;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, R = Math.hypot(x1 - x0, y1 - y0) / 2;
  const a = (ang * Math.PI) / 180, dx = Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx;
  const r = H.rng(seed);
  let s = '';
  for (let d = -R; d <= R; d += gap) {
    const px = cx + nx * d, py = cy + ny * d;
    const l0 = -R + r() * 4, l1 = R - r() * 4;
    s += H.basePencil([[px + dx * l0, py + dy * l0], [px + dx * l1, py + dy * l1]], { w, seed: seed + Math.round(d * 7), passes: 1, n: 4, jit: 0, wob: 0, tin: 0.03, tout: 0.08, alpha: alpha * (0.85 + r() * 0.15), color: HB });
  }
  return s;
}
// Shade field: ruled lines masked by a radial falloff, so the tone lives on the shadow side only.
function field(id, clip, cx, cy, r0, r1, op, inner, H) {
  return `<radialGradient id="m${id}" cx="${cx}" cy="${cy}" r="${r1}" gradientUnits="userSpaceOnUse"><stop offset="${r0}" stop-color="#000"/><stop offset="1" stop-color="#fff" stop-opacity="${op}"/></radialGradient><mask id="k${id}"><rect x="-50" y="-50" width="300" height="300" fill="url(#m${id})"/></mask><g clip-path="url(#${clip})" mask="url(#k${id})">${inner}</g>`;
}
module.exports = make({
  name: 'ZF stroke · fine 0.3mm HB (draft)',
  idea: 'The v10t bird drawn with a 0.3mm HB mechanical pencil: one crisp even line per mark with a slight lift at the ends, shading built from ruled parallel hatching (crossed in the core shadow), and faint construction circles like a sketchbook study.',
  graph: '#2E3035',
  dark: '#1F2024',
  pencil(pts, o, H) {
    const g = H.ctx === 'glyph';
    const many = (o.passes ?? 3) >= 3;
    return H.basePencil(pts, Object.assign({}, o, {
      w: (o.w ?? 2) * (g ? 0.78 : 0.55) * (many ? 1.15 : 1), passes: many && !g ? 2 : 1, jit: g ? 0.15 : 0.35, wob: 0.12,
      tin: 0.05, tout: 0.1, floor: 0.25, alpha: Math.min(1, (o.alpha ?? 0.8) * 1.1),
      color: o.color === undefined || o.color === H.GRAPH ? HB : o.color,
    }));
  },
  hatch(guide, o, H) {
    const { count = 12, len = 10, ang = -50, seed = 7, alpha = 0.5, color } = o;
    const pts = H.sample(guide, count * 2);
    const a = (ang * Math.PI) / 180;
    const g = H.ctx === 'glyph';
    let s = '';
    pts.forEach(([x, y]) => {
      const x1 = x + Math.cos(a) * len * 0.8, y1 = y + Math.sin(a) * len * 0.8;
      s += H.basePencil([[x, y], [x1, y1]], { w: g ? 1.6 : 0.6, seed: seed + Math.round(x * 3 + y), passes: 1, n: 4, jit: 0, wob: 0, tin: 0.05, tout: 0.2, alpha: alpha * 1.3, color: color && color !== H.GRAPH ? color : HB });
    });
    return s;
  },
  ballHatch(c, H) {
    const box = [46, 56, 154, 164];
    return field('a' + c, c, 122, 84, 0.55, 76, 0.9, lines(H, -58, 3.1, 0.55, 0.55, 31, box), H) +
      field('b' + c, c, 122, 84, 0.78, 74, 0.8, lines(H, 32, 3.4, 0.5, 0.45, 37, box), H);
  },
  grain(id) {
    return `<filter id="${id}" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves="1" seed="5" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -0.8 1.35" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter>`;
  },
  ballUnder(uid, c, H) {
    return `<g opacity="0.16">${H.basePencil(H.arc(100, 110, 55, 53, 0, 360, 40), { w: 0.5, passes: 1, seed: 3, jit: 0, wob: 0.2, color: HB, n: 80, tin: 0.02, tout: 0.02 })}${H.basePencil([[100, 52], [100, 168]], { w: 0.5, passes: 1, seed: 4, jit: 0, wob: 0, color: HB })}${H.basePencil([[40, 110], [160, 110]], { w: 0.5, passes: 1, seed: 5, jit: 0, wob: 0, color: HB })}</g>`;
  },
  glyphHatch(bc, bx, by, H) {
    return field('g' + bc, bc, bx + 18, by - 18, 0.62, 56, 0.9, lines(H, -58, 6, 1.3, 0.5, 9, [bx - 36, by - 34, bx + 36, by + 34]), H);
  },
});
