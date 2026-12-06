// Animated comparison of the W4 Flap and W1 Mitten wings: idle, nudging and celebrating loops.
// Draws every frame with pose-wings.cjs, screenshots it, and stitches the frames with ffmpeg.
// node animate.cjs  -> ../renders/mochi-wings-anim.mp4 and .gif
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const { mochi, MOODS, LOOK, C } = require('./pose-wings.cjs');
const { N, CE, w } = require('./mochi-wings.cjs');
let pw; try { pw = require('../../../extension/node_modules/@playwright/test'); } catch { pw = require('playwright'); }

const FPS = 24, SECS = 3, NF = FPS * SECS;
const TAU = Math.PI * 2;
const wave = (t, hz, ph = 0) => Math.sin(TAU * (t * hz + ph)); // t in seconds
const ease = (x) => 0.5 - 0.5 * Math.cos(Math.PI * x);
const hopCurve = (t, hz) => { const p = (t * hz) % 1; return p < 0.5 ? Math.sin(Math.PI * p * 2) : 0; }; // up-down, then rest
const blink = (t) => { const p = t % 1.5; return p > 1.38 ? 'closed' : null; };
const arcR = (x, y, rot = 30) => ['arc', x, y, 1, rot, C.sage];

// Each clip returns the pose for time t (seconds). Loops are whole numbers of cycles in SECS.
const idle = (t) => ({ ...MOODS.idle, tilt: 8 + 2 * wave(t, 1 / 3), hop: 1.2 * (1 + wave(t, 2 / 3)) / 2, eyes: blink(t) || 'open' });

const W4 = {
  nudging: (t) => {
    const f = wave(t, 2); // flap twice a second
    return { ...N, hop: 3 * hopCurve(t, 1), wr: w('leaf', 46 + 22 * f, 'mid'), wl: w('leaf', 10 + 4 * f, 'mid'),
      tilt: -8 + 2 * wave(t, 1), marks: [...N.marks.map((m) => [m[0], m[1], m[2] - 3 * hopCurve(t, 1), m[3], m[4]]), ...(f > 0 ? [arcR(150, 128, 60)] : [])] };
  },
  celebrating: (t) => {
    const f = wave(t, 3), g = wave(t, 3, 0.18);
    return { ...CE, hop: 14 * hopCurve(t, 1), sy: 1.05 - 0.07 * (1 - hopCurve(t, 1)), sx: 0.96 + 0.06 * (1 - hopCurve(t, 1)),
      wl: w('leaf', 48 + 20 * f, 'mid'), wr: w('leaf', 40 + 20 * g, 'mid'), eyes: 'happy',
      marks: [...CE.marks, ...(f > 0 ? [['arc', 50, 126, 1, -150, C.sage], arcR(150, 128, 60)] : [])] };
  },
};
const W1 = {
  nudging: (t) => {
    const f = wave(t, 2); // wave the mitten side to side
    return { ...N, wr: w('mitten', 140 + 16 * f, 'front', { dx: -6, dy: 5 }), wl: 2, tilt: -8 + 3 * wave(t, 1),
      marks: [...N.marks, ...(f > 0 ? [arcR(158, 92)] : [])] };
  },
  celebrating: (t) => {
    const f = wave(t, 3), h = hopCurve(t, 1);
    return { ...CE, hop: 14 * h, sy: 1.05 - 0.07 * (1 - h), sx: 0.96 + 0.06 * (1 - h), eyes: 'happy',
      wl: w('mitten', 122 + 14 * f, 'mid', { dx: -4, dy: 4 }), wr: w('mitten', 104 + 14 * wave(t, 3, 0.25), 'mid', { dx: -4, dy: 6 }) };
  },
};

const cell = (label, pose) => `<figure><img width=210 src="data:image/svg+xml;base64,${Buffer.from(mochi(pose, LOOK, { vb: '0 0 200 200' })).toString('base64')}"><b>${label}</b></figure>`;
const frame = (t) => `<meta charset=utf-8><style>body{margin:0;background:#e9e4d6;font-family:Nunito,system-ui,sans-serif;color:#2f4236}
#x{padding:18px 22px;display:grid;grid-template-columns:150px repeat(3,230px);gap:10px;align-items:center;width:880px}
h2{margin:0;font-size:22px}figure{margin:0;background:#f3eee1;border-radius:14px;padding:6px 4px 8px;text-align:center}b{display:block;font-size:15px;font-weight:600}
.hd{grid-column:1/-1;font-size:20px;font-weight:700;margin-bottom:2px}</style><div id=x>
<div class=hd>Mochi wings in motion · W4 Flap vs W1 Mitten</div>
<h2>W4 · Flap</h2>${cell('idle', idle(t))}${cell('nudging', W4.nudging(t))}${cell('celebrating', W4.celebrating(t))}
<h2>W1 · Mitten</h2>${cell('idle', idle(t))}${cell('nudging', W1.nudging(t))}${cell('celebrating', W1.celebrating(t))}</div>`;

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mochi-anim-'));
  const b = await pw.chromium.launch(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {});
  const p = await b.newPage({ deviceScaleFactor: 1.5, viewport: { width: 940, height: 640 } });
  for (let i = 0; i < NF; i++) {
    await p.setContent(frame(i / FPS));
    await p.locator('#x').screenshot({ path: path.join(dir, `f${String(i).padStart(3, '0')}.png`) });
  }
  await b.close();
  const out = path.join(__dirname, '..', 'renders', 'mochi-wings-anim');
  const inp = path.join(dir, 'f%03d.png');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', inp, '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out + '.mp4']);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', inp, '-vf', 'fps=18,scale=880:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse=dither=bayer', '-loop', '0', out + '.gif']);
  fs.rmSync(dir, { recursive: true });
  console.log(out + '.mp4', out + '.gif');
})();
