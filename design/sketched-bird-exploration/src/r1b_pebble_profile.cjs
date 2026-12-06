const { filter, eye, zz, sparkles, bang } = require('../lib.cjs');
const INK = '#3A2E26';
module.exports = {
  name: 'R1-B Pebble plover (side profile)',
  idea: 'Real plovers are horizontal pebbles with a round head, short stubby beak and twig legs. Side profile, one big eye, a single dark neck band, sandy back / white belly split. Drawn with warm sepia ink.',
  draw(mood, uid) {
    const id = 'w' + uid;
    const up = mood === 'celebrating';
    const look = mood === 'working' ? 3 : 0;
    const em = { idle: eye.open, working: eye.open, nudging: eye.shine, focus: eye.half, break: eye.sleep, celebrating: eye.happy }[mood];
    const tilt = mood === 'nudging' ? 'rotate(-8 120 90)' : mood === 'break' ? 'rotate(6 120 90) translate(0 6)' : '';
    return `<defs>${filter(id, 2.2)}</defs><g filter="url(#${id})" stroke-linecap="round" stroke-linejoin="round">
<ellipse cx="96" cy="184" rx="52" ry="5" fill="#E2D6BE" opacity="0.7"/>
<path d="M84 150 L80 180 M106 152 L108 180 M72 181h14 M102 181h14" stroke="${INK}" stroke-width="3.5" fill="none"/>
<path d="M28 108 C26 82 56 66 92 70 C112 72 124 84 128 100 C134 128 120 156 88 158 C56 160 30 138 28 108Z" fill="#FFFDF8" stroke="${INK}" stroke-width="4"/>
<path d="M30 104 C40 84 70 74 100 80 C118 84 126 96 128 106 C110 102 78 104 52 116 C40 120 32 116 30 104Z" fill="#D8BC8E"/>
<path d="M28 108 C18 104 10 96 8 88 C18 92 28 92 34 92" fill="#D8BC8E" stroke="${INK}" stroke-width="3.5"/>
<g transform="${up ? 'rotate(-38 60 104)' : ''}"><path d="M48 104 C64 96 88 98 98 108 C86 120 62 124 46 116Z" fill="#C9A673" stroke="${INK}" stroke-width="3.5"/></g>
<g transform="${tilt}">
<circle cx="132" cy="82" r="36" fill="#FFFDF8" stroke="${INK}" stroke-width="4"/>
<path d="M98 76 C104 54 126 44 146 48 C160 52 168 62 168 74 C150 66 120 66 98 76Z" fill="#D8BC8E"/>
<path d="M104 106 C116 118 146 118 160 104" fill="none" stroke="${INK}" stroke-width="8"/>
<path d="M166 84 L180 88 L166 94Z" fill="#E8A04E" stroke="${INK}" stroke-width="2.5"/>
<path d="M134 74 C140 68 152 68 158 74" fill="none" stroke="${INK}" stroke-width="5" opacity="0.85"/>
${em(146 + look, 84, mood === 'nudging' ? 7 : 6, INK)}
<ellipse cx="134" cy="98" rx="7" ry="4.5" fill="#F0B0A0" opacity="0.7"/>
</g>
${mood === 'break' ? zz(INK, 156, 26) : ''}${up ? sparkles('#F2C14E', INK) : ''}${mood === 'nudging' ? bang(INK, 186, 14) : ''}
</g>`;
  },
};
