const fs=require('fs');const INK='#2F4236',BR='#6B5A3E';
const bump=(t,at,w)=>Math.exp(-((((t-at+540)%360-180)/w)**2));
const ring=(cx,cy,rx,ry,f=()=>1,N=160)=>Array.from({length:N},(_,i)=>{const t=i*360/N,a=t*Math.PI/180,m=f(t);return[cx+Math.cos(a)*rx*m,cy+Math.sin(a)*ry*m]});
const cat=(p,closed,k=14)=>{const N=p.length,g=i=>closed?p[(i+N)%N]:p[Math.max(0,Math.min(N-1,i))],o=[];for(let i=0;i<(closed?N:N-1);i++)for(let j=0;j<k;j++){const u=j/k,[a,b,c,d]=[g(i-1),g(i),g(i+1),g(i+2)];o.push([0,1].map(q=>.5*(2*b[q]+(c[q]-a[q])*u+(2*a[q]-5*b[q]+4*c[q]-d[q])*u*u+(3*b[q]-a[q]-3*c[q]+d[q])*u*u*u)))}if(!closed)o.push(p[N-1]);return o};
const poly=p=>'M'+p.map(q=>q.map(v=>v.toFixed(2)).join(' ')).join('L')+'Z';
// a solid outline whose width changes along the path; w gets position, outward normal and progress
function line(p,w,col,closed=true,part=''){const N=p.length,cx=p.reduce((s,q)=>s+q[0],0)/N,cy=p.reduce((s,q)=>s+q[1],0)/N,A=[],B=[];
 p.forEach((q,i)=>{const a=closed?p[(i-1+N)%N]:p[Math.max(0,i-1)],b=closed?p[(i+1)%N]:p[Math.min(N-1,i+1)];let nx=b[1]-a[1],ny=a[0]-b[0];const l=Math.hypot(nx,ny)||1;nx/=l;ny/=l;if(closed&&nx*(q[0]-cx)+ny*(q[1]-cy)<0){nx=-nx;ny=-ny}
  const h=Math.max(0,w({x:q[0],y:q[1],nx,ny,t:i/(N-1),part}))/2;A.push([q[0]+nx*h,q[1]+ny*h]);B.push([q[0]-nx*h,q[1]-ny*h])});
 return closed?`<path d="${poly(A)}${poly(B)}" fill-rule="evenodd" fill="${col}"/>`:`<path d="${poly([...A,...B.reverse()])}" fill="${col}"/>`;}
const taper=(t,k=.6)=>Math.pow(Math.sin(Math.PI*Math.min(1,Math.max(0,t))),k);
const leaf=cat([[65,106],[53,114],[46,127],[47,142],[56,155],[66,145],[71,130],[71,114]],true);
const mir=p=>p.map(([x,y])=>[200-x,y]);
function bird({w,col=INK,brush,shift}){
 const hd=ring(100,74,52,44,t=>1+.14*bump(t,28,32)+.14*bump(t,152,32)),bd=ring(100,130,45,37);
 const F=(p,f)=>`<path d="${poly(p)}" fill="${f}"/>`,sh=s=>shift?`<g transform="translate(${shift})">${s}</g>`:s;
 const strokeOpen=(p,m,part)=>line(p,q=>m*taper(q.t),col,false,part);
 const feet=[84,116].map(x=>{const s=x<100?1:-1;const W=(m)=>q=>brush?m*(1-q.t*.75):w({...q,nx:0,ny:.2,part:'foot'})*.9;return[[[x,160],[x,174]],[[x,173],[x-s*9,180]],[[x,173],[x-s,182]],[[x,173],[x+s*7,179]]].map(p=>line(cat(p,false),W(4.2),col,false)).join('')}).join('');
 let o=feet+F(bd,'#FAF6EC');
 o+=brush?strokeOpen(bd.slice(6,78),6.2):line(bd,w,col,true,'body');
 for(const p of[leaf,mir(leaf)])o+=F(p,'#FAF6EC')+sh(F(p,'#D9CFB4'))+(brush?strokeOpen([...p.slice(8),...p.slice(0,4)].slice(0,62),5.2)+strokeOpen(p.slice(58,110),3):line(p,w,col,true,p===leaf?'wingL':'wingR'));
 o+=F(hd,'#FAF6EC')+`<clipPath id="k"><path d="${poly(hd)}"/></clipPath>`+sh(`<g ${shift?'':'clip-path="url(#k)"'}>${shift?`<path d="${poly(ring(100,74,52,44,t=>1+.14*bump(t,28,32)+.14*bump(t,152,32)).filter(q=>q[1]<68-9*Math.max(0,1-Math.abs(q[0]-100)/50)))}" fill="#D9CFB4"/>`:'<path d="M0 0H200V70C160 72 128 58 100 58C72 58 40 72 0 70Z" fill="#D9CFB4"/>'}</g>`);
 if(brush){const r=[...hd.slice(68),...hd.slice(0,14)];o+=strokeOpen(r,6.6)+strokeOpen(hd.slice(10,72),3.4)}else o+=line(hd,w,col,true,'head');
 for(const x of[77,123])o+=`<ellipse cx="${x}" cy="88" rx="4.4" ry="6.6" fill="${col}"/><ellipse cx="${x<100?x-8:x+8}" cy="102" rx="6.5" ry="3.8" fill="#EBC7B4"/>`;
 const bk=cat([[95,91],[100,89],[105,91],[104,98],[100,103],[96,98]],true);
 o+=F(bk,'#E3B55B')+line(bk,q=>Math.min(3,w?w({...q,part:'beak'})*.6:2.2*(.5+.5*Math.abs(q.ny))),col);
 return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="18 20 164 166" width="520" height="526">${o}</svg>`).toString('base64');}
const lit=q=>q.nx*.6+q.ny*.8;
const inner=q=>(q.part==='head'&&q.y>104&&q.x>66&&q.x<134)||(q.part==='wingL'&&q.nx>.1)||(q.part==='wingR'&&q.nx<-.1);
const V=[['Before','one width',{w:()=>3.6}],
['V1 · Heavy below','thin on top, thick below',{w:q=>1.2+2.5*(1+q.ny)}],
['V2 · Light side','thick where the shadow falls',{w:q=>1+2.6*(1+lit(q))}],
['V3 · Outside thick','bold shape, fine details',{w:q=>{const s=v=>1/(1+Math.exp(-v)),k=q.part==='head'?s((q.y-108)/2):q.part==='wingL'?s(q.nx*6):q.part==='wingR'?s(-q.nx*6):q.part==='body'?0:1;return 5-3*k}}],
['V4 · Brush','strokes swell, then fade',{brush:true}],
['V5 · Open','the line disappears in the light',{w:q=>q.part==='foot'?2.8:Math.max(0,3.6*(lit(q)+.72))}],
['V6 · Pen nib','changes with direction',{w:q=>1.1+5*Math.abs(q.nx*.64+q.ny*.77)**1.3}],
['V7 · Hand-drawn','uneven, like a soft marker',{w:q=>q.part==='foot'||q.part==='beak'?3:3.6+1.5*Math.sin(q.t*6.2832*2+1+q.part.length)+.7*Math.sin(q.t*6.2832*(q.part[0]==='w'?1:5))}],
['V2 in soft brown','',{w:q=>1+2.6*(1+lit(q)),col:BR}],['V4 in soft brown','',{brush:true,col:BR}],['V5 in soft brown','',{w:q=>q.part==='foot'?2.8:Math.max(0,3.6*(lit(q)+.72)),col:BR}],['V4 + loose colour','colour slips past the lines',{brush:true,col:BR,shift:'3 3'}]];
fs.writeFileSync('b.html',`<meta charset=utf-8><style>body{margin:0;background:#e9e4d6;font-family:Segoe UI;color:#2f4236}#x{padding:24px;display:inline-grid;gap:14px;grid-template-columns:repeat(4,290px)}figure{margin:0;background:#f3eee1;border-radius:16px;padding:16px 6px;text-align:center}b{font-size:20px;display:block;margin-top:6px}small{font-size:15px}</style><div id=x>${V.map(([n,d,o])=>`<figure><img width=250 src="data:image/svg+xml;base64,${bird(o)}"><b>${n}</b><small>${d}</small></figure>`).join('')}</div>`);
