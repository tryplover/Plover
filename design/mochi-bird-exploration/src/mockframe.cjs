// Shared mockup sheet for a Mochi art style.
// Usage (from src/): node mockframe.cjs style_<name>.cjs  -> ../renders/style-<name>.png
// A style module exports { name, idea, bird(mood, uid), face(mood, uid) }:
//   bird -> inner SVG markup for viewBox "0 0 200 200" (the full bird, popup size)
//   face -> inner SVG markup for viewBox "0 0 100 100" (the head for the 30px mini player; no background disc)
const path = require('path');
const snap = require('./snap.cjs');
const MOODS = ['idle', 'working', 'focus', 'break', 'nudging', 'celebrating'];
const DISC = { idle: '#F3EEE1', working: '#E3ECE4', focus: '#D5E5DA', break: '#E1E6F0', nudging: '#FBE7D3', celebrating: '#F8E6B0' };
const SUB = { idle: 'Start', working: 'Focus', focus: 'Focus', break: 'Break', nudging: 'Check in?', celebrating: 'Done!' };

const file = process.argv[2];
const S = require(path.resolve(file));
const slug = path.basename(file, '.cjs').replace(/^style_/, '');
const svg = (inner, vb, px) => `<svg viewBox="${vb}" width="${px}" height="${px}">${inner}</svg>`;
const B = (m, id, px) => svg(S.bird(m, id), '0 0 200 200', px);
const F = (m, id, px) => svg(S.face(m, id), '0 0 100 100', px);

const pill = (m, dark, id) => `<div class="pill ${dark ? 'd' : ''}">
 <div class="face" style="background:${DISC[m]}">${F(m, id, 34)}</div>
 ${m === 'idle' ? '<span class="start">Start</span>' : `<span class="t"><b>18 min</b><small>${SUB[m]}</small></span><span class="pp">❚❚</span>`}
</div>`;

const popup = (dark, id) => `<div class="pop ${dark ? 'd' : ''}">
 <div class="tabs"><span class="on">Now</span><span>Tasks</span><span>Blocking</span><span class="gear">⚙</span></div>
 <div class="eyebrow">PLOVER · TODAY</div>
 <div class="hero">${B('idle', id, 170)}</div>
 <div class="card"><h3>What are you working on?</h3><div class="in">Write my essay intro</div>
 <div class="btns"><span class="b1">Suggest steps</span><span class="b2">Write my own</span></div></div>
 <div class="card sm"><b>Focus mode</b><p>Runs the timer, blocks your sites and keeps me quiet.</p></div>
</div>`;

const html = `<meta charset=utf-8><style>
body{margin:0;background:#E9E4D6;font-family:Nunito,Segoe UI,system-ui,sans-serif;color:#2F4236}
#x{padding:26px;display:flex;flex-direction:column;gap:18px;width:1340px}
h1{margin:0;font-size:30px}.idea{margin:0;font-size:16px;color:#4D5E52;max-width:1200px}
.row{display:flex;gap:18px;align-items:flex-start}
.moods{display:grid;grid-template-columns:repeat(6,1fr);gap:10px;background:#F3EEE1;border-radius:18px;padding:12px}
figure{margin:0;text-align:center}figcaption{font-size:14px;color:#4D5E52}
.pop{width:330px;background:#F3EEE1;border:1px solid #DCD3BF;border-radius:16px;padding:16px;box-sizing:border-box;font-size:14px}
.pop.d{background:#1F2A24;border-color:#33413A;color:#E8E2D2}
.tabs{display:flex;gap:16px;font-weight:600;margin-bottom:10px}.tabs .on{border-bottom:2px solid currentColor}.gear{margin-left:auto}
.eyebrow{letter-spacing:.12em;font-size:11px;opacity:.8}.hero{display:flex;justify-content:center;margin:-4px 0 -6px}
.card{background:#FAF6EC;border:1px solid #E2DACA;border-radius:12px;padding:12px;margin-top:10px}.d .card{background:#26332C;border-color:#3A4A41}
.card h3{margin:0 0 8px;font-size:17px}.in{border:1px solid #9FB0A4;border-radius:8px;padding:8px;font-size:14px}
.btns{display:flex;gap:8px;margin-top:8px}.b1{background:#2F4236;color:#F3EEE1;border-radius:8px;padding:6px 10px}.d .b1{background:#C9DCCD;color:#1F2A24}.b2{border:1px solid currentColor;border-radius:8px;padding:6px 10px}
.sm p{margin:4px 0 0;font-size:13px;opacity:.85}
.pages{display:flex;flex-direction:column;gap:10px}
.page{border-radius:14px;padding:14px;display:grid;grid-template-columns:repeat(3,auto);gap:10px 14px;justify-content:start}
.page.l{background:#fff;border:1px solid #ddd}.page.dk{background:#1E1F22}
.pill{display:inline-flex;align-items:center;gap:8px;background:#fff;border-radius:999px;padding:4px 10px 4px 4px;box-shadow:0 3px 10px rgba(0,0,0,.18);color:#2F4236}
.pill.d{background:#2A2C30;color:#EDEDED}.face{width:30px;height:30px;border-radius:50%;overflow:hidden;display:flex;align-items:center;justify-content:center}
.t{display:flex;flex-direction:column;line-height:1.05}.t b{font-size:14px}.t small{font-size:11px;opacity:.8}.pp{font-size:11px;margin-left:2px}
.start{background:#2F4236;color:#F3EEE1;border-radius:999px;padding:3px 10px;font-weight:700;font-size:13px}.pill.d .start{background:#C9DCCD;color:#1F2A24}
.lbl{font-size:13px;color:#4D5E52}
</style><div id=x>
<h1>${S.name}</h1><p class="idea">${S.idea}</p>
<div class="moods">${MOODS.map((m, i) => `<figure>${B(m, 'm' + i, 190)}<figcaption>${m}</figcaption></figure>`).join('')}</div>
<div class="row">${popup(false, 'pl')}${popup(true, 'pd')}
<div class="pages"><span class="lbl">Mini player on a light page and a dark page</span>
<div class="page l">${MOODS.map((m, i) => pill(m, false, 'l' + i)).join('')}</div>
<div class="page dk">${MOODS.map((m, i) => pill(m, true, 'k' + i)).join('')}</div></div></div>
</div>`;

snap(html, path.join(__dirname, '..', 'renders', `style-${slug}.png`), 1400).then(() => console.log(`renders/style-${slug}.png`));
