const { filter, eye, zz, sparkles, bang } = require('../lib.cjs');
const INK = '#4A3426';
const BODY = 'M36 124 C32 84 62 52 106 52 C144 52 170 80 168 116 C166 150 138 174 100 174 C62 174 38 154 36 124Z';
module.exports = {
  name: 'R2-E Ringed blob (reference-1 shape, plover markings)',
  idea: 'Head and body are one leaning blob like the marker birds in reference 1, with ringed-plover plumage: sandy crown and back, white face and belly, a dark breast band that wraps to the body edges, orange beak. Sepia marker ink with a little hatching on the back.',
  faceBg: '#F6EEDD',
  faceViewBox: '88 56 96 96',
  draw(mood, uid) {
    const id = 'w' + uid, cl = 'c' + uid;
    const up = mood === 'celebrating';
    const dx = mood === 'working' ? 4 : 0;
    const em = { idle: eye.open, working: eye.open, nudging: eye.shine, focus: eye.half, break: eye.sleep, celebrating: eye.happy }[mood];
    const r = mood === 'nudging' ? 6.5 : 5;
    const pose = mood === 'nudging' ? 'rotate(-7 100 180)' : mood === 'break' ? 'translate(0 6) scale(1 0.96)' : up ? 'translate(0 -6)' : '';
    return `<defs>${filter(id, 2.2)}<clipPath id="${cl}"><path d="${BODY}"/></clipPath></defs>
<g filter="url(#${id})" stroke-linecap="round" stroke-linejoin="round">
<ellipse cx="100" cy="189" rx="50" ry="5" fill="#E4D6BC" opacity="0.7"/>
<path d="M88 172 L86 186 M114 172 L116 186 M80 187h12 M110 187h12" stroke="${INK}" stroke-width="3.5" fill="none"/>
<g transform="${pose}">
<path d="M40 132 C28 136 18 132 10 122 C22 122 32 120 38 114" fill="#D6B98C" stroke="${INK}" stroke-width="3.5"/>
<path d="${BODY}" fill="#FFFDF6"/>
<g clip-path="url(#${cl})">
<path d="M0 0 H200 V84 C184 74 166 72 152 80 C138 70 118 72 106 84 C90 100 68 116 30 132 L0 140Z" fill="#D6B98C"/>
<path d="M60 74 l9 -7 M76 64 l9 -7 M94 60 l9 -7 M52 92 l9 -7 M70 86 l9 -7" stroke="${INK}" stroke-width="2.5" opacity="0.35" fill="none"/>
<path d="M56 130 C88 148 140 148 174 124 L174 140 C140 164 86 164 52 144Z" fill="${INK}" opacity="0.9"/>
</g>
<path d="${BODY}" fill="none" stroke="${INK}" stroke-width="4.5"/>
<g transform="${up ? 'rotate(-40 58 118)' : ''}"><path d="M54 110 C72 102 96 108 102 124 C90 136 66 136 54 124Z" fill="#C9A473" stroke="${INK}" stroke-width="3.5"/><path d="M66 116 l14 2 M70 124 l12 1" stroke="${INK}" stroke-width="2" opacity="0.45"/></g>
<ellipse cx="120" cy="116" rx="8" ry="5" fill="#F2A99A" opacity="0.75"/><ellipse cx="163" cy="113" rx="5.5" ry="4.5" fill="#F2A99A" opacity="0.75"/>
<path d="M134 106 L149 105 L141 115Z" fill="#EE9A4D" stroke="${INK}" stroke-width="2.5"/>
${em(128 + dx, 99, r, INK)}${em(155 + dx, 97, r, INK)}
</g>
${mood === 'break' ? zz(INK, 150, 26) : ''}${up ? sparkles('#F2C14E', INK) : ''}${mood === 'nudging' ? bang(INK, 182, 14) : ''}
</g>`;
  },
};
