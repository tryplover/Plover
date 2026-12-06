// Mochi in 1930s rubber-hose animation (general style): noodle limbs with no joints, squash and stretch,
// a boiling thick-and-thin ink line, flat brand fills on old-paper warmth.
const { line, cat, ring, bump } = require('./mochi.cjs');
const INK = '#2F4236', CREAM = '#F7F0DF', FACE = '#FAF5E8', SAND = '#D9CFB4', WING = '#C2B48E', SAGE = '#5E7F6B', AMBER = '#E3B55B', BLUSH = '#EBC7B4';
const SEED = { idle: 1.3, working: 2.9, focus: 4.1, break: 5.7, nudging: 7.2, celebrating: 8.8 };
const wob = (t, s) => Math.sin(t * 3 + s) * .5 + Math.sin(t * 7 + s * 2.3) * .3 + Math.sin(t * 13 + s * .7) * .2;
const D = a => a * Math.PI / 180;

// boiling closed outline: radius wobble + light from the top left (thin) and weight at the bottom right (thick)
function blob(cx, cy, rx, ry, s, base, f = () => 1) {
  const p = ring(cx, cy, rx, ry, t => f(t) * (1 + .018 * wob(D(t) * 2, s)), 150);
  const w = q => base * (1 + .5 * (q.nx * .45 + q.ny * .9)) * (1 + .18 * wob(q.t * 20, s + 1)) + .4;
  return { p, ink: line(p, w, INK, true) };
}
const fillP = (p, c) => `<path d="M${p.map(q => q.map(v => v.toFixed(1)).join(' ')).join('L')}Z" fill="${c}"/>`;

// a noodle limb: an ink tube under a fill tube, round ends, so outlines merge like brush ink
function hose(ctrl, w0, w1, fill, s, o = 2.4, paddle = false) {
  const p = cat(ctrl, false, 12), N = p.length, wf = t => (w0 + (w1 - w0) * t) * (1 + .18 * Math.sin(Math.PI * t));
  const ow = t => o * (1 + .45 * wob(t * 9, s));
  let ink = line(p, q => wf(q.t) + 2 * ow(q.t), INK, false), top = line(p, q => wf(q.t), fill, false);
  const [a, b] = [p[0], p[N - 1]];
  ink += `<circle cx="${a[0]}" cy="${a[1]}" r="${w0 / 2 + o}" fill="${INK}"/>`; top += `<circle cx="${a[0]}" cy="${a[1]}" r="${w0 / 2}" fill="${fill}"/>`;
  if (paddle) {
    const q = p[N - 4], dx = b[0] - q[0], dy = b[1] - q[1], l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l;
    for (const k of [-1, 0, 1]) {
      const x = b[0] + ux * (3 - Math.abs(k) * 1.8) - uy * k * 4.4, y = b[1] + uy * (3 - Math.abs(k) * 1.8) + ux * k * 4.4, r = 4.4 - Math.abs(k) * .7;
      ink += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r + o + .3}" fill="${INK}"/>`; top += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${fill}"/>`;
    }
  } else { ink += `<circle cx="${b[0]}" cy="${b[1]}" r="${w1 / 2 + o}" fill="${INK}"/>`; top += `<circle cx="${b[0]}" cy="${b[1]}" r="${w1 / 2}" fill="${fill}"/>`; }
  return { ink, top };
}
const stroke = (ctrl, w, s, col = INK) => line(cat(ctrl, false, 10), q => w * (.55 + .45 * Math.sin(Math.PI * Math.min(1, q.t * 1.15 + .05))) * (1 + .2 * wob(q.t * 8, s)), col, false);

function leg([x0, y0, x1, y1, x2, y2], dir, s) {
  let o = stroke([[x0, y0], [x1, y1], [x2, y2]], 5, s);
  const a = Math.atan2(y2 - y1, x2 - x1);
  for (const k of [-1, 0, 1]) {
    const ang = D(dir) + k * .6, L = k === 0 ? 10 : 8;
    o += stroke([[x2, y2], [x2 + Math.cos(ang) * L * .55, y2 + Math.sin(ang) * L * .55 - 1], [x2 + Math.cos(ang) * L, y2 + Math.sin(ang) * L]], 5.4, s + k);
  }
  return o + (a ? '' : '');
}

// the head, drawn at local (0,0); m = stroke multiplier (bigger for the 30px face)
function head(mood, uid, m = 1) {
  const s = SEED[mood], P = POSE[mood], E = P.eye;
  const h = blob(0, 0, 50, 42, s, 3.1 * m, t => 1 + .13 * bump(t, 28, 32) + .13 * bump(t, 152, 32));
  const id = `rh${uid}`;
  let o = fillP(h.p, FACE) + `<clipPath id="${id}"><path d="M${h.p.map(q => q.join(' ')).join('L')}Z"/></clipPath>`;
  const c = -14 + .8 * wob(1, s);
  o += `<g clip-path="url(#${id})"><path d="M-60 -60H60V${c + 10}C40 ${c + 12} 20 ${c - 2} 0 ${c - 1}C-22 ${c} -38 ${c + 13} -60 ${c + 9}Z" fill="${SAND}"/></g>`;
  o += h.ink;
  const ey = 6 + E.dy;
  for (const q of [-1, 1]) {
    const ex = q * 21 + E.dx;
    if (E.shut) o += stroke([[ex - 6, ey - 1], [ex, ey + 3.5 * E.shut], [ex + 6, ey - 1]], 3.4 * Math.min(m, 1.4), s + q);
    else {
      const rx = E.rx * (m > 1 ? 1.3 : 1), ry = E.ry * (m > 1 ? 1.12 : 1);
      o += `<ellipse cx="${ex}" cy="${ey}" rx="${rx}" ry="${ry}" fill="${INK}" transform="rotate(${q * 3} ${ex} ${ey})"/>`;
      o += `<path d="M${ex + rx * .15} ${ey - ry * .45}L${ex + rx + 1} ${ey - ry * .95}L${ex + rx + 1} ${ey - ry * .25}Z" fill="${FACE}"/>`;
    }
    o += `<ellipse cx="${q * 31 + E.dx * .6}" cy="${ey + 13}" rx="6.5" ry="3.8" fill="${BLUSH}"/>`;
  }
  const bx = E.dx * .7, by = ey + 4;
  const bk = cat([[bx - 5.5, by], [bx, by - 2.4], [bx + 5.5, by], [bx + 4.4, by + 7], [bx, by + 12], [bx - 4.4, by + 7]], true, 10);
  o += fillP(bk, AMBER) + line(bk, q => (1.9 + 1.2 * Math.max(0, q.ny)) * Math.min(m, 1.3), INK, true);
  return o;
}

// absolute coordinates in the 200x200 box, hand-posed per mood
const POSE = {
  idle: {
    head: [100, 74, -5], body: [101, 126, 36, 29, 3], eye: { dx: -1, dy: 0, rx: 4.3, ry: 8.2 },
    wings: [[[72, 122], [55, 132], [58, 149], [74, 147]], [[130, 124], [144, 134], [146, 150], [154, 164]]],
    legs: [[92, 150, 86, 167, 84, 186, 170], [110, 150, 120, 166, 117, 186, 10]], shadow: [100, 188, 40], up: 7,
  },
  working: {
    head: [106, 80, 10], body: [102, 128, 36, 28, 7], eye: { dx: 4, dy: 3, rx: 4.2, ry: 7.6 },
    wings: [[[72, 126], [60, 140], [66, 155]], [[132, 128], [154, 138], [154, 154], [138, 163]]],
    legs: [[92, 151, 84, 168, 80, 186, 175], [112, 151, 124, 166, 126, 186, 15]], shadow: [102, 188, 42], up: 4,
    extra: s => {
      let o = `<g transform="rotate(-38 136 166)"><rect x="126" y="162" width="30" height="8" rx="2" fill="${SAGE}" stroke="${INK}" stroke-width="2.2"/><path d="M126 162L117 166L126 170Z" fill="${CREAM}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><path d="M117 166L120.5 164.5L120.5 167.5Z" fill="${INK}"/></g>`;
      o += stroke([[112, 182], [118, 178], [121, 183], [127, 178], [131, 182]], 2.2, s, SAGE);
      return o;
    },
  },
  focus: {
    head: [100, 74, 2], body: [100, 126, 35, 29, 0], eye: { dx: 0, dy: 1, rx: 4, ry: 6.4 },
    wings: [[[70, 122], [74, 142], [96, 148]], [[130, 122], [127, 140], [106, 143]]],
    legs: [[91, 150, 88, 168, 88, 186, 175], [109, 151, 113, 168, 112, 186, 5]], shadow: [100, 188, 38], up: 7,
    extra: s => [[-22, 0], [0, -4], [22, 0]].map(([dx, dy], i) => stroke([[100 + dx * 1.3, 22 + dy + (i === 1 ? 0 : 4)], [100 + dx * 1.15, 26 + dy + (i === 1 ? 0 : 4)]], 3, s + i, SAGE)).join(''),
  },
  break: {
    head: [96, 90, -15], body: [100, 140, 40, 25, -2], eye: { dx: 0, dy: 2, shut: 1 },
    wings: [[[66, 140], [54, 154], [60, 168]], [[134, 140], [148, 152], [150, 166], [144, 172]]],
    legs: [[90, 160, 80, 172, 70, 178, 200], [112, 160, 122, 174, 134, 178, -20]], shadow: [100, 184, 48],
    extra: s => `<g fill="${SAGE}" font-family="Georgia,serif" font-weight="700" font-style="italic"><text x="136" y="58" font-size="20" transform="rotate(-8 136 58)">z</text><text x="152" y="40" font-size="27" transform="rotate(-12 152 40)">z</text><text x="170" y="20" font-size="15">z</text></g>`,
  },
  nudging: {
    head: [94, 70, -9], body: [98, 124, 33, 31, -6], eye: { dx: 2, dy: -1, rx: 4.6, ry: 9 },
    wings: [[[70, 120], [54, 130], [56, 146], [72, 144]], [[128, 116], [150, 106], [148, 80], [166, 58], [180, 46]]],
    legs: [[90, 150, 88, 168, 86, 187, 175], [108, 150, 124, 162, 136, 156, -15]], shadow: [96, 189, 36], up: 5,
    extra: s => stroke([[168, 28], [186, 34], [194, 50]], 2.8, s, SAGE) + stroke([[184, 66], [192, 58]], 2.8, s + 1, SAGE) + stroke([[160, 34], [174, 30]], 2.4, s + 2, SAGE)
      + `<g transform="rotate(-10 28 40)">${stroke([[29, 18], [28, 34], [27, 44]], 7, s)}<circle cx="27" cy="54" r="4" fill="${INK}"/></g>`,
  },
  celebrating: {
    head: [101, 64, 5], body: [100, 114, 31, 31, 0], eye: { dx: 0, dy: -1, rx: 4.6, ry: 9 },
    raised: true,
    wings: [[[72, 110], [50, 102], [52, 76], [34, 54], [24, 40]], [[128, 110], [150, 100], [150, 74], [168, 52], [178, 38]]],
    legs: [[92, 140, 82, 154, 90, 168, 110], [108, 140, 118, 152, 126, 164, 30]], shadow: [100, 190, 24],
    extra: s => {
      const star = (x, y, r, c) => `<path d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z" fill="${c}" stroke="${INK}" stroke-width="1.6"/>`;
      return star(18, 92, 8, SAND) + star(184, 88, 9, SAGE) + star(40, 22, 6, SAGE) + star(160, 18, 6, SAND)
        + stroke([[80, 178], [86, 174]], 2.4, s, SAGE) + stroke([[100, 181], [100, 175]], 2.4, s + 1, SAGE) + stroke([[120, 178], [114, 174]], 2.4, s + 2, SAGE);
    },
  },
};

function bird(mood, uid) {
  const s = SEED[mood], P = POSE[mood];
  const u = P.up || 0, [hx, hy0, hr] = P.head, [bx, by0, brx, bry, bl] = P.body, [sx, sy, sw] = P.shadow, hy = hy0 - u, by = by0 - u;
  let o = `<defs><radialGradient id="rp${uid}"><stop offset="0" stop-color="${SAND}" stop-opacity=".2"/><stop offset=".7" stop-color="${SAND}" stop-opacity=".08"/><stop offset="1" stop-color="${SAND}" stop-opacity="0"/></radialGradient><filter id="kl${uid}" x="-10%" y="-10%" width="120%" height="120%"><feMorphology in="SourceAlpha" operator="dilate" radius="1.8" result="d"/><feFlood flood-color="${FACE}" result="f"/><feComposite in="f" in2="d" operator="in" result="k"/><feMerge><feMergeNode in="k"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>`;
  o += `<ellipse cx="100" cy="104" rx="98" ry="96" fill="url(#rp${uid})"/>`;
  o += `<ellipse cx="${sx}" cy="${sy}" rx="${sw}" ry="${sw * .14}" fill="${WING}" opacity=".55"/>`;
  o += `<g filter="url(#kl${uid})">`;
  o += P.legs.map((l, i) => leg([l[0], l[1] - u, l[2], l[3] - u * .4, l[4], l[5]], l[6], s + i)).join('');
  const b = blob(0, 2, brx * 1.09, bry * 1.07, s + 2, 3.6, t => 1 + .06 * bump(t, 90, 60));
  o += `<g transform="translate(${bx} ${by}) rotate(${bl})">${fillP(b.p, CREAM)}${b.ink}</g>`;
  const w = P.wings.map(c => c.map(([x, y]) => [x, y - u])).map((c, i) => hose(c, 11, 7, WING, s + 5 + i, 2.2, true));
  const W = w.map(x => x.ink).join('') + w.map(x => x.top).join('');
  if (!P.raised) o += W;
  o += `<g transform="translate(${hx} ${hy}) rotate(${hr})">${head(mood, uid)}</g>`;
  if (P.raised) o += W;
  o += '</g>';
  if (P.extra) o += `<g transform="translate(0 ${-u})">${P.extra(s)}</g>`;
  return o;
}

function face(mood, uid) {
  const r = POSE[mood].head[2] * .6;
  return `<g transform="translate(50 50) scale(.8) rotate(${r})">${head(mood, 'f' + uid, 1.5)}</g>`;
}

module.exports = {
  name: 'Rubber-hose · Mochi as a 1930s noodle-limbed cartoon',
  idea: 'Bendy wings and legs with no joints, squash and stretch, a boiling thick-and-thin ink line that changes a little per mood, flat brand fills on warm old paper. Eyes stay plain dark ovals with a small notch.',
  bird, face,
};
