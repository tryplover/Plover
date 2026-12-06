const { filter, eye, zz, sparkles, bang } = require('../lib.cjs');
const INK = '#6B4A35';
module.exports = {
  name: 'R1-D Marker chick (ported from canvas)',
  idea: 'One round body, brown marker outline, butter fill, blush cheeks, tiny curl on top.',
  faceBg: '#FFF7DA',
  draw(mood, uid) {
    const id = 'w' + uid;
    const up = mood === 'celebrating';
    const dx = mood === 'working' ? 4 : 0;
    const em = { idle: eye.open, working: eye.open, nudging: eye.shine, focus: eye.half, break: eye.sleep, celebrating: eye.happy }[mood];
    return `<defs>${filter(id)}</defs><g filter="url(#${id})" stroke-linecap="round" stroke-linejoin="round">
<ellipse cx="100" cy="182" rx="48" ry="6" fill="#E9DFC8" opacity="0.7"/>
<path d="M88 170 v10 M112 170 v10 M82 181 h12 M106 181 h12" stroke="${INK}" stroke-width="4" fill="none"/>
<path d="M100 48 C140 48 166 80 166 116 C166 150 138 174 100 174 C62 174 36 150 36 116 C36 80 60 48 100 48Z" fill="#F7E08A" stroke="${INK}" stroke-width="4.5"/>
<path d="M96 50 C90 36 102 30 106 40" fill="none" stroke="${INK}" stroke-width="4"/>
<ellipse cx="72" cy="118" rx="10" ry="6.5" fill="#F2A7A0" opacity="0.75"/><ellipse cx="128" cy="118" rx="10" ry="6.5" fill="#F2A7A0" opacity="0.75"/>
<path d="M94 108 L100 103 L106 108 L100 115Z" fill="#E8955A" stroke="${INK}" stroke-width="2.5"/>
<g transform="${up ? 'rotate(-42 122 126)' : ''}"><path d="M120 124 C140 116 154 130 144 146 C136 156 118 150 118 136Z" fill="#EFCB63" stroke="${INK}" stroke-width="4"/></g>
${em(82 + dx, 100, mood === 'nudging' ? 6 : undefined, INK)}${em(118 + dx, 100, mood === 'nudging' ? 6 : undefined, INK)}
${mood === 'break' ? zz(INK) : ''}${up ? sparkles('#F7E08A', INK) : ''}${mood === 'nudging' ? bang(INK) : ''}
</g>`;
  },
};
