// Hand-inked line helpers. pathLength=100 lets us pick arc fractions.
// heavy: [[from, len, width]...] pressure strokes; gap: [at, len] break; over: extra short overshoot path.
function ink(d, { w = 3.2, color, heavy = [], gap = null, over = '', fill = 'none', fillShift = 'translate(-2.5 2)', fillOpacity = 1 } = {}) {
  const fillPart = fill === 'none' ? '' : `<path d="${d}" fill="${fill}" opacity="${fillOpacity}" transform="${fillShift}"/>`;
  const dash = gap ? `stroke-dasharray="${gap[0]} ${gap[1]} ${100 - gap[0] - gap[1]} 0"` : '';
  const main = `<path d="${d}" pathLength="100" fill="none" stroke="${color}" stroke-width="${w}" ${dash}/>`;
  const press = heavy
    .map(([from, len, pw]) => `<path d="${d}" pathLength="100" fill="none" stroke="${color}" stroke-width="${pw}" stroke-dasharray="0 ${from} ${len} ${100}"/>`)
    .join('');
  const os = over ? `<path d="${over}" fill="none" stroke="${color}" stroke-width="${w * 0.8}"/>` : '';
  return fillPart + main + press + os;
}
const organic = (id, f = 0.018, s = 3) =>
  `<filter id="${id}" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="${f}" numOctaves="1" seed="11"/><feDisplacementMap in="SourceGraphic" scale="${s}"/></filter>`;
module.exports = { ink, organic };
