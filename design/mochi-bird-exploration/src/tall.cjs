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
const leaf0=cat([[65,106],[53,114],[46,127],[47,142],[56,155],[66,145],[71,130],[71,114]],true);
const mir=p=>p.map(([x,y])=>[200-x,y]);
function bird({w,col=INK,brush,shift,hx:rx=52,hh:ry=44,hy=74,ck=.14,fy=0,e=[4.4,6.6],gap=23,bw=1,bh=1,ey=0}){
 const leaf=leaf0.map(([x,y])=>[100+(x-100)*bw,167+(y-167)*bh]);
 const hd=ring(100,hy,rx,ry,t=>1+ck*bump(t,28,32)+ck*bump(t,152,32)),bd=ring(100,167-37*bh,45*bw,37*bh);
 const F=(p,f)=>`<path d="${poly(p)}" fill="${f}"/>`,sh=s=>shift?`<g transform="translate(${shift})">${s}</g>`:s;
 const strokeOpen=(p,m,part)=>line(p,q=>m*taper(q.t),col,false,part);
 const feet=[84,116].map(x=>{const s=x<100?1:-1;const W=(m)=>q=>brush?m*(1-q.t*.75):w({...q,nx:0,ny:.2,part:'foot'})*.9;return[[[x,160],[x,174]],[[x,173],[x-s*9,180]],[[x,173],[x-s,182]],[[x,173],[x+s*7,179]]].map(p=>line(cat(p,false),W(4.2),col,false)).join('')}).join('');
 let o=feet+F(bd,'#FAF6EC');
 o+=brush?strokeOpen(bd.slice(6,78),6.2):line(bd,w,col,true,'body');
 for(const p of[leaf,mir(leaf)])o+=F(p,'#FAF6EC')+sh(F(p,'#D9CFB4'))+(brush?strokeOpen([...p.slice(8),...p.slice(0,4)].slice(0,62),5.2)+strokeOpen(p.slice(58,110),3):line(p,w,col,true,p===leaf?'wingL':'wingR'));
 o+=F(hd,'#FAF6EC')+`<clipPath id="k"><path d="${poly(hd)}"/></clipPath>`+sh(`<g ${shift?'':'clip-path="url(#k)"'}>${shift?`<path d="${poly(ring(100,74,52,44,t=>1+.14*bump(t,28,32)+.14*bump(t,152,32)).filter(q=>q[1]<68-9*Math.max(0,1-Math.abs(q[0]-100)/50)))}" fill="#D9CFB4"/>`:`<path transform="translate(0 ${hy+fy-74})" d="M0 -40H200V70C160 72 128 58 100 58C72 58 40 72 0 70Z" fill="#D9CFB4"/>`}</g>`);
 if(brush){const r=[...hd.slice(68),...hd.slice(0,14)];o+=strokeOpen(r,6.6)+strokeOpen(hd.slice(10,72),3.4)}else o+=line(hd,w,col,true,'head');
 const Y=hy+14+fy;for(const q of[-1,1])o+=`<ellipse cx="${100+q*gap}" cy="${Y+ey}" rx="${e[0]}" ry="${e[1]}" fill="${col}"/><ellipse cx="${100+q*(gap+8)}" cy="${Y+14}" rx="6.5" ry="3.8" fill="#EBC7B4"/>`;
 const bk=cat([[95,91],[100,89],[105,91],[104,98],[100,103],[96,98]].map(([x,y])=>[x,y+Y-88]),true);
 o+=F(bk,'#E3B55B')+line(bk,q=>brush?2.2*(.5+.5*Math.abs(q.ny)):2,col);
 return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="12 8 176 178" width="520" height="526">${o}</svg>`).toString('base64');}
const lit=q=>q.nx*.6+q.ny*.8;
const inner=q=>(q.part==='head'&&q.y>104&&q.x>66&&q.x<134)||(q.part==='wingL'&&q.nx>.1)||(q.part==='wingR'&&q.nx<-.1);
const L={V4:{brush:true},V7:{w:q=>q.part==='foot'?3:3.6+1.5*Math.sin(q.t*6.2832*2+1+q.part.length)+.7*Math.sin(q.t*6.2832*(q.part[0]==='w'?1:5))}};
const E=[['1 · Tiny',[2.8,4]],['2 · Small',[3.6,5.3]],['3 · Now',[4.4,6.6]],['4 · Large',[5.8,8.6]],['5 · Huge',[7.4,10.6]]];
const P=[['H1 · Now','',{}],['H2 · Small head','',{hx:43,hh:37,hy:81,gap:19}],['H3 · Big head','',{hx:60,hh:51,hy:67,gap:26}],['H4 · Wide','',{hx:62,hh:42,hy:76,gap:28}],['H5 · Tall','',{hx:47,hh:53,hy:65,gap:21,fy:6}],['H6 · Low face','big forehead',{fy:7}],['H7 · High face','small forehead',{fy:-9}],['H8 · Baby','big head, small body',{hx:57,hh:49,hy:84,gap:26,bw:.8,bh:.74,e:[4.8,7]}],['H9 · Chubby','small head, wide body',{hx:46,hh:39,hy:82,gap:20,bw:1.18,bh:1}],['H10 · Straight sides','less cheek',{ck:0,hx:55}]];
const T=[['2 · Small','for comparison',5.3],['T1','a little taller',6.6],['T2','taller',8],['T3','much taller',9.6],['T4','tallest',11.5]],U=[['2 · Small','for comparison',0,5.3],['U1','a little higher',-4,5.3],['U2','higher',-8,5.3],['U3','taller and a little higher',-4,8],['U4','taller and higher',-8,8]];
const im=(o,w)=>`<img width=${w} src="data:image/svg+xml;base64,${bird(o)}">`,f=(n,d,o)=>`<figure>${im(o,200)}<b>${n}</b><small>${d||'&nbsp;'}</small></figure>`,hh=t=>`<h2>${t}</h2>`;
fs.writeFileSync('b.html',`<meta charset=utf-8><style>body{margin:0;background:#e9e4d6;font-family:Segoe UI;color:#2f4236}#x{padding:22px;display:inline-grid;gap:12px;grid-template-columns:repeat(5,236px)}h2{grid-column:1/-1;margin:4px 0 -4px}figure{margin:0;background:#f3eee1;border-radius:16px;padding:12px 4px 10px;text-align:center}b{font-size:18px;display:block;margin-top:4px}small{font-size:14px}</style><div id=x>${hh('Taller eyes, V4 · Brush')+T.map(([n,d,h])=>f(n,d,{...L.V4,e:[3.6,h]})).join('')+hh('Taller eyes, V7 · Hand-drawn')+T.map(([n,d,h])=>f(n,d,{...L.V7,e:[3.6,h]})).join('')+hh('Eyes placed higher, V4 · Brush')+U.map(([n,d,y,h])=>f(n,d,{...L.V4,e:[3.6,h],ey:y})).join('')}</div>`);
