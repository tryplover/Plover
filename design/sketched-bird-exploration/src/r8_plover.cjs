const { eye, zz, star, bang } = require('../lib.cjs');

const INK = '#5A3A28';
const DARK = '#33261D';
const SAND = '#DCC197';
const SAND2 = '#CDA877';
const ORANGE = '#E88B3A';
const PAPER = '#FFFDF7';
const BLUSH = '#F3A797';

// gaps: [[at, len]...] in pathLength=100 units; heavy: [[from, len, width]]
function ink(d, { w = 2.6, color = INK, heavy = [], gaps = [] } = {}) {
  let dash = '';
  if (gaps.length) {
    const parts = [];
    let pos = 0;
    for (const [at, len] of gaps) { parts.push(at - pos, len); pos = at + len; }
    parts.push(100 - pos, 0);
    dash = `stroke-dasharray="${parts.join(' ')}"`;
  }
  return `<path d="${d}" pathLength="100" fill="none" stroke="${color}" stroke-width="${w}" ${dash}/>` +
    heavy.map(([f, l, pw]) => `<path d="${d}" pathLength="100" fill="none" stroke="${color}" stroke-width="${pw}" stroke-dasharray="0 ${f} ${l} 100"/>`).join('');
}
const organic = (id, s = 2.4) =>
  `<filter id="${id}" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="1" seed="5"/><feDisplacementMap in="SourceGraphic" scale="${s}"/></filter>`;

const BODY = 'M168 80 C168 54 150 38 128 38 C104 38 88 54 88 76 C88 82 88 86 86 90 C70 92 46 98 30 104 C24 103 17 105 16 110 C17 115 24 118 30 118 C34 144 64 162 100 162 C136 162 158 146 164 122 C167 108 168 94 168 80Z';
const CAP = 'M-10 0 H200 V44 C178 42 162 46 154 54 C146 50 128 52 116 60 C104 68 98 80 94 92 C78 106 46 116 6 122 L-10 122Z';
const MASK = 'M168 84 C158 82 150 82 144 85 C138 88 130 89 122 87 C130 93 148 95 168 91Z';
const COLLAR = 'M165 110 C156 121 140 125 122 120';
const WING = 'M66 112 C82 104 104 108 114 120 C106 128 90 132 74 128 L54 131 C60 125 62 118 66 112Z';

const LEGS = {
  idle: 'M96 160 L92 188 M118 158 L121 188 M84 189 h14 M115 189 h14',
  working: 'M98 160 L82 188 M120 158 L130 188 M72 188 h14 M124 189 h14',
  focus: 'M98 176 L97 189 M118 176 L119 189 M89 190 h12 M113 190 h12',
  break: 'M118 158 L120 188 M114 189 h14 M100 160 L108 168 L100 172',
  nudging: 'M96 150 L94 176 M118 148 L120 176 M86 177 h12 M114 177 h12',
  celebrating: 'M96 150 L90 168 L98 172 M118 148 L124 166 L132 168',
};
const POSE = {
  idle: '',
  working: 'rotate(18 106 186) translate(-6 4)',
  focus: 'translate(-6 30) scale(1.08 0.82)',
  break: 'rotate(-4 118 186)',
  nudging: 'translate(0 -14) rotate(-6 120 150)',
  celebrating: 'translate(0 -16) rotate(-5 106 150)',
};
const EYE = { idle: eye.shine, working: eye.shine, nudging: eye.shine, focus: eye.half, break: eye.sleep, celebrating: eye.happy };

function bird(mood, uid, { shadow = true } = {}) {
  const id = 'o' + uid, cl = 'k' + uid;
  const up = mood === 'celebrating';
  const closed = mood === 'break' || mood === 'celebrating';
  const [ex, ey] = mood === 'working' ? [143, 86] : [142, 83];
  const eyeMark = closed ? EYE[mood](ex, ey, 6.5, DARK, 3.2) : EYE[mood](ex, ey, mood === 'nudging' ? 7.5 : 6.5, DARK);
  return `<defs>${organic(id)}<clipPath id="${cl}"><path d="${BODY}"/></clipPath></defs>
${shadow ? `<ellipse cx="104" cy="191" rx="${up || mood === 'nudging' ? 30 : 44}" ry="4" fill="#E4D6BC" opacity="0.8"/>` : ''}
<g filter="url(#${id})" stroke-linecap="round" stroke-linejoin="round">
<path d="${LEGS[mood]}" stroke="${ORANGE}" stroke-width="3.6" fill="none"/>
<g transform="${POSE[mood]}">
<path d="${BODY}" fill="${PAPER}" transform="translate(-2 1.5)"/>
<g clip-path="url(#${cl})">
${up ? '' : `<g transform="translate(0 -6)"><path d="${WING}" fill="${SAND2}" transform="translate(-1.5 1.5)"/>${ink(WING, { w: 2, heavy: [[30, 30, 3.6]], gaps: [[86, 3]] })}</g>`}
<path d="${CAP}" fill="${SAND}" transform="translate(-3 2)"/>
<path d="${MASK}" fill="${DARK}"/>
<path d="${COLLAR}" fill="none" stroke="${DARK}" stroke-width="6.5" stroke-linecap="round"/>
</g>
<g opacity="0.6" transform="translate(2.2 -1.6) rotate(0.9 100 100)">${ink(BODY, { w: 1.3, gaps: [[2, 30], [50, 26], [88, 10]] })}</g>
${ink(BODY, { w: 2.7, heavy: [[48, 16, 4.8], [56, 14, 3.9], [88, 7, 3.8]], gaps: [[13, 1.8], [73, 1.2]] })}
${up ? `<g transform="rotate(-62 62 116)"><path d="${WING}" fill="${SAND2}" transform="translate(-1.5 1.5)"/>${ink(WING, { w: 2, heavy: [[30, 30, 3.6]], gaps: [[86, 3]] })}</g>` : ''}
<circle cx="${ex}" cy="${ey}" r="${closed ? 0 : 9.5}" fill="${PAPER}"/>
<path d="M166 79 L182 84 L166 91Z" fill="${ORANGE}"/>
<path d="M176 82 L182 84 L176 86.4Z" fill="${DARK}"/>
<ellipse cx="150" cy="104" rx="7.5" ry="4.5" fill="${BLUSH}" opacity="0.85"/>
${eyeMark}
</g>
</g>
${mood === 'working' ? `<g stroke="${INK}" stroke-width="3" stroke-linecap="round" opacity="0.55"><path d="M8 96 h22"/><path d="M2 116 h18"/><path d="M12 136 h14"/></g>` : ''}${mood === 'break' ? zz(INK, 150, 12) : ''}${mood === 'nudging' ? bang(INK, 186, 4) : ''}
${up ? star(34, 44, 13, '#F2C14E', INK) + star(176, 28, 9, '#F2C14E', INK) : ''}`;
}

// true 3/4 head for the 30px pill
const HEAD = 'M48 16 C72 16 90 34 90 56 C90 78 72 94 48 94 C26 94 10 78 10 56 C10 34 26 16 48 16Z';
function glyph(mood, uid) {
  const disc = { idle: '#F4ECDC', working: '#F4ECDC', focus: '#D3E5D6', break: '#DAE1F3', nudging: '#FFE9C7', celebrating: '#FFE08A' }[mood];
  const closed = mood === 'break' || mood === 'celebrating';
  const dy = mood === 'focus' ? 6 : mood === 'nudging' ? -3 : 0;
  const e = (x, y, r) => (closed ? EYE[mood](x, y, r, DARK, 4.2) : EYE[mood](x, y, r, DARK));
  const badge = (fill, inner) => `<circle cx="81" cy="19" r="19" fill="${fill}" stroke="#FFFFFF" stroke-width="4"/>${inner}`;
  const cue = {
    working: '<circle cx="50" cy="50" r="45" fill="none" stroke="#7FA88C" stroke-opacity="0.35" stroke-width="7"/><circle cx="50" cy="50" r="45" fill="none" stroke="#5FB37C" stroke-width="7" stroke-linecap="round" pathLength="100" stroke-dasharray="62 100" transform="rotate(-90 50 50)"/>',
    nudging: '<circle cx="50" cy="50" r="45" fill="none" stroke="#E07B2E" stroke-width="7"/>' + badge('#E07B2E', '<path d="M81 9v12" stroke="#fff" stroke-width="6" stroke-linecap="round"/><circle cx="81" cy="29" r="3.4" fill="#fff"/>'),
    break: badge('#5468A6', '<path d="M74 12h14l-14 15h14" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'),
    celebrating: badge('#E9A92A', star(81, 19, 12, '#FFFFFF', '#FFFFFF')),
    focus: badge('#3F7A55', '<circle cx="81" cy="19" r="9" fill="none" stroke="#fff" stroke-width="4"/><circle cx="81" cy="19" r="3.4" fill="#fff"/>'),
    idle: '',
  }[mood];
  const cl = 'h' + uid;
  const r1 = mood === 'nudging' ? 9 : 8, r2 = mood === 'nudging' ? 6 : 5.4;
  return `<defs>${organic('go' + uid, 1.4)}<clipPath id="${cl}"><path d="${HEAD}"/></clipPath><clipPath id="d${uid}"><circle cx="50" cy="50" r="50"/></clipPath></defs>
<circle cx="50" cy="50" r="50" fill="${disc}"/>
<g clip-path="url(#d${uid})"><g filter="url(#go${uid})" transform="translate(0 ${6 + dy})" stroke-linecap="round" stroke-linejoin="round">
<path d="${HEAD}" fill="${PAPER}"/>
<g clip-path="url(#${cl})">
<path d="M0 0 H100 V36 C90 30 80 30 72 34 C62 28 44 28 30 36 C20 42 12 48 0 54Z" fill="${SAND}"/>
<path d="M41 55 C36 54 31 55 27 57 C31 61 37 61 42 59Z" fill="${DARK}"/>
</g>
${ink(HEAD, { w: 3, heavy: [[30, 30, 5.2]], gaps: [[88, 3], [8, 2]] })}
${e(52, 56, r1)}${e(76, 54, r2)}
<path d="M80 62 L95 66 L82 72Z" fill="${ORANGE}"/>
<path d="M90 64.6 L95 66 L90.5 68.2Z" fill="${DARK}"/>
<ellipse cx="46" cy="74" rx="7" ry="4.5" fill="${BLUSH}"/>
</g></g>${cue}`;
}

function icon() {
  return `<circle cx="50" cy="50" r="50" fill="#F4ECDC"/><circle cx="46" cy="54" r="36" fill="#FFFDF7"/><path d="M10 54 A36 36 0 0 1 82 52 C64 40 38 38 10 54Z" fill="${SAND2}"/><circle cx="58" cy="56" r="9" fill="${DARK}"/><path d="M80 48 L100 58 L80 68Z" fill="${ORANGE}"/><circle cx="46" cy="54" r="36" fill="none" stroke="${DARK}" stroke-width="8"/>`;
}

module.exports = {
  icon,
  name: 'R8 Soft-mask plover',
  idea: 'R7 plus: outline drawn in three overlapping passes, stubby tail, speed lines when working (plovers run), a short tick instead of a streak in the pill, simpler 16px mark. R7 was R6 plus: hairline-to-heavy line with irregular lifts, warmer sepia, rounded tail, collar as a short crescent under the cheek, wing tucked under the sandy back, stronger working lean, true 3/4 pill head (eye on white, streak behind the eye only, whole beak inside), bold 16px mark. R6 was: thin tapered sepia line with open gaps; round head swelling above a sloped back; white forehead and a slim mask streak with the eye sitting on white; thin collar high under the chin; small tucked wing; no hatching. Idle upright, working leans hard into a step, focus is a hunched ball, break on one leg, nudging stretches up on tiptoe, celebrating hops with the wing raised. The pill uses a separately drawn 3/4 head.',
  faceBg: '#F4ECDC',
  draw: bird,
  glyph,
};
