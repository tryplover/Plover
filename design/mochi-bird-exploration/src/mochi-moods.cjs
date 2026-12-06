// Sheet: Mochi pose controls and the six moods. node mochi-moods.cjs [out.png]
const {img,MOODS,LOOK:BASE}=require('./pose.cjs');const snap=require('./snap.cjs');
const LOOK={...BASE};
const CTRL=[['Wing raised','left wing 120°',{wl:120,tilt:4}],['Wing tucked','right wing -34°',{wr:-34,tilt:-4}],['Wave','right wing 128°',{wr:128,tilt:-5,marks:[['arc',172,52,1,30]]}],
 ['Head tilt','12°',{tilt:12}],['Squash','sx 1.08 · sy .88',{sx:1.08,sy:.88}],['Stretch','sx .94 · sy 1.08',{sx:.94,sy:1.08}],
 ['Foot up','right foot',{foot:'r',tilt:6}],['Hop','12px, feet dangle',{hop:12}],['Sit','low, toes forward',{sit:10,sy:.9,sx:1.07}],['Lean','whole bird 4°',{lean:4,tilt:-3}]];
const FACE=[['Open','',{}],['Closed','sleeping',{eyes:'closed'}],['Happy','^ ^',{eyes:'happy'}],['Half-lid','focused, calm',{eyes:'half'}],['Beak open','',{beak:'open'}],
 ['Marks','zz · ! · sparkle · motion',{marks:[['zz',150,36],['bang',40,44],['spark',166,92,.8],['motion',30,120]]}]];
const D={idle:'soft head tilt, looks aside',working:'leans in, wing tucked over a pencil',focus:'squashed a little, half-lid eyes',break:'sits low, eyes closed, zz',nudging:'looks up, waves, says !',celebrating:'hops, both wings up, happy eyes'};
const card=(n,d,p,w=170)=>`<figure>${img(p,w,LOOK,{vb:'0 10 200 190'})}<b>${n}</b><small>${d||'&nbsp;'}</small></figure>`;
const html=`<meta charset=utf-8><style>body{margin:0;background:#e9e4d6;font-family:Segoe UI,system-ui,sans-serif;color:#2f4236}#x{padding:22px;display:inline-grid;gap:12px;grid-template-columns:repeat(6,250px)}h2{grid-column:1/-1;margin:6px 0 -4px}figure{margin:0;background:#f3eee1;border-radius:16px;padding:10px 4px 12px;text-align:center}figure.m img{width:220px}b{font-size:18px;display:block;margin-top:2px}small{font-size:14px}</style><div id=x>
<h2>Mochi · the six moods</h2>${Object.entries(MOODS).map(([n,p])=>card(n[0].toUpperCase()+n.slice(1),D[n],p,220).replace('<figure>','<figure class=m>')).join('')}
<h2>Pose controls (each part is its own group)</h2>${CTRL.map(c=>card(...c)).join('')}<figure style="visibility:hidden"></figure><figure style="visibility:hidden"></figure>
<h2>Face and marks</h2>${FACE.map(c=>card(...c)).join('')}</div>`;
snap(html,process.argv[2]||'../renders/mochi-moods.png',1700);
