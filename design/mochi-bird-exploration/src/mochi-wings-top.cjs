// Sheet: the top raised-wing picks shown with all six moods. node mochi-wings-top.cjs [out.png]
const {mochi,MOODS,LOOK:BASE}=require('./pose-wings.cjs');const snap=require('./snap.cjs');const {IDEAS,N,CE}=require('./mochi-wings.cjs');
const LOOK={...BASE};
const I=k=>IDEAS.find(i=>i[0].startsWith(k));
const TOP=[['W4 · Flap (suggested)','resting wings flap out, with motion arcs',I('W4')[2],I('W4')[3]],
 ['W1 · Mitten','small round wing in front of the body',I('W1')[2],I('W1')[3]],
 ['W7 + W8 · Hand up','bent wing raised; one up, one out for celebrating',I('W7')[2],I('W8')[3]]];
const im=p=>`<img width=170 src="data:image/svg+xml;base64,${Buffer.from(mochi(p,LOOK,{vb:'0 10 200 190'})).toString('base64')}">`;
const ks=['idle','working','focus','break','nudging','celebrating'];
const row=([n,d,nu,ce])=>`<h2>${n} <small>${d}</small></h2>${ks.map(k=>`<figure>${im(k==='nudging'?{...N,...nu}:k==='celebrating'?{...CE,...ce}:MOODS[k])}<b>${k}</b></figure>`).join('')}`;
const html=`<meta charset=utf-8><style>body{margin:0;background:#e9e4d6;font-family:Segoe UI,system-ui,sans-serif;color:#2f4236}#x{padding:22px;display:inline-grid;gap:10px;grid-template-columns:repeat(6,200px)}h2{grid-column:1/-1;margin:8px 0 -2px;font-size:21px}h2 small{font-weight:400;font-size:15px}figure{margin:0;background:#f3eee1;border-radius:14px;padding:8px 4px 10px;text-align:center}b{font-size:15px;display:block;font-weight:600}</style><div id=x>${TOP.map(row).join('')}</div>`;
snap(html,process.argv[2]||'../renders/mochi-wings-top.png',1400);
