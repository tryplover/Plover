// Baseline: the suggested Mochi as it is today (one pose for every mood), for comparison with the styles.
const { bird, L, BR } = require('./mochi.cjs');
const LOOK = { ...L.V4, hx: 57, hh: 49, hy: 84, gap: 26, bw: .8, bh: .74, e: [3.6, 8], col: BR };
const inner = () => Buffer.from(bird(LOOK), 'base64').toString().replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
module.exports = {
  name: 'Baseline · the suggested Mochi today',
  idea: 'H8 Baby head, T2 eyes, V4 Brush line, soft brown. No moods yet: every mood shows the same pose.',
  bird: () => `<svg x="0" y="0" width="200" height="200" viewBox="12 8 176 178">${inner()}</svg>`,
  face: () => `<svg x="0" y="0" width="100" height="100" viewBox="40 30 120 120">${inner()}</svg>`,
};
