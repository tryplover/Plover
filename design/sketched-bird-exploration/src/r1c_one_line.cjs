const { filter, eye, zz, sparkles, bang } = require('../lib.cjs');
const INK = '#2B2B2B';
module.exports = {
  name: 'R1-C One-line bird (brush gesture)',
  idea: 'The whole bird is one confident brush stroke (head, back, tail flick, belly) plus an eye dot and a tiny beak; one wash of colour sits slightly off-register under the line, like a quick ink-and-watercolour sketch.',
  faceBg: '#FFF4E0',
  draw(mood, uid) {
    const id = 'w' + uid;
    const up = mood === 'celebrating';
    const em = { idle: eye.open, working: eye.open, nudging: eye.shine, focus: eye.half, break: eye.sleep, celebrating: eye.happy }[mood];
    const look = mood === 'working' ? 3 : 0;
    return `<defs>${filter(id, 3, 0.05)}</defs>
<ellipse cx="96" cy="118" rx="62" ry="50" fill="#F9C98B" opacity="0.75" transform="translate(-6 6)"/>
<g filter="url(#${id})" stroke-linecap="round" stroke-linejoin="round" fill="none" stroke="${INK}">
<path d="M150 92 C148 62 120 48 96 56 C80 60 70 74 66 86 C56 84 36 80 18 70 C26 88 40 102 50 108 C48 140 76 164 110 160 C140 156 156 130 152 104" stroke-width="6"/>
<path d="${up ? 'M70 110 C70 86 84 70 98 66' : 'M74 112 C88 104 106 106 116 118'}" stroke-width="5"/>
<path d="M152 92 L166 98 L152 104" stroke-width="4" fill="#F2A541"/>
<path d="M98 160 L94 180 M116 158 L120 180" stroke-width="4"/>
</g>
${em(128 + look, 88, mood === 'nudging' ? 7 : 6, INK)}
${mood === 'break' ? zz(INK) : ''}${up ? sparkles('#F9C98B', INK) : ''}${mood === 'nudging' ? bang(INK, 180, 16) : ''}`;
  },
};
