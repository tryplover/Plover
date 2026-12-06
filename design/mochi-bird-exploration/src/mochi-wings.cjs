// Sheet: raised-wing ideas for nudging and celebrating. node mochi-wings.cjs [out.png]
const {mochi,LOOK:BASE,C}=require('./pose-wings.cjs');const snap=require('./snap.cjs');
const LOOK={...BASE};
const N={tilt:-8,look:[-1,-2],beak:'open',lean:-2,foot:'l',wl:2,marks:[['bang',44,42,1.1,-12]]};
const CE={tilt:6,hop:12,sx:.96,sy:1.05,eyes:'happy',beak:'open',marks:[['spark',30,34,1,0,C.sage],['spark',168,26,.8,0,C.sage],['spark',184,66,.55,0,C.sage]]};
const w=(shape,a,layer='front',o={})=>({shape,a,layer,...o});
const arcR=(x,y,a=30)=>['arc',x,y,1,a,C.sage],arcL=(x,y,a=-30)=>['arc',x,y,1,a,C.sage];
const IDEAS=[
 ['W0 · Now','fan behind the head',{wr:124,marks:[...N.marks,arcR(176,70)]},{wl:138,wr:122}],
 ['W1 · Mitten','small round wing in front, beside the head',{wr:w('mitten',140,'front',{dx:-6,dy:5}),marks:[...N.marks,arcR(158,92)]},{wl:w('mitten',122,'mid',{dx:-4,dy:4}),wr:w('mitten',104,'mid',{dx:-4,dy:6})}],
 ['W2 · Open arms','swept out sideways',{wr:w('arm',112,'mid',{dy:4,k:.9}),wl:w('arm',58,'mid',{dy:6,k:.9})},{wl:w('arm',118,'mid',{dy:3,k:.9}),wr:w('arm',98,'mid',{dy:5,k:.9})}],
 ['W3 · Leaf up','resting leaf tilted up, over the head edge',{wr:w('leaf',142,'front',{dx:-6}),marks:[...N.marks,arcR(158,92)]},{wl:w('leaf',150,'front',{dx:-6}),wr:w('leaf',132,'front',{dx:-6})}],
 ['W4 · Flap','small wings, a little lift, motion arcs',{wr:w('leaf',48,'mid'),wl:w('leaf',10,'mid'),hop:3,marks:[...N.marks,arcR(150,128,60),['arc',152,140,.8,80,C.sage]]},{wl:w('leaf',58,'mid'),wr:w('leaf',42,'mid'),marks:[...CE.marks,['arc',50,126,1,-150,C.sage],arcR(150,128,60)]}],
 ['W5 · Scallop','rounded wing, three soft scallops',{wr:w('scallop',138,'front',{dx:-6,dy:4}),marks:[...N.marks,arcR(162,86)]},{wl:w('scallop',156,'front',{dx:-6,dy:3}),wr:w('scallop',108,'mid',{dx:-4,dy:5}),hop:15}],
 ['W6 · Tips','only the tips peek out beside the cheeks',{wr:w('tip',128,'back',{k:1.7}),marks:[...N.marks,arcR(176,88)]},{wl:w('tip',138,'back',{k:1.8}),wr:w('tip',120,'back',{k:1.7})}],
 ['W7 · Hand up','bent wing up like a hand in class, other tucked',{wr:w('raise',0,'front',{dx:-4,dy:4}),wl:w('leaf',-30,'mid'),marks:[...N.marks,arcR(170,62)]},{wl:w('raise',-6,'front',{dx:-4,dy:4}),wr:w('leaf',-24,'mid')}],
 ['W8 · Up and out','one wing up, one out, a hop',{wr:w('raise',6,'front',{dx:-4,dy:4}),wl:w('arm',58,'mid',{dy:6,k:.9})},{wl:w('raise',-4,'front',{dx:-4,dy:4}),wr:w('arm',100,'mid',{dy:5,k:.9}),hop:16}],
 ['W9 · Tiny','resting wings; pose and marks carry it',{wr:w('leaf',20,'mid'),wl:w('leaf',4,'mid'),marks:[...N.marks,arcR(150,126,60)]},{wl:w('leaf',24,'mid'),wr:w('leaf',14,'mid')}],
];
const im=p=>`<img width=180 src="data:image/svg+xml;base64,${Buffer.from(mochi(p,LOOK,{vb:'0 10 200 190'})).toString('base64')}">`;
const card=([n,d,nu,ce],i)=>`<figure class="${i?'':'now'}"><div>${im({...N,...nu})}${im({...CE,...ce})}</div><b>${n}</b><small>${d}</small><i>nudging · celebrating</i></figure>`;
const html=`<meta charset=utf-8><style>body{margin:0;background:#e9e4d6;font-family:Segoe UI,system-ui,sans-serif;color:#2f4236}#x{padding:22px;display:inline-grid;gap:12px;grid-template-columns:repeat(3,400px)}h2{grid-column:1/-1;margin:4px 0 -2px}figure{margin:0;background:#f3eee1;border-radius:16px;padding:10px 6px 12px;text-align:center}figure.now{background:#e2dccb}figure div{display:flex;justify-content:center;gap:4px}b{font-size:18px;display:block;margin-top:2px}small{font-size:14px;display:block}i{font-size:12px;opacity:.7}</style><div id=x><h2>Raised-wing ideas · nudging and celebrating</h2>${IDEAS.map(card).join('')}</div>`;
if(require.main===module)snap(html,process.argv[2]||'../renders/mochi-wings.png',1400);
module.exports={IDEAS,N,CE,w};
