// Mochi as a cosy pixel-art sprite: 32x32 bird, hand-placed 16x16 head for the mini player.
const P = {
  k: '#2F4236', o: '#6B5A3E', l: '#9A8862',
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
const HEAD = [4, 7, 9, 10, 11, 12, 12, 13, 13, 13, 13, 13, 12, 12, 11, 9];
const BODY = [9, 10, 10, 10, 10, 10, 10, 9, 9, 8, 7, 5, 3];

function head(g, cx, top, wide = 0) {
  const cells = [];
  HEAD.forEach((hw0, r) => {
    const hw = hw0 + (r > 2 && r < 14 ? wide : 0);
    for (let x = cx - hw; x < cx + hw; x++) cells.push([x, top + r]);
  });
  g.region(cells, (x, y) => {
    const r = y - top, xr = x - cx;
    const edge = xr < -6 ? 7 : xr > 5 ? 5 : 6;
    if (r < edge) return r <= 3 && xr < -1 && xr > -9 && dith(x, y) ? 's' : 'S';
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

function wing(g, list, cx, by) {
  const top = Math.min(...list.map(s => s[0])), bot = Math.max(...list.map(s => s[0]));
  g.region(spans(list, cx, by), (x, y) => (y - by > (top + bot) / 2 && dith(x, y) ? 'W' : 'w'));
}

function eyes(g, kind, cx, top) {
  const L = cx - 7, R = cx + 5, y = top + 8;
  const at = (dx, dy, pts) => g.pts(pts.map(([a, b]) => [dx + a, y + dy + b]), 'k');
  const both = (pts, dyL = 0, dyR = 0, sx = 0) => { at(L + sx, dyL, pts); at(R + sx, dyR, pts); };
  if (kind === 'open') both([[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2]]);
  if (kind === 'down') both([[0, 0], [1, 0], [0, 1], [1, 1]], 1, 1, 1);
  if (kind === 'calm') both([[0, 0], [1, 0]], 1, 1);
  if (kind === 'sleep') { at(L - 1, 1, [[0, 0], [1, 1], [2, 1], [3, 0]]); at(R - 1, 1, [[0, 0], [1, 1], [2, 1], [3, 0]]); }
  if (kind === 'happy') { at(L - 1, 0, [[1, 0], [2, 0], [0, 1], [3, 1]]); at(R - 1, 0, [[1, 0], [2, 0], [0, 1], [3, 1]]); }
}

function face(g, cx, top, e) {
  eyes(g, e, cx, top);
  const y = top + 10;
  g.pts([[cx - 2, y], [cx + 1, y]], 'A');
  g.pts([[cx - 1, y], [cx, y], [cx - 1, y + 1]], 'a');
  g.set(cx, y + 1, 'A');
  g.pts([[cx - 10, y + 1], [cx - 9, y + 1], [cx + 8, y + 1], [cx + 9, y + 1]], 'p');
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

const BIRD = {
  idle(g) {
    const cx = 16, by = 15;
    shadow(g, 9, 22, 30);
    body(g, cx, by);
    wing(g, [[3, -10, -8], [4, -11, -7], [5, -12, -7], [6, -12, -7], [7, -12, -8], [8, -11, -8], [9, -11, -9], [10, -10, -9]], cx, by);
    wing(g, [[3, 7, 9], [4, 6, 10], [5, 6, 11], [6, 6, 12], [7, 7, 12], [8, 7, 12], [9, 8, 12], [10, 9, 11]], cx, by);
    head(g, 15, 3);
    face(g, 15, 3, 'open');
    feet(g, cx, 28, 'stand');
  },
  working(g) {
    const cx = 17, by = 16;
    shadow(g, 9, 24, 30);
    body(g, cx, by);
    wing(g, [[3, -10, -8], [4, -11, -7], [5, -11, -7], [6, -11, -7], [7, -11, -8], [8, -10, -8], [9, -10, -9]], cx, by);
    head(g, 18, 5);
    face(g, 18, 5, 'down');
    for (let i = 0; i < 8; i++) {
      const x = cx + 9 - i, y = by + 2 + i;
      g.set(x, y, i === 0 ? 'h' : i < 6 ? 'g' : i === 6 ? 'S' : 'k');
      if (i < 6) g.set(x + 1, y, i === 0 ? 'k' : 'G');
      if (i === 6) g.set(x + 1, y, 'A');
    }
    wing(g, [[4, 5, 8], [5, 4, 9], [6, 3, 10], [7, 3, 10], [8, 4, 9], [9, 5, 8]], cx, by);
    feet(g, cx, 28, 'stand');
    g.pts([[cx - 9, 29], [cx - 8, 29], [cx - 7, 29]], 'o');
  },
  focus(g) {
    const cx = 16, by = 17;
    shadow(g, 7, 24, 30);
    body(g, cx, by, [10, 11, 11, 11, 11, 11, 10, 9, 7, 4, 2]);
    wing(g, [[2, -11, -9], [3, -12, -8], [4, -12, -8], [5, -12, -8], [6, -11, -8], [7, -10, -8]], cx, by);
    wing(g, [[2, 8, 10], [3, 7, 11], [4, 7, 11], [5, 7, 11], [6, 7, 10], [7, 7, 9]], cx, by);
    head(g, 16, 5, 1);
    face(g, 16, 5, 'calm');
    feet(g, cx, 28, 'stand');
  },
  break(g) {
    const cx = 16, by = 18;
    shadow(g, 5, 26, 29);
    body(g, cx, by, [9, 10, 11, 12, 12, 12, 12, 12, 11, 10]);
    wing(g, [[3, -12, -9], [4, -13, -8], [5, -13, -8], [6, -13, -8], [7, -12, -9], [8, -11, -9]], cx, by);
    wing(g, [[4, 8, 11], [5, 7, 12], [6, 7, 13], [7, 8, 13], [8, 9, 12]], cx, by);
    head(g, 15, 6);
    face(g, 15, 6, 'sleep');
    feet(g, cx, 28, 'tuck');
    g.pts([[24, 6], [25, 6], [26, 6], [25, 7], [24, 8], [25, 8], [26, 8]], 'g');
    g.pts([[27, 1], [28, 1], [29, 1], [30, 1], [29, 2], [28, 3], [27, 4], [28, 4], [29, 4], [30, 4]], 'G');
  },
  nudging(g) {
    const cx = 15, by = 13;
    shadow(g, 10, 21, 30);
    body(g, cx, by);
    wing(g, [[-7, -14, -13], [-6, -15, -12], [-5, -15, -12], [-4, -15, -11], [-3, -14, -11], [-2, -13, -10], [-1, -12, -9], [0, -12, -9], [1, -11, -8], [2, -10, -8]], cx, by);
    wing(g, [[3, 6, 9], [4, 6, 10], [5, 6, 11], [6, 7, 11], [7, 7, 11], [8, 8, 11], [9, 9, 10]], cx, by);
    head(g, 16, 1);
    face(g, 16, 1, 'open');
    feet(g, cx, 26, 'dangle');
    g.pts([[29, 0], [30, 0], [29, 1], [30, 1], [29, 2], [30, 2], [29, 3], [30, 3], [29, 5], [30, 5]], 'G');
  },
  celebrating(g) {
    const cx = 16, by = 12;
    shadow(g, 10, 21, 30);
    body(g, cx, by);
    wing(g, [[-8, -15, -14], [-7, -16, -13], [-6, -16, -12], [-5, -16, -12], [-4, -15, -11], [-3, -14, -10], [-2, -13, -10], [-1, -12, -9], [0, -11, -9]], cx, by);
    wing(g, [[-6, 13, 14], [-5, 12, 15], [-4, 11, 15], [-3, 11, 15], [-2, 10, 14], [-1, 9, 13], [0, 9, 12], [1, 8, 11], [2, 8, 10]], cx, by);
    head(g, 16, 0);
    face(g, 16, 0, 'happy');
    feet(g, cx, 25, 'dangle');
    const spark = (x, y, col) => g.pts([[x, y - 1], [x - 1, y], [x, y], [x + 1, y], [x, y + 1]], col);
    spark(2, 25, 'g');
    spark(29, 22, 'h');
    g.set(27, 27, 'g');
    g.set(4, 20, 'h');
  },
};

// ---------- 16x16 mini head (hand-placed, bold) ----------
const FACE_HW = [0, 3, 5, 6, 6, 7, 7, 7, 7, 7, 7, 6, 6, 5, 3];

function mini(mood) {
  const g = grid(16), cx = 8;
  const cells = [];
  FACE_HW.forEach((hw, y) => { for (let x = cx - hw; x < cx + hw; x++) cells.push([x, y]); });
  g.region(cells, (x, y) => {
    const edge = x < 5 ? 5 : 4;
    if (y < edge) return y === 2 && x < 7 ? 's' : 'S';
    if (y === edge) return dith(x, y) ? 'S' : 'c';
    return 'c';
  }, { line: 'k', dark: 'k' });
  const E = (pts) => g.pts(pts, 'k');
  if (mood === 'idle') E([[4, 7], [4, 8], [11, 7], [11, 8]]);
  if (mood === 'working') E([[5, 8], [12, 8], [4, 8], [11, 8]]);
  if (mood === 'focus') E([[3, 8], [4, 8], [11, 8], [12, 8]]);
  if (mood === 'break') E([[3, 7], [4, 8], [5, 7], [10, 7], [11, 8], [12, 7]]);
  if (mood === 'nudging') E([[4, 6], [4, 7], [4, 8], [11, 6], [11, 7], [11, 8]]);
  if (mood === 'celebrating') E([[3, 8], [4, 7], [5, 8], [10, 8], [11, 7], [12, 8]]);
  g.pts([[7, 9], [8, 9]], 'a');
  g.pts([[7, 10]], 'A');
  g.pts([[2, 9], [3, 9], [12, 9], [13, 9]], 'p');
  if (mood === 'break') g.pts([[11, 1], [12, 1], [13, 1], [12, 2], [11, 3], [12, 3], [13, 3]], 'G');
  if (mood === 'nudging') g.pts([[14, 2], [14, 3], [14, 4], [14, 6]], 'G');
  return g;
}

module.exports = {
  name: 'Pixel · Mochi as a cosy game sprite',
  idea: 'A 32×32 sprite on a crisp grid, and a separate hand-placed 16×16 head for the 30px mini player. Brand colours plus a few tints. Selective outline: soft brown on the lit top-left, ink on the shadow side, a lighter pixel on the cap corner. A little dithering on the cap edge, wings and belly. Moods are sprite frames: lean, squash, sit with zz, hop with "!", wings up.',
  bird(mood) { const g = grid(32); BIRD[mood](g); return g.svg(6, 4); },
  face(mood) { return mini(mood).svg(100 / 17, 100 / 34); },
};
