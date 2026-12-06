const { filter, eye, zz, sparkles, bang } = require('../lib.cjs');
const INK = '#2F4236';
const BODY = 'M100 40 C136 40 160 70 160 108 C160 146 134 170 100 170 C66 170 40 146 40 108 C40 70 64 40 100 40Z';
module.exports = {
  name: 'R1-A Pencil plover (front, round, collar band)',
  idea: 'Round front-facing body in Plover green ink + cream, dark collar band, longer legs, pencil retrace line.',
  draw(mood, uid) {
    const id = 'w' + uid;
    const up = mood === 'celebrating';
    const dx = mood === 'working' ? 4 : 0;
    const e = (x, y) =>
      ({ idle: eye.open, working: eye.open, nudging: eye.shine, focus: eye.half, break: eye.sleep, celebrating: eye.happy })[mood](x + dx, y, mood === 'nudging' ? 6 : undefined, INK);
    return `<defs>${filter(id)}</defs><g filter="url(#${id})" stroke-linecap="round" stroke-linejoin="round">
<ellipse cx="100" cy="190" rx="44" ry="5" fill="#D9CFB4" opacity="0.6"/>
<path d="M88 166 L86 186 M112 166 L114 186 M79 187 h13 M108 187 h13" stroke="${INK}" stroke-width="3.5" fill="none"/>
<path d="${BODY}" fill="#F3EEE1" stroke="${INK}" stroke-width="4"/>
<path d="${BODY}" fill="none" stroke="${INK}" stroke-width="2" opacity="0.3" transform="translate(2 -1.5) rotate(1 100 105)"/>
<path d="M62 134 C72 160 128 160 138 134 C122 146 78 146 62 134Z" fill="#FAF6EC"/>
<path d="M50 112 C76 126 124 126 150 112" fill="none" stroke="${INK}" stroke-width="7" opacity="0.85"/>
<path d="M98 42 C94 30 104 25 108 33 M104 41 C107 31 117 31 117 38" fill="none" stroke="${INK}" stroke-width="3.5"/>
<ellipse cx="70" cy="108" rx="9" ry="6" fill="#F0B8A8" opacity="0.7"/><ellipse cx="130" cy="108" rx="9" ry="6" fill="#F0B8A8" opacity="0.7"/>
<path d="M93 103 L107 103 L100 112Z" fill="#E3B55B" stroke="${INK}" stroke-width="2.5"/>
<g transform="${up ? 'rotate(-44 126 124)' : ''}"><path d="M126 122 C146 116 158 132 148 148 C140 158 124 152 122 138Z" fill="#D9CFB4" stroke="${INK}" stroke-width="3.5"/></g>
${e(84, 94)}${e(116, 94)}
${mood === 'break' ? zz(INK) : ''}${up ? sparkles('#E3B55B', INK) : ''}${mood === 'nudging' ? bang(INK) : ''}
</g>`;
  },
};
