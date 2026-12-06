const { eye, zz, star, bang } = require('../lib.cjs');

const INK = '#5A3A28';
const DARK = '#33261D';
const SAND = '#E2CA9F';
const SAND2 = '#C9A272';
const ORANGE = '#E88B3A';
const PAPER = '#FFFDF7';

function ink(d, { w = 2.6, color = INK, heavy = [], gaps = [], op = 1 } = {}) {
  let dash = '';
  if (gaps.length) {
    const parts = [];
    let pos = 0;
    for (const [at, len] of gaps) { parts.push(at - pos, len); pos = at + len; }
    parts.push(100 - pos, 0);
    dash = `stroke-dasharray="${parts.join(' ')}"`;
  }
  return `<g opacity="${op}"><path d="${d}" pathLength="100" fill="none" stroke="${color}" stroke-width="${w}" ${dash}/>` +
    heavy.map(([f, l, pw]) => `<path d="${d}" pathLength="100" fill="none" stroke="${color}" stroke-width="${pw}" stroke-dasharray="0 ${f} ${l} 100"/>`).join('') + '</g>';
}
const organic = (id, s = 2.4) =>
  `<filter id="${id}" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="1" seed="5"/><feDisplacementMap in="SourceGraphic" scale="${s}"/></filter>`;

// one round ball, facing right, tiny tail tuft at back-left
const BODY = 'M100 44 C140 44 166 72 166 106 C166 144 138 170 100 170 C70 170 46 154 38 130 L22 120 L38 114 C40 74 64 44 100 44Z';
const CAP = 'M-10 -10 H210 V60 C186 58 166 62 154 66 C142 70 132 72 124 76 C116 81 112 90 104 98 C94 108 76 112 52 116 L-10 124Z';
const CAPEDGE = 'M150 67 C140 71 130 73 123 77 C116 82 112 90 104 98 C96 106 80 111 60 114';
const HATCH = 'M62 152 l8 -6 M70 158 l9 -7 M80 163 l8 -6';
const WING = 'M112 108 C96 100 70 106 58 124 C54 132 50 138 44 144 C62 144 90 140 104 130 C112 124 114 114 112 108Z';
const WTICKS = 'M66 132 C76 126 90 124 100 124 M58 140 C70 136 84 134 94 134';
const COLLAR = 'M166 118 C163 130 154 138 140 140 C136 140 135 138 138 137 C148 134 154 127 157 118Z';

const LEGS = {
  idle: 'M90 166 L88 188 M112 166 L114 188 M80 189 h13 M108 189 h13',
  working: 'M92 166 L78 188 M114 164 L124 188 M68 188 h13 M118 189 h13',
  focus: 'M90 178 L89 189 M112 178 L113 189 M82 190 h12 M106 190 h12',
  break: 'M106 166 L106 188 M100 189 h13',
  nudging: 'M90 158 L88 178 M112 158 L114 178 M80 179 h12 M108 179 h12',
  celebrating: 'M90 152 L84 168 L92 172 M112 152 L118 166 L126 168',
};
const POSE = {
  idle: '',
  working: 'rotate(16 100 172) translate(6 4)',
  focus: 'translate(-10 28) scale(1.1 0.84)',
  break: 'rotate(-7 106 172)',
  nudging: 'translate(10 -20) scale(0.92 1.06)',
  celebrating: 'translate(0 -22) rotate(-6 100 150)',
};

function bird(mood, uid, { lw = 1, shadow = true, extras = true, wingOn = true, es = 1, poses = POSE } = {}) {
  const id = 'o' + uid, cl = 'k' + uid;
  const up = mood === 'celebrating';
  const closed = mood === 'break' || mood === 'celebrating';
  const ex = 136, ey = 92;
  const er = (mood === 'nudging' ? 7.5 : 6.5) * es;
  const eyeMark = closed ? eye[mood === 'break' ? 'sleep' : 'happy'](ex, ey, 6.5 * es, DARK, 3.2 * lw)
    : mood === 'focus' ? eye.half(ex, ey + 1, 6.8 * es, DARK) : eye.shine(ex, ey, er, DARK);
  const wing = `<path d="${WING}" fill="${SAND2}" transform="translate(-1.5 1.5)"/>${ink(WING, { w: 2 * lw, heavy: [[30, 30, 3.4 * lw]], gaps: [[86, 3]] })}${ink(WTICKS, { w: 1.4 * lw, op: 0.8 })}`;
  return `<defs>${organic(id)}<clipPath id="${cl}"><path d="${BODY}"/></clipPath></defs>
${shadow ? `<ellipse cx="100" cy="191" rx="${up || mood === 'nudging' ? 30 : 46}" ry="4" fill="#E4D6BC" opacity="0.8"/>` : ''}
<g filter="url(#${id})" stroke-linecap="round" stroke-linejoin="round">
<path d="${LEGS[mood]}" stroke="${ORANGE}" stroke-width="${3.6 * lw}" fill="none"/>
<g transform="${poses[mood]}">
<path d="${BODY}" fill="${PAPER}" transform="translate(-2 1.5)"/>
<g clip-path="url(#${cl})">
<path d="${CAP}" fill="${SAND}" transform="translate(-3 2)"/>
<path d="M30 70 C60 50 100 44 150 52 C120 56 80 66 52 92 C44 100 36 106 30 108Z" fill="${SAND2}" opacity="0.28"/>
<g stroke="${INK}" stroke-width="${1.3 * lw}" fill="none" opacity="0.55"><path d="M72 64 q5 5 10 0 M96 56 q5 5 10 0 M58 84 q5 5 10 0 M84 76 q5 5 10 0 M110 70 q4 4 8 0 M70 100 q5 5 10 0"/></g>
${ink(CAPEDGE, { w: 1.5 * lw, color: INK, gaps: [[30, 6], [70, 5]], op: 0.7 })}
<path d="M158 66 C150 69 142 72 134 75" stroke="${DARK}" stroke-width="${3.4 * lw}" fill="none" opacity="0.85"/>
<path d="M${ex - 6} ${ey - 3} C124 91 118 90 110 88 C118 94 124 96 ${ex - 6} ${ey + 3}Z" fill="${DARK}" opacity="0.8"/>
${ink(HATCH, { w: 1.3 * lw, op: 0.5 })}
<path d="${COLLAR}" fill="${DARK}"/>
</g>
<g opacity="0.55" transform="translate(2.2 -1.6) rotate(0.9 100 100)">${ink(BODY, { w: 1.3 * lw, gaps: [[2, 30], [50, 26], [88, 10]] })}</g>
${ink(BODY, { w: 2.7 * lw, heavy: [[42, 18, 4.8 * lw], [56, 12, 3.9 * lw]], gaps: [[13, 1.8], [72, 1.4]] })}
<path d="M23 120 L17 122" stroke="${INK}" stroke-width="${1.4 * lw}" opacity="0.6"/>
${!wingOn ? '' : up ? `<g transform="translate(-6 -8) rotate(74 112 108)">${wing}</g>` : wing}
${closed ? '' : `<circle cx="${ex}" cy="${ey}" r="${er + 2.6}" fill="none" stroke="#E9B04A" stroke-width="${1.6 * lw}"/>`}
<path d="M164 95 L181 101 L164 107Z" fill="${ORANGE}"/>
<path d="M175 99 L181 101 L175 103.2Z" fill="${DARK}"/>
${eyeMark}
</g>
</g>
${extras && mood === 'working' ? `<g stroke="${INK}" stroke-width="3" stroke-linecap="round" opacity="0.55"><path d="M6 96 h22"/><path d="M0 116 h18"/><path d="M10 136 h14"/></g>` : ''}${extras && mood === 'break' ? zz(INK, 150, 16) : ''}${extras && mood === 'nudging' ? bang(INK, 184, 6) : ''}
${extras && up ? star(34, 44, 13, '#F2C14E', INK) + star(176, 28, 9, '#F2C14E', INK) : ''}`;
}

const GPOSE = { idle: '', working: 'rotate(8 100 120)', focus: 'translate(0 12) scale(1.04 0.9)', break: 'rotate(-6 100 120)', nudging: 'translate(0 -6) scale(0.96 1.04)', celebrating: 'rotate(-6 100 120)' };
function glyph(mood, uid) {
  const disc = { idle: '#F4ECDC', working: '#F4ECDC', focus: '#D3E5D6', break: '#DAE1F3', nudging: '#FFE9C7', celebrating: '#FFE08A' }[mood];
  const badge = (fill, inner) => `<circle cx="81" cy="19" r="19" fill="${fill}" stroke="#FFFFFF" stroke-width="4"/>${inner}`;
  const cue = {
    working: '<circle cx="50" cy="50" r="45" fill="none" stroke="#7FA88C" stroke-opacity="0.35" stroke-width="7"/><circle cx="50" cy="50" r="45" fill="none" stroke="#5FB37C" stroke-width="7" stroke-linecap="round" pathLength="100" stroke-dasharray="62 100" transform="rotate(-90 50 50)"/>',
    nudging: '<circle cx="50" cy="50" r="45" fill="none" stroke="#E07B2E" stroke-width="7"/>' + badge('#E07B2E', '<path d="M81 9v12" stroke="#fff" stroke-width="6" stroke-linecap="round"/><circle cx="81" cy="29" r="3.4" fill="#fff"/>'),
    break: badge('#5468A6', '<path d="M74 12h14l-14 15h14" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'),
    celebrating: badge('#E9A92A', star(81, 19, 12, '#FFFFFF', '#FFFFFF')),
    focus: badge('#3F7A55', '<circle cx="81" cy="19" r="9" fill="none" stroke="#fff" stroke-width="4"/><circle cx="81" cy="19" r="3.4" fill="#fff"/>'),
    idle: '',
  }[mood];
  return `<defs><clipPath id="d${uid}"><circle cx="50" cy="50" r="50"/></clipPath></defs>
<circle cx="50" cy="50" r="50" fill="${disc}"/>
<g clip-path="url(#d${uid})"><g transform="translate(-9 -5) scale(0.56)">${bird(mood, 'g' + uid, { shadow: false, extras: false, wingOn: false, es: 1.45, lw: 2.1, poses: GPOSE })}</g></g>${cue}`;
}

function icon() {
  return `<circle cx="50" cy="50" r="50" fill="#F4ECDC"/><defs><clipPath id="ic"><circle cx="46" cy="52" r="36"/></clipPath></defs><circle cx="46" cy="52" r="36" fill="${PAPER}"/><g clip-path="url(#ic)"><path d="M0 0 H100 V30 C80 30 66 34 58 44 C50 56 30 62 0 64Z" fill="${SAND2}"/><path d="M84 62 C80 72 72 78 62 80 C70 74 74 68 76 60Z" fill="${DARK}"/></g><circle cx="62" cy="50" r="8" fill="${DARK}"/><path d="M80 44 L100 52 L80 60Z" fill="${ORANGE}"/><circle cx="46" cy="52" r="36" fill="none" stroke="${INK}" stroke-width="7"/>`;
}

module.exports = {
  icon,
  name: 'RF v6 Round soft-mask plover',
  idea: 'One round ball in R8 sepia ink (pressure, lifts, a loose second pass): sandy back with hand-ticked scallop feathers; white forehead under a short dark forecrown bar, eye on white with a gold eye-ring, soft streak behind the eye, a collar crescent hugging the throat, orange legs, black-tipped beak. No blush. The pill fits the whole ball in the disc (wing dropped, heavier line, bigger eye, milder poses) plus the tinted-disc badge system.',
  faceBg: '#F4ECDC',
  draw: bird,
  glyph,
};
