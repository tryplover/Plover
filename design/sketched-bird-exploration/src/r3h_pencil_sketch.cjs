const { eye, zz, star, bang } = require('../lib.cjs');
const INK = '#46433F';
const SAND = '#EEE8DC';
const SAND2 = '#F7F3EA';
const BEAK = '#EE9A4D';
const BLUSH = '#F4B3A6';
const BODY = 'M34 122 C30 84 60 54 104 54 C142 54 168 80 167 114 C166 148 138 172 100 172 C62 172 38 152 34 122Z';

const wob = (id, f = 0.022, s = 3.4) =>
  `<filter id="${id}" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="${f}" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="${s}"/></filter>`;

const eyesFor = (mood, pts, r, ink) => {
  const em = { idle: eye.open, working: eye.open, nudging: eye.shine, focus: eye.half, break: eye.sleep, celebrating: eye.happy }[mood];
  return pts.map(([x, y]) => em(x, y, r, ink)).join('');
};

module.exports = {
  name: 'R3-H Pencil-sketch plover (same anatomy, reference-2 style)',
  idea: 'Pencil-grey line, paper-white body, the sandy back shown with hatching instead of colour, orange beak as the only accent. Otherwise R3-G: R2-F with one solid breast band (slim, dipping in front like a real ringed plover) instead of the broken ring, the celebrating back wing moved behind the body, and a glyph whose bottom edge is the band. Base: R1-B anatomy turned 3/4 and drawn like reference 1: one leaning blob, wobbly sepia marker line that thickens on the shadow side, fills that stop short of the line, feathered wing overlapping the back, thin neck ring broken at the throat, no brow. Mood is carried by pose: working leans into a step, focus hunkers down, break stands on one leg, nudging hops and looks up, celebrating jumps with both wings. The pill uses a hand-built head glyph whose disc colour also signals the mood.',
  draw(mood, uid) {
    const id = 'w' + uid, cl = 'c' + uid;
    const up = mood === 'celebrating';
    const pose = {
      idle: '',
      working: 'rotate(9 100 186)',
      focus: 'translate(0 16) scale(1.04 0.9)',
      break: '',
      nudging: 'translate(0 -10) rotate(-8 100 172)',
      celebrating: 'translate(0 -18)',
    }[mood];
    const look = mood === 'working' ? [3, 4] : mood === 'nudging' ? [-1, -2] : [0, 0];
    const legs =
      mood === 'focus'
        ? ''
        : mood === 'break'
          ? `<path d="M110 170 L112 188 M104 189h14" /><path d="M90 168 L98 176 L90 180" stroke-width="3"/>`
          : mood === 'working'
            ? `<path d="M90 170 L80 186 M112 170 L118 186 M72 186h12 M112 187h12"/>`
            : up
              ? `<path d="M88 152 L84 166 M112 152 L116 166 M78 167h10 M112 167h10"/>`
              : `<path d="M88 170 L86 187 M114 170 L116 187 M79 188h12 M110 188h12"/>`;
    const wing = (rot, extra = '') =>
      `<g transform="rotate(${rot} 52 110) ${extra}"><path d="M42 104 C60 90 92 94 106 112 C100 117 95 117 91 115 C93 121 89 126 83 125 C81 131 71 134 65 130 C54 130 44 121 42 104Z" fill="${SAND2}" stroke="${INK}" stroke-width="3.5"/><path d="M58 110 C70 106 82 108 92 112" fill="none" stroke="${INK}" stroke-width="2" opacity="0.45"/></g>`;
    return `<defs>${wob(id, 0.03, 4)}<clipPath id="${cl}"><path d="${BODY}"/></clipPath></defs>
<ellipse cx="100" cy="190" rx="${up ? 34 : 50}" ry="5" fill="#E4D6BC" opacity="0.7"/>
<g filter="url(#${id})" stroke-linecap="round" stroke-linejoin="round">
<g stroke="${INK}" stroke-width="3.5" fill="none" transform="${mood === 'working' ? 'rotate(9 100 186)' : ''}">${legs}</g>
<g transform="${pose}">
${up ? `<g transform="rotate(-28 120 70)"><path d="M112 72 C122 46 146 34 166 36 C160 46 160 52 152 58 C158 60 160 64 156 68 C146 72 132 74 116 82Z" fill="${SAND2}" stroke="${INK}" stroke-width="3.5"/></g>` : ''}
<path d="M40 130 C28 134 18 130 10 120 C22 120 32 118 38 112" fill="${SAND}" stroke="${INK}" stroke-width="3.5"/>
<path d="${BODY}" fill="#FFFDF6" transform="translate(-2 2)"/>
<g clip-path="url(#${cl})">
<path d="M0 0 H200 V80 C184 72 166 70 150 76 C136 66 116 68 104 80 C88 96 66 112 28 128 L0 136Z" fill="${SAND}" transform="translate(-3 3)"/>
<path d="M58 72 l9 -7 M76 63 l9 -7 M94 59 l9 -7 M50 90 l9 -7 M68 84 l9 -7" stroke="${INK}" stroke-width="2.4" opacity="0.55" fill="none"/><path d="M40 104 l10 -8 M56 98 l10 -8 M112 74 l9 -7 M128 68 l9 -7 M144 70 l8 -6 M86 72 l9 -7" stroke="${INK}" stroke-width="2.2" opacity="0.5" fill="none"/>
<path d="M28 124 C60 140 96 148 126 146 C146 144 160 136 172 124 L172 134 C160 148 144 156 124 157 C94 158 58 150 26 134Z" fill="${INK}" opacity="0.72"/>
</g>
<path d="${BODY}" fill="none" stroke="${INK}" stroke-width="4"/>
<path d="M164 122 C160 148 136 170 100 171" fill="none" stroke="${INK}" stroke-width="2.6" opacity="0.8" transform="translate(1.5 1)"/>
${wing(up ? -48 : 0)}
<ellipse cx="121" cy="116" rx="8" ry="5" fill="${BLUSH}" opacity="0.75"/><ellipse cx="162" cy="113" rx="5" ry="4.5" fill="${BLUSH}" opacity="0.75"/>
<path d="M134 107 L150 105 L142 116Z" fill="${BEAK}" stroke="${INK}" stroke-width="2.5"/>
${eyesFor(mood, [[128 + look[0], 99 + look[1]], [155 + look[0], 97 + look[1]]], mood === 'nudging' ? 6.5 : 5, INK)}
</g>
${mood === 'break' ? zz(INK, 150, 24) : ''}${mood === 'nudging' ? bang(INK, 184, 8) : ''}
${up ? star(28, 40, 15, '#F2C14E', INK) + star(176, 40, 10, '#F2C14E', INK) + star(156, 12, 7, '#F2C14E', INK) : ''}
</g>`;
  },
  glyph(mood, uid) {
    const id = 'gw' + uid, cl = 'gc' + uid;
    const disc = { idle: '#F6EEDD', working: '#F6EEDD', focus: '#DCE8DD', break: '#E3E8F2', nudging: '#FFF1D6', celebrating: '#FFE7A8' }[mood];
    const ring = mood === 'nudging' ? `<circle cx="50" cy="50" r="46" fill="none" stroke="#E07B2E" stroke-width="7"/>` : '';
    const HEAD = 'M50 18 C74 18 92 34 92 56 C92 70 86 80 76 86 L24 86 C14 80 8 70 8 56 C8 34 26 18 50 18Z';
    const look = mood === 'working' ? [2, 4] : [0, 0];
    const e = eyesFor(mood, [[35 + look[0], 54 + look[1]], [65 + look[0], 54 + look[1]]], mood === 'nudging' ? 8 : 7, INK);
    const tilt = mood === 'nudging' ? 'rotate(-10 50 70)' : mood === 'focus' ? 'translate(0 6)' : '';
    return `<defs>${wob(id, 0.03, 2.2)}<clipPath id="${cl}"><path d="${HEAD}"/></clipPath><clipPath id="d${cl}"><circle cx="50" cy="50" r="50"/></clipPath></defs>
<circle cx="50" cy="50" r="50" fill="${disc}"/>
<g clip-path="url(#d${cl})"><g filter="url(#${id})" stroke-linecap="round" stroke-linejoin="round" transform="${tilt}">
<path d="${HEAD}" fill="#FFFDF6"/>
<g clip-path="url(#${cl})"><path d="M0 0 H100 V40 C86 32 66 32 50 38 C34 32 14 32 0 40Z" fill="${SAND}"/>
<path d="M0 78 C30 86 70 86 100 78 V100 H0Z" fill="${INK}"/></g>
<path d="${HEAD}" fill="none" stroke="${INK}" stroke-width="4.5"/>
<path d="M43 62 L57 62 L50 71Z" fill="${BEAK}" stroke="${INK}" stroke-width="2.5"/>
${mood === 'focus' || mood === 'break' ? '' : `<ellipse cx="24" cy="66" rx="6" ry="4" fill="${BLUSH}"/><ellipse cx="76" cy="66" rx="6" ry="4" fill="${BLUSH}"/>`}
${e}
${mood === 'celebrating' ? star(84, 20, 10, '#FFFFFF', INK) : ''}
</g></g>${ring}`;
  },
};
