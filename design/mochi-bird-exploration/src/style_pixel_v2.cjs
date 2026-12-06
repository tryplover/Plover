// Mochi as a cosy pixel-art sprite: 32x32 bird, hand-placed 16x16 head for the mini player.
const P = {
  k: '#2F4236', o: '#6B5A3E', l: '#8C7A55',
  S: '#D9CFB4', s: '#E8E1CC', w: '#C2B48F', W: '#A99A74',
  c: '#FAF6EC', d: '#E6DECB', C: '#FFFDF7',
  a: '#E3B55B', A: '#B8893A', p: '#EBC7B4',
  g: '#5E7F6B', G: '#45604F', h: '#9DB4A5',
  z: ['#2F4236', 0.16],
};

function grid(n) {
  const c = new Array(n * n).fill(null);
  const g = {
    n, c,
    set(x, y, col) { if (x >= 0 && y >= 0 && x < n && y < n && col) c[y * n + x] = col; },
    pts(list, col) { for (const [x, y] of list) g.set(x, y, col); },
    region(cells, fill, o = {}) {
      const key = new Set(cells.map(([x, y]) => x + ',' + y));
      const has = (x, y) => key.has(x + ',' + y);
      for (const [x, y] of cells) {
        const up = !has(x, y - 1), lf = !has(x - 1, y), dn = !has(x, y + 1), rt = !has(x + 1, y);
        let col;
        if (dn || rt) col = o.dark || 'k';
        else if (up || lf) col = up && lf && o.lit ? o.lit : (o.line || 'o');
        else col = fill(x, y);
        g.set(x, y, col);
      }
    },
    svg(cell, off) {
      let out = '';
      for (let y = 0; y < n; y++) {
        let x = 0;
        while (x < n) {
          const col = c[y * n + x];
          if (!col) { x++; continue; }
          let e = x;
          while (e + 1 < n && c[y * n + e + 1] === col) e++;
          const v = P[col];
          const [hex, op] = Array.isArray(v) ? v : [v, 1];
          out += `<rect x="${(off + x * cell).toFixed(2)}" y="${(off + y * cell).toFixed(2)}" width="${((e - x + 1) * cell).toFixed(2)}" height="${cell.toFixed(2)}" fill="${hex}"${op < 1 ? ` fill-opacity="${op}"` : ''}/>`;
          x = e + 1;
        }
      }
      return `<g shape-rendering="crispEdges">${out}</g>`;
    },
  };
  return g;
}

const spans = (list, cx, by) => {
  const cells = [];
  for (const [r, a, b] of list) for (let x = a; x <= b; x++) cells.push([cx + x, by + r]);
  return cells;
};
const dith = (x, y) => (x + y) % 2 === 0;

// ---------- 32x32 bird ----------
const HEAD = [2, 5, 7, 8, 9, 10, 10, 11, 11, 11, 11, 11, 10, 10, 9, 7];
const BODY = [8, 9, 9, 9, 9, 9, 9, 8, 8, 7, 6, 4, 2];

function head(g, cx, top, wide = 0) {
  const cells = [];
  HEAD.forEach((hw0, r) => {
    const hw = hw0 + (r > 2 && r < 14 ? wide : 0);
    for (let x = cx - hw; x < cx + hw; x++) cells.push([x, top + r]);
  });
  g.region(cells, (x, y) => {
    const r = y - top, xr = x - cx;
    const edge = xr < -5 ? 7 : xr > 3 ? 5 : 6;
    if (r < edge) return r <= 3 && xr < 0 && xr > -7 && dith(x, y) ? 's' : 'S';
    if (r === edge) return dith(x, y) ? 'S' : 'c';
    return 'c';
  }, { lit: 'l' });
}

function body(g, cx, by, rows = BODY) {
  const cells = [];
  rows.forEach((hw, r) => { for (let x = cx - hw; x < cx + hw; x++) cells.push([x, by + r]); });
  const last = rows.length;
  g.region(cells, (x, y) => {
    const r = y - by, xr = x - cx, hw = rows[r];
    if (xr >= hw - 3 && r >= 4 && dith(x, y)) return 'd';
    if (r >= last - 3 && dith(x, y)) return 'd';
    return 'c';
  });
}

function wing(g, list, cx, by, tipDown = true) {
  const top = Math.min(...list.map(s => s[0])), bot = Math.max(...list.map(s => s[0]));
  const cut = tipDown ? top + (bot - top) * 0.6 : top + (bot - top) * 0.4;
  g.region(spans(list, cx, by), (x, y) => {
    const r = y - by;
    const tip = tipDown ? r > cut : r < cut;
    return tip && dith(x, y) ? 'W' : 'w';
  });
}

function eyes(g, kind, cx, top) {
  const L = cx - 6, R = cx + 4, y = top + 8;
  const at = (dx, dy, pts) => g.pts(pts.map(([a, b]) => [dx + a, y + dy + b]), 'k');
  const both = (pts, dyL = 0, dyR = 0, sx = 0) => { at(L + sx, dyL, pts); at(R + sx, dyR, pts); };
  if (kind === 'open') both([[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2]]);
  if (kind === 'down') both([[0, 0], [1, 0], [0, 1], [1, 1]], 1, 1, 1);
  if (kind === 'calm') both([[0, 0], [1, 0], [2, 0]], 1, 1, -0.5 | 0);
  if (kind === 'sleep') { at(L - 1, 1, [[0, 0], [1, 1], [2, 1], [3, 0]]); at(R - 1, 1, [[0, 0], [1, 1], [2, 1], [3, 0]]); }
  if (kind === 'happy') { at(L - 1, 0, [[1, 0], [2, 0], [0, 1], [3, 1]]); at(R - 1, 0, [[1, 0], [2, 0], [0, 1], [3, 1]]); }
}

function face(g, cx, top, e, bx = 0) {
  eyes(g, e, cx, top);
  const y = top + 10, b = cx + bx;
  g.pts([[b - 2, y], [b + 1, y]], 'A');
  g.pts([[b - 1, y], [b, y], [b - 1, y + 1]], 'a');
  g.set(b, y + 1, 'A');
  g.pts([[cx - 9, y + 1], [cx - 8, y + 1], [cx + 7, y + 1], [cx + 8, y + 1]], 'p');
}

function feet(g, cx, y, kind) {
  if (kind === 'stand') {
    g.pts([[cx - 4, y], [cx - 5, y + 1], [cx - 4, y + 1], [cx - 3, y + 1]], 'o');
    g.pts([[cx + 3, y], [cx + 3, y + 1], [cx + 4, y + 1], [cx + 5, y + 1]], 'o');
  } else if (kind === 'dangle') {
    g.pts([[cx - 4, y], [cx - 4, y + 1], [cx - 5, y + 2], [cx - 3, y + 2]], 'o');
    g.pts([[cx + 3, y], [cx + 4, y + 1], [cx + 4, y + 2], [cx + 5, y + 2]], 'o');
  } else if (kind === 'tuck') {
    g.pts([[cx - 5, y], [cx - 4, y], [cx + 2, y], [cx + 3, y]], 'o');
  }
}

const shadow = (g, a, b, y) => { for (let x = a; x <= b; x++) g.set(x, y, 'z'); };
const WAVE_L = [[-10, -14, -13], [-9, -15, -12], [-8, -16, -12], [-7, -16, -11], [-6, -16, -11], [-5, -15, -11], [-4, -14, -11], [-3, -13, -10], [-2, -12, -10], [-1, -11, -9], [0, -10, -8], [1, -9, -7]];
const mirror = (list, drow = 0) => list.map(([r, a, b]) => [r + drow, -1 - b, -1 - a]);

const BIRD = {
  idle(g) {
    const cx = 16, by = 16;
    shadow(g, 10, 22, 31);
    body(g, cx, by);
    wing(g, [[3, -9, -7], [4, -10, -6], [5, -11, -6], [6, -11, -6], [7, -11, -7], [8, -10, -7], [9, -10, -8], [10, -9, -8]], cx, by);
    wing(g, [[3, 6, 8], [4, 5, 9], [5, 5, 10], [6, 5, 11], [7, 6, 11], [8, 6, 11], [9, 7, 11], [10, 8, 10]], cx, by);
    head(g, 15, 4);
    face(g, 15, 4, 'open');
    feet(g, cx, 29, 'stand');
  },
  working(g) {
    const cx = 16, by = 16;
    shadow(g, 9, 24, 31);
    body(g, cx, by);
    wing(g, [[3, -9, -7], [4, -10, -6], [5, -10, -6], [6, -10, -6], [7, -10, -7], [8, -9, -7], [9, -9, -8]], cx, by);
    head(g, 18, 5);
    face(g, 18, 5, 'down', 1);
    const pen = [];
    for (let i = 0; i < 10; i++) pen.push([cx + 11 - i, by + 1 + i]);
    pen.forEach(([x, y], i) => {
      g.set(x, y, i === 0 ? 'h' : i < 8 ? 'g' : i === 8 ? 'S' : 'k');
      if (i < 8) g.set(x + 1, y, i === 0 ? 'k' : 'G');
      if (i === 8) g.set(x + 1, y, 'A');
      if (i < 8) g.set(x, y - 1, g.c[(y - 1) * 32 + x] === null ? 'k' : g.c[(y - 1) * 32 + x]);
    });
    wing(g, [[3, 5, 8], [4, 4, 9], [5, 3, 10], [6, 3, 10], [7, 4, 10], [8, 5, 9]], cx, by);
    g.pts([[cx - 6, by + 12], [cx - 4, by + 13]], 'h');
    feet(g, cx, 29, 'stand');
  },
  focus(g) {
    const cx = 16, by = 18;
    shadow(g, 8, 24, 31);
    body(g, cx, by, [9, 10, 10, 10, 10, 10, 9, 8, 6, 3]);
    wing(g, [[2, -10, -8], [3, -11, -7], [4, -11, -7], [5, -11, -7], [6, -10, -7], [7, -9, -7]], cx, by);
    wing(g, [[2, 7, 9], [3, 6, 10], [4, 6, 10], [5, 6, 10], [6, 6, 9], [7, 6, 8]], cx, by);
    head(g, 16, 6, 1);
    face(g, 16, 6, 'calm');
    feet(g, cx, 28, 'stand');
  },
  break(g) {
    const cx = 16, by = 19;
    shadow(g, 5, 26, 30);
    body(g, cx, by, [8, 9, 10, 11, 11, 11, 11, 11, 10, 9]);
    wing(g, [[3, -11, -8], [4, -12, -7], [5, -12, -7], [6, -12, -7], [7, -11, -8], [8, -10, -8]], cx, by);
    wing(g, [[4, 7, 10], [5, 6, 11], [6, 6, 12], [7, 7, 12], [8, 8, 11]], cx, by);
    head(g, 15, 8);
    face(g, 15, 8, 'sleep');
    feet(g, cx, 29, 'tuck');
    g.pts([[22, 6], [23, 6], [24, 6], [23, 7], [22, 8], [23, 8], [24, 8]], 'g');
    g.pts([[26, 1], [27, 1], [28, 1], [29, 1], [28, 2], [27, 3], [26, 4], [27, 4], [28, 4], [29, 4]], 'G');
  },
  nudging(g) {
    const cx = 16, by = 14;
    shadow(g, 11, 21, 31);
    body(g, cx, by);
    wing(g, WAVE_L, cx, by, false);
    wing(g, [[3, 5, 8], [4, 5, 9], [5, 5, 10], [6, 6, 10], [7, 6, 10], [8, 7, 10], [9, 8, 9]], cx, by);
    head(g, 17, 2);
    face(g, 17, 2, 'open');
    feet(g, cx, 27, 'dangle');
    g.pts([[29, 0], [30, 0], [29, 1], [30, 1], [29, 2], [30, 2], [29, 3], [30, 3], [29, 5], [30, 5]], 'G');
  },
  celebrating(g) {
    const cx = 16, by = 13;
    shadow(g, 11, 21, 31);
    body(g, cx, by);
    wing(g, WAVE_L, cx, by, false);
    wing(g, mirror(WAVE_L, 1), cx, by, false);
    head(g, 16, 1);
    face(g, 16, 1, 'happy');
    feet(g, cx, 26, 'dangle');
    const spark = (x, y, col) => g.pts([[x, y - 1], [x - 1, y], [x, y], [x + 1, y], [x, y + 1]], col);
    spark(3, 24, 'g');
    spark(28, 26, 'h');
    g.set(26, 29, 'g');
    g.set(6, 28, 'h');
  },
};

// ---------- 16x16 mini head (hand-placed, bold) ----------
const FACE_HW = [0, 0, 3, 5, 6, 6, 6, 6, 6, 6, 6, 5, 4, 2];

function mini(mood) {
  const g = grid(16), cx = 8;
  const cells = [];
  FACE_HW.forEach((hw, y) => { for (let x = cx - hw; x < cx + hw; x++) cells.push([x, y]); });
  g.region(cells, (x, y) => {
    const edge = x < 6 ? 6 : 5;
    if (y < edge) return y === 3 && x > 3 && x < 7 ? 'S' : 'w';
    if (y === edge) return dith(x, y) ? 'w' : 'c';
    return 'c';
  }, { line: 'k', dark: 'k' });
  const E = (pts) => g.pts(pts, 'k');
  let bx = 0;
  if (mood === 'idle') E([[4, 7], [5, 7], [4, 8], [5, 8], [10, 7], [11, 7], [10, 8], [11, 8]]);
  if (mood === 'working') { E([[5, 8], [6, 8], [11, 8], [12, 8]]); bx = 1; }
  if (mood === 'focus') E([[3, 8], [4, 8], [5, 8], [10, 8], [11, 8], [12, 8]]);
  if (mood === 'break') E([[3, 7], [6, 7], [4, 8], [5, 8], [9, 7], [12, 7], [10, 8], [11, 8]]);
  if (mood === 'nudging') E([[4, 6], [5, 6], [4, 7], [5, 7], [4, 8], [5, 8], [10, 6], [11, 6], [10, 7], [11, 7], [10, 8], [11, 8]]);
  if (mood === 'celebrating') E([[4, 7], [5, 7], [3, 8], [6, 8], [10, 7], [11, 7], [9, 8], [12, 8]]);
  g.pts([[7 + bx, 9], [8 + bx, 9]], 'a');
  g.pts([[7 + bx, 10]], 'A');
  g.pts([[3, 9], [12, 9]], 'p');
  if (mood === 'break') g.pts([[12, 1], [13, 1], [14, 1], [13, 2], [12, 3], [13, 3], [14, 3]], 'G');
  if (mood === 'nudging') g.pts([[14, 3], [14, 4], [14, 5], [14, 7]], 'G');
  return g;
}

module.exports = {
  name: 'Pixel · Mochi as a cosy game sprite',
  idea: 'A 32×32 sprite on a crisp grid, and a separate hand-placed 16×16 head for the 30px mini player. Brand colours plus a few tints. Selective outline: soft brown on the lit top-left, ink on the shadow side, a lighter pixel on the cap corner. A little dithering on the cap edge, wings and belly. Moods are sprite frames: lean, squash, sit with zz, hop with "!", wings up.',
  bird(mood) { const g = grid(32); BIRD[mood](g); return g.svg(6, 4); },
  face(mood) { return mini(mood).svg(100 / 17, 100 / 34); },
};
