const INK='#2A2724',CREAM='#FFFDF4',CORAL='#F2A08A',BEAK='#F0A04B',W=7;let n=0;
const P=(d,f='none',w=W,x='')=>`<path d="${d}" fill="${f}" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
const mirror=s=>`<g transform="matrix(-1 0 0 1 200 0)">${s}</g>`;
const SH={
 dome:{d:'M100 24C60 24 37 54 37 90C37 103 41 112 48 119C44 132 45 147 53 158C62 171 79 177 100 177C121 177 138 171 147 158C155 147 156 132 152 119C159 112 163 103 163 90C163 54 140 24 100 24Z',ey:97,gx:32,wing:[0,0]},
 blob:{d:'M100 40C58 40 34 68 31 106C28 148 54 177 100 177C146 177 172 148 169 106C166 68 142 40 100 40Z',ey:108,gx:36,wing:[-8,4]},
};
const CAP={arch:'M0 0H200V96C168 96 152 62 100 62C48 62 32 96 0 96Z',heart:'M0 0H200V100C184 100 168 66 134 66C116 66 106 72 100 80C94 72 84 66 66 66C32 66 16 100 0 100Z',tip:'M0 0H200V78C160 76 128 70 100 84C72 70 40 76 0 78Z'};
const wingDown='M49 115C32 120 24 138 29 153C31 162 42 163 48 157C56 149 59 138 58 127';
const wingUp='M48 138C34 140 24 132 25 123C14 121 8 111 13 103C4 96 4 82 15 80C32 80 44 98 50 116';
const foot=(x)=>`M${x-9} 176C${x-11} 188 ${x+11} 188 ${x+9} 176`;
function eye(x,y,k){
 if(k==='sleep')return P(`M${x-11} ${y}Q${x} ${y+10} ${x+11} ${y}`,'none',6);
 if(k==='happy')return P(`M${x-11} ${y+5}Q${x} ${y-12} ${x+11} ${y+5}`,'none',6);
 const r=k==='wide'?15:13;
 const b=`<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r}" fill="${INK}"/><circle cx="${x+r*.28}" cy="${y-r*.34}" r="${r*.38}" fill="#fff"/><circle cx="${x-r*.38}" cy="${y+r*.4}" r="${r*.2}" fill="#fff"/>`;
 if(k!=='lid')return b;const id='s'+ ++n;return `<clipPath id="${id}"><rect x="${x-20}" y="${y-7}" width="40" height="30"/></clipPath><g clip-path="url(#${id})">${b}</g>`+P(`M${x-13} ${y-5}Q${x} ${y-10} ${x+13} ${y-5}`,'none',5.5);}
function bird(v={},m={}){const s=SH[v.shape||'dome'],c=v.color||'#E6BE85',id='b'+ ++n,fx=m.fx||0,y=s.ey+(m.fy||0);
 const wl=m.wl==='up'?wingUp:wingDown,wr=m.wr==='up'?wingUp:wingDown,[wx,wy]=s.wing;
 const w=(d,flip)=>{const g=`<g transform="translate(${wx} ${wy})">${P(d,c)}</g>`;return flip?mirror(g):g};
 const back=d=>`<path d="${d}" fill="#fff" stroke="#fff" stroke-width="${W+11}" stroke-linejoin="round" stroke-linecap="round"/>`;
 const bw=(d,flip)=>{const g=`<g transform="translate(${wx} ${wy})">${back(d)}</g>`;return flip?mirror(g):g};
 const feet=m.feet===false?'':P(foot(82),BEAK,6)+P(foot(118),BEAK,6);
 const tuft='M100 '+(v.shape==='blob'?40:24)+'q-2 -12 8 -15';
 const face=`<g transform="translate(${fx} 0)">${[-1,1].map(k=>`<ellipse cx="${100+k*(s.gx+2)}" cy="${y+21}" rx="8" ry="4.8" fill="${CORAL}" opacity=".75"/>`).join('')}${eye(100-s.gx,y,m.eyes)}${eye(100+s.gx,y,m.eyes)}${m.open?P(`M94 ${y+12}Q100 ${y+26} 106 ${y+12}Z`,'#D8563F',5):''}${P(`M91 ${y+3}Q100 ${y-6} 109 ${y+3}Q106 ${y+11} 100 ${y+16}Q94 ${y+11} 91 ${y+3}Z`,BEAK,5)}</g>`;
 return `<g transform="rotate(${m.tilt||0} 100 170)">`+back(s.d)+(m.feet===false?'':back(foot(82))+back(foot(118)))+(v.tuft?back(tuft):'')+bw(wl)+bw(wr,1)+feet+
 `<clipPath id="${id}"><path d="${s.d}"/></clipPath>`+(m.wl==='up'?w(wl):'')+(m.wr==='up'?w(wr,1):'')+`<path d="${s.d}" fill="${CREAM}"/><g clip-path="url(#${id})"><path d="${CAP[v.cap||'arch']}" fill="${c}" ${v.shape==='blob'?'transform="translate(0 10)"':''}/>${v.band?`<path d="M30 118Q100 158 170 118V134Q100 176 30 134Z" fill="${INK}"/>`:''}</g>`+(v.tuft?P(tuft):'')+P(s.d)+(m.wl==='up'?'':w(wl))+(m.wr==='up'?'':w(wr,1))+face+'</g>'+(m.extra||'');}
const out=(d,w=5.5,c=INK)=>`<path d="${d}" fill="none" stroke="#fff" stroke-width="${w+7}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const star=(x,y,r)=>`<path d="M${x} ${y-r}Q${x+r*.2} ${y-r*.2} ${x+r} ${y}Q${x+r*.2} ${y+r*.2} ${x} ${y+r}Q${x-r*.2} ${y+r*.2} ${x-r} ${y}Q${x-r*.2} ${y-r*.2} ${x} ${y-r}Z" fill="#F5C04E" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>`;
const M={Idle:{},Working:{fx:-7,fy:7,tilt:-4},Focus:{eyes:'lid',fy:3},Break:{eyes:'sleep',fy:6,tilt:-7,extra:out('M158 34h15l-15 17h15')+out('M180 14h10l-10 12h10',4.5)},Nudging:{eyes:'wide',fy:-5,tilt:6,wr:'up',open:true,extra:out('M30 26v20',7)+out('M30 59v.1',8)},Celebrating:{eyes:'happy',fy:-3,wl:'up',wr:'up',open:true,extra:star(166,34,12)+star(34,36,10)}};
const svg=(i,px=200,vb='0 0 200 200')=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${px}" height="${px*(vb.split(' ')[3]/vb.split(' ')[2])}" style="overflow:visible">${i}</svg>`;
const V={'1 · Dome':{},'2 · Heart face':{cap:'heart',tuft:true},'3 · Plover band':{cap:'arch',band:true},'4 · Round':{shape:'blob',tuft:true}};
module.exports={bird,svg,M,V};
if(require.main===module){const fs=require('fs');const page=(cols,h)=>fs.writeFileSync('b.html',`<meta charset=utf-8><style>body{margin:0;background:#e6e4de;font-family:Segoe UI;color:#2f4236}#x{padding:24px;display:inline-grid;gap:14px;grid-template-columns:${cols}}figure{margin:0;background:#f3eee1;border-radius:16px;padding:18px 8px;text-align:center}b{font-size:18px}figure b{display:block}</style><div id=x>${h}</div>`);const fig=(t,h,bg)=>`<figure ${bg?`style="background:${bg}"`:''}>${h}<b>${t}</b></figure>`;
 const o=require('./bird.cjs');const I=x=>`<img width=230 src="data:image/svg+xml;base64,${Buffer.from(x.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" ')).toString('base64')}">`;
 const k=process.argv[2];
 if(k==='v')page('repeat(5,255px)',fig('Before: pencil Dome',I(o.svg(o.V.dome,230)))+Object.keys(V).map(t=>fig(t,svg(bird(V[t]),230))).join('')+[['Sand','#E6BE85','#f3eee1'],['Amber','#E9AE4C','#f3eee1'],['Sage','#9DBBA6','#f3eee1'],['Sand on dark','#E6BE85','#243329'],['Sage on white','#9DBBA6','#fff']].map(([t,c,bg])=>fig(bg==='#243329'?`<span style="color:#f3eee1">${t}</span>`:t,svg(bird({color:c}),190),bg)).join(''));
 else page('repeat(6,200px)',['1 · Dome','2 · Heart face'].map(t=>Object.keys(M).map(a=>fig(a,svg(bird(V[t],M[a]),176))).join('')).join(''));}
