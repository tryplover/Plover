// Soft 6B graphite: fewer, fatter, darker passes; smudged grain; a rubbed tonal shadow instead of busy hatching.
const make = require('./zf_stroke_base.cjs');
module.exports = make({
  name: 'ZF stroke · soft 6B graphite (draft)',
  idea: 'The v10t bird drawn with a blunt 6B: one or two thick dark passes per line, a soft smudged grain, and the shading rubbed in with a finger as a tonal shadow rather than hatched.',
  graph: '#262422',
  dark: '#1A1918',
  pencil(pts, o, H) {
    const g = H.ctx === 'glyph';
    const passes = Math.max(1, Math.round((o.passes ?? 3) * 0.55));
    return H.basePencil(pts, Object.assign({}, o, {
      w: (o.w ?? 2) * (g ? 1.15 : 1.75), passes, jit: (o.jit ?? 1.1) * 0.7,
      alpha: Math.min(1, (o.alpha ?? 0.8) * 1.12), wob: (o.wob ?? 0.9) * 0.6, floor: 0.6,
      tin: (o.tin ?? 0.18) * 0.7, tout: (o.tout ?? 0.3) * 0.8,
    }));
  },
  hatch(guide, o, H) {
    return H.baseHatch(guide, Object.assign({}, o, { count: Math.max(2, Math.ceil((o.count ?? 12) * 0.45)), alpha: (o.alpha ?? 0.5) * 0.6, len: (o.len ?? 10) * 1.2 }));
  },
  grain(id) {
    return `<filter id="${id}" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur in="SourceGraphic" stdDeviation="0.45" result="b"/><feTurbulence type="fractalNoise" baseFrequency="0.55" numOctaves="2" seed="5" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -1.3 1.5" result="m"/><feComposite in="b" in2="m" operator="in"/></filter>`;
  },
  ballUnder(uid, c, H) {
    return `<radialGradient id="rg${uid}" cx="118" cy="86" r="74" gradientUnits="userSpaceOnUse"><stop offset="0.45" stop-color="${H.GRAPH}" stop-opacity="0"/><stop offset="1" stop-color="${H.GRAPH}" stop-opacity="0.42"/></radialGradient>` +
      `<filter id="rt${uid}" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.45" numOctaves="3" seed="9" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -0.9 1.25" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter>` +
      `<g clip-path="url(#${c})" filter="url(#rt${uid})"><ellipse cx="100" cy="110" rx="51" ry="49" fill="url(#rg${uid})"/></g>`;
  },
  glyphUnder(bc, bx, by, rx, ry, H) {
    return `<radialGradient id="rg${bc}" cx="${bx + 18}" cy="${by - 16}" r="52" gradientUnits="userSpaceOnUse"><stop offset="0.5" stop-color="${H.GRAPH}" stop-opacity="0"/><stop offset="1" stop-color="${H.GRAPH}" stop-opacity="0.3"/></radialGradient><g clip-path="url(#${bc})"><ellipse cx="${bx}" cy="${by}" rx="${rx}" ry="${ry}" fill="url(#rg${bc})"/></g>`;
  },
});
