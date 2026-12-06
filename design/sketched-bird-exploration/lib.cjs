const MOODS = ['idle', 'working', 'focus', 'break', 'nudging', 'celebrating'];

const filter = (id, scale = 2.4, freq = 0.04, seed = 3) =>
  `<filter id="${id}" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="2" seed="${seed}"/><feDisplacementMap in="SourceGraphic" scale="${scale}"/></filter>`;

const eye = {
  open: (x, y, r = 4.5, ink) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${ink}"/>`,
  shine: (x, y, r, ink) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${ink}"/><circle cx="${x + r * 0.35}" cy="${y - r * 0.35}" r="${r * 0.32}" fill="#fff"/>`,
  half: (x, y, r = 5, ink) => `<path d="M${x - r} ${y - 1}h${2 * r}a${r} ${r} 0 0 1 ${-2 * r} 0Z" fill="${ink}"/>`,
  sleep: (x, y, r = 6, ink, w = 3.5) =>
    `<path d="M${x - r} ${y - 1}q${r} ${r} ${2 * r} 0" fill="none" stroke="${ink}" stroke-width="${w}" stroke-linecap="round"/>`,
  happy: (x, y, r = 6, ink, w = 3.5) =>
    `<path d="M${x - r} ${y + 2}q${r} ${-r * 1.3} ${2 * r} 0" fill="none" stroke="${ink}" stroke-width="${w}" stroke-linecap="round"/>`,
};

const zz = (ink, x = 150, y = 22) =>
  `<g fill="none" stroke="${ink}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M${x} ${y}h16l-16 18h16"/><path d="M${x + 26} ${y - 16}h9l-9 10h9" stroke-width="3"/></g>`;
const star = (cx, cy, r, fill, ink) => {
  const s = r * 0.3;
  return `<path d="M${cx} ${cy - r}L${cx + s} ${cy - s}L${cx + r} ${cy}L${cx + s} ${cy + s}L${cx} ${cy + r}L${cx - s} ${cy + s}L${cx - r} ${cy}L${cx - s} ${cy - s}Z" fill="${fill}" stroke="${ink}" stroke-width="2.5" stroke-linejoin="round"/>`;
};
const sparkles = (fill, ink) => star(30, 44, 16, fill, ink) + star(172, 56, 11, fill, ink) + star(160, 16, 7, fill, ink);
const bang = (ink, x = 168, y = 20) =>
  `<g stroke="${ink}" stroke-linecap="round" fill="${ink}"><path d="M${x} ${y}v22" stroke-width="6" fill="none"/><circle cx="${x}" cy="${y + 34}" r="3.6" stroke="none"/></g>`;

module.exports = { MOODS, filter, eye, zz, sparkles, star, bang };
