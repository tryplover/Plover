const { eye, zz, star, bang } = require('../lib.cjs');
const { ink, organic } = require('../ink.cjs');

const INK = '#3B2C22';
const SAND = '#D7BA8A';
const SAND2 = '#C49B66';
const ORANGE = '#E88B3A';
const PAPER = '#FFFDF7';
const BLUSH = '#F3A797';

// big round head + horizontal body, one silhouette, facing right
const BODY =
  'M168 84 C168 58 150 38 124 38 C100 38 84 54 82 74 C60 77 38 88 24 102 L6 110 L24 118 C28 146 58 164 96 164 C134 164 158 146 163 120 C166 108 168 96 168 84Z';

function make({ mask, name, idea }) {
  return {
    name,
    idea,
    faceBg: '#F6EEDD',
    faceViewBox: '88 30 100 100',
    draw(mood, uid) {
      const id = 'o' + uid, cl = 'k' + uid;
      const up = mood === 'celebrating';
      const em = { idle: eye.shine, working: eye.shine, nudging: eye.shine, focus: eye.half, break: eye.sleep, celebrating: eye.happy }[mood];
      const ex = 141, ey = 84;
      const eyeInk = mask ? '#1A1410' : INK;
      const eyeMark =
        mask && (mood === 'break' || mood === 'celebrating')
          ? em(ex, ey, 7, '#FFF6E6', 3.6)
          : em(ex, ey, mood === 'focus' ? 7 : 6.5, eyeInk);
      const ring = mask && !(mood === 'break' || mood === 'celebrating') ? `<circle cx="${ex}" cy="${ey}" r="9" fill="#FFF6E6" opacity="0.9"/>` : '';
      return `<defs>${organic(id)}<clipPath id="${cl}"><path d="${BODY}"/></clipPath></defs>
<ellipse cx="102" cy="191" rx="46" ry="4.5" fill="#E4D6BC" opacity="0.8"/>
<g filter="url(#${id})" stroke-linecap="round" stroke-linejoin="round">
<path d="M94 160 L90 188 M118 158 L122 188 M82 189 h14 M116 189 h14" stroke="${ORANGE}" stroke-width="4" fill="none"/>
<path d="${BODY}" fill="${PAPER}" transform="translate(-2.5 2)"/>
<g clip-path="url(#${cl})">
<path d="M70 0 H200 V58 C182 56 164 58 152 64 C138 58 116 60 100 72 C94 76 90 80 86 82 L70 82Z" fill="${SAND}" transform="translate(-3 2)"/>
<path d="M-10 70 C30 76 62 84 84 92 C74 108 46 118 6 122 L-10 122Z" fill="${SAND}" transform="translate(-3 2)"/>
${mask ? `<path d="M172 92 C156 80 132 72 108 76 C114 86 136 96 170 102Z" fill="#2E241D"/>` : ''}
${mask ? `<path d="M118 52 C134 46 152 48 164 58" fill="none" stroke="#2E241D" stroke-width="6"/>` : ''}
<path d="M166 110 C154 126 132 134 106 132 C98 131 92 128 88 124" fill="none" stroke="#2E241D" stroke-width="10"/>
<path d="M60 92 l10 -6 M44 98 l10 -6 M120 46 l9 -5 M138 44 l9 -5" stroke="${INK}" stroke-width="2.2" opacity="0.35" fill="none"/>
</g>
${ink(BODY, { color: INK, w: 3.2, heavy: [[55, 30, 5.6], [8, 8, 4.6]], gap: [94, 2.5], over: 'M168 78 C168 74 167 70 166 67' })}
<g transform="${up ? 'rotate(-40 64 112)' : ''}">
${ink('M58 104 C80 94 112 100 124 116 C116 121 110 121 104 119 C104 125 98 129 92 127 C88 133 76 135 66 131 L44 134 C52 126 56 118 58 104Z', { color: INK, w: 3, fill: SAND2, heavy: [[40, 30, 4.6]] })}
<path d="M70 112 C84 108 98 110 108 116" fill="none" stroke="${INK}" stroke-width="2" opacity="0.4"/>
</g>
${ring}
<path d="M166 88 L183 93 L166 100Z" fill="${ORANGE}" stroke="${INK}" stroke-width="2.4"/>
<path d="M177 91.3 L183 93 L177 95.1Z" fill="${INK}"/>
<ellipse cx="146" cy="106" rx="8" ry="5" fill="${BLUSH}" opacity="0.8"/>
${eyeMark}
</g>
${mood === 'break' ? zz(INK, 150, 10) : ''}${mood === 'nudging' ? bang(INK, 188, 6) : ''}
${up ? star(30, 40, 14, '#F2C14E', INK) + star(176, 30, 9, '#F2C14E', INK) : ''}`;
    },
  };
}

module.exports = { make };
