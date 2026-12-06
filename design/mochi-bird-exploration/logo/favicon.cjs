// Hand-drawn 16 px favicons: one character per pixel. . clear, S sage, C cream, D sand, I ink, A amber, B blush, b brown, a amber half-tone (beak tip)
const {C} = require('./marks.cjs');
const P = {S: C.sage, C: C.cream, D: C.sand, I: C.ink, A: C.amber, B: C.blush, b: C.brown, a: '#EBCB8C'};
const FAV = {
  main: {name: 'F1 · Mochi face (L2)', cap: 'Sand cap that dips at the sides, two ink eyes, a 2-pixel beak with a soft tip, blush cheeks. Flat. No line.', g: [
    '..SSSSSSSSSSSS..',
    '.SSSSSSSSSSSSSS.',
    'SSSSSDDDDDDSSSSS',
    'SSSDDDDDDDDDDSSS',
    'SSDDDDDDDDDDDDSS',
    'SSDDDDDDDDDDDDSS',
    'SDDDDCCCCCCDDDDS',
    'SCCCCCCCCCCCCCCS',
    'SCCCICCCCCCICCCS',
    'SCCCICCAACCICCCS',
    'SCBBCCCaaCCCBBCS',
    'SCCCCCCCCCCCCCCS',
    'SSCCCCCCCCCCCCSS',
    'SSSCCCCCCCCCCSSS',
    '.SSSSSSSSSSSSSS.',
    '..SSSSSSSSSSSS..']},
  corner: {name: 'F3 · Mochi from the corner', cap: 'The chosen logo, with the brown line.', g: [
    '..SSSSSSSSSSSS..',
    '.SSSSSSSSSSSSSS.',
    'SSSSSSSSSSSSSSSS',
    'SSSSSSSbbbbbbSSS',
    'SSSSSbbDDDDDDbbS',
    'SSSSbDDDDDDDDDDb',
    'SSSbDDDDDDDDDDDD',
    'SSSbDDDDDDDCCCCC',
    'SSbDDDDDCCCCCCCC',
    'SSbDDDCCCCCCCCCC',
    'SSbDCCCCCCCCCbCC',
    'SSbCCCCCCCCCCbCC',
    'SSbCCCbCCCAACCCC',
    'SSSbCCbCCCAACCBB',
    '.SSbCCCCCCCCCCC.',
    '..SSbBBCCCCCCC..']},
  peek: {name: 'F2 · Mochi peeks (L1a)', cap: 'The head rises from the bottom edge. Flat. No line.', g: [
    '..SSSSSSSSSSSS..',
    '.SSSSSSSSSSSSSS.',
    'SSSSSSSSSSSSSSSS',
    'SSSSSSSSSSSSSSSS',
    'SSSSSDDDDDDSSSSS',
    'SSSDDDDDDDDDDSSS',
    'SSDDDDDDDDDDDDSS',
    'SSDDDDDDDDDDDDSS',
    'SDDDDCCCCCCDDDDS',
    'SCCCCCCCCCCCCCCS',
    'SCCCICCCCCCICCCS',
    'SCCCICCAACCICCCS',
    'SCBBCCCaaCCCBBCS',
    'SCCCCCCCCCCCCCCS',
    '.CCCCCCCCCCCCCC.',
    '..CCCCCCCCCCCC..']},
};
function favSvg(k) {
  const r = [];
  FAV[k].g.forEach((row, y) => [...row].forEach((ch, x) => { if (P[ch]) r.push(`<rect x="${x}" y="${y}" width="1" height="1" fill="${P[ch]}"/>`); }));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">${r.join('')}</svg>`;
}
module.exports = {FAV, favSvg};
if (require.main === module) for (const k of Object.keys(FAV)) require('fs').writeFileSync(require('path').join(__dirname, `favicon-16-${k}.svg`), favSvg(k));
