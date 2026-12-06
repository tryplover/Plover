const make=require('../../sketched-bird-exploration/src/zf_stroke_base_v2.cjs');
const softMod=require('../../sketched-bird-exploration/src/zf_stroke_soft6b_v2.cjs');
let H;make({pencil(p,o,h){H=h;return h.basePencil(p,o)}}).draw('idle','x');
const INK='#262422',WHITE='#FFFDF8',SAND='#DDBB8B',CORAL='#E8795A';let sd=1;
const raw=(p,w,o={})=>H.basePencil(p,{w,passes:2,jit:.7,wob:.5,alpha:.92,floor:.6,seed:sd+=17,tin:.12,tout:.2,color:INK,...o});
const L=(p,w=3.4,o)=>`<g filter="url(#s6)">${raw(p,w,o)}</g>`;
const closed=(p,n=70)=>'M'+H.sample([...p,p[0]],n).map(q=>q.map(v=>v.toFixed(1)).join(' ')).join('L')+'Z';
const fill=(p,c=WHITE,o=1)=>`<path d="${closed(p)}" fill="${c}" opacity="${o}"/>`;
const arc=(cx,cy,rx,ry,a,b,n=16)=>Array.from({length:n+1},(_,i)=>{const t=(a+(b-a)*i/n)*Math.PI/180;return[cx+Math.cos(t)*rx,cy+Math.sin(t)*ry]});
const mir=(p,s)=>p.map(([x,y])=>[100+s*(x-100),y]);
let cid=0;
// sand on the crown and a finger-rubbed graphite shadow low down, clipped to the shape
const shade=(p,o)=>{const id='k'+ ++cid,[,ys]=[0,p.map(q=>q[1])],[y0,y1]=[Math.min(...ys),Math.max(...ys)],h=y1-y0;return `<clipPath id="${id}"><path d="${closed(p)}"/></clipPath><g clip-path="url(#${id})">${o.sand?`<ellipse cx="${o.cx-14}" cy="${y0+h*.08}" rx="${o.r*.95}" ry="${h*.34}" fill="${SAND}" opacity="${o.sand+.1}" filter="url(#blur2)"/>`:''}${o.rub?`<g filter="url(#rub)"><path d="M${o.cx-o.r-12} ${y0+h*(o.from??.45)}Q${o.cx-4} ${y0+h*(o.dip??.98)} ${o.cx+o.r+12} ${y0+h*(o.from2??.62)}V${y1+16}H${o.cx-o.r-12}Z" fill="${INK}" opacity="${o.rub}"/></g>`:''}</g>`};
function eye(x,y,k,s){
 if(k==='sleep')return L([[x-7*s,y],[x,y+4.6*s],[x+7*s,y]],3.2,{jit:.2});
 if(k==='happy')return L([[x-7*s,y+3],[x,y-4.6*s],[x+7*s,y+3]],3.4,{jit:.2});
 const b=k==='wide'?1.18:1,rx=5.1*s*b,ry=6.3*s*b;
 return `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${INK}"/><circle cx="${x+rx*.3}" cy="${y-ry*.36}" r="${rx*.36}" fill="#FFFDF8"/><circle cx="${x-rx*.34}" cy="${y+ry*.42}" r="${rx*.18}" fill="#FFFDF8"/>`+(k==='lid'?`<path d="M${x-rx-2} ${y+ry*.3}Q${x} ${y-ry*.05} ${x+rx+2} ${y+ry*.3}V${y+ry+3}H${x-rx-2}Z" fill="${WHITE}"/>`+L([[x-rx-1,y+ry*.36],[x,y+ry*.04],[x+rx+1,y+ry*.36]],2.2,{jit:.2}):'');}
function beak(x,y,open){return `<path d="M${x-6} ${y-2}Q${x} ${y-7} ${x+6} ${y-2}Q${x+4} ${y+3} ${x} ${y+6.5}Q${x-4} ${y+3} ${x-6} ${y-2}Z" fill="#C98460"/>`+(open?`<ellipse cx="${x}" cy="${y+7.5}" rx="3.2" ry="3.6" fill="${CORAL}"/>`:'')+L([[x-6,y-2],[x,y-5.5],[x+6,y-2],[x+3,y+3.4],[x,y+6.5],[x-3.4,y+3],[x-6,y-2]],1.9,{jit:.2,wob:.1,tin:.02,tout:.02});}
const blush=(x,y)=>`<ellipse cx="${x}" cy="${y}" rx="8" ry="4.4" fill="${CORAL}" opacity=".2" filter="url(#blur)"/>`+[-3.4,0,3.4].map(d=>L([[x+d+1.4,y-2.4],[x+d-.8,y+2.6]],1.7,{color:CORAL,passes:1,n:6,jit:.1,wob:.1,alpha:.75})).join('');
const foot=(x,y,s)=>L([[x,y-14],[x,y]],2.6,{jit:.3,wob:.2})+L([[x,y],[x-s*7,y+3.5]],2.4,{jit:.2})+L([[x,y],[x-s*1,y+5]],2.4,{jit:.2})+L([[x,y],[x+s*5.5,y+3.5]],2.4,{jit:.2});
const ground=(y)=>L([[54,y+1],[90,y-.5],[148,y]],1.8,{alpha:.6});
// folded wing seen from the front: heavy top line, scalloped feather end, as on the soft 6B bird
function wing(s,[x,y,k=1]){const T=p=>mir(p.map(([a,b])=>[x+a*k,y+b*k]),s);
 const top=T([[13,-3],[3,0],[-5,11],[-8,25],[-5,36]]),e1=T([[-5,36],[0,43],[4,40]]),e2=T([[4,40],[9,47],[13,40]]),e3=T([[13,40],[17,44],[19,36]]),inn=T([[19,36],[19,24],[16,10],[13,-3]]);
 const all=[...top,...e1.slice(1),...e2.slice(1),...e3.slice(1),...inn.slice(1,-1)];
 return fill(all)+L(top,4)+[e1,e2,e3].map(e=>L(e,2.6,{tin:.05,tout:.08})).join('')+L(inn.slice(0,3),2,{alpha:.6})+L(T([[4,40],[2,30],[3,23]]),1.8,{alpha:.6,passes:1})+L(T([[13,40],[12,30],[11,24]]),1.8,{alpha:.6,passes:1});}
function wingUp(s,[x,y]){const T=p=>mir(p.map(([a,b])=>[x+a,y+b]),s);
 const lead=T([[14,2],[0,-12],[-14,-32],[-22,-46]]),f=[T([[-22,-46],[-31,-44],[-29,-33]]),T([[-29,-33],[-35,-26],[-28,-18]]),T([[-28,-18],[-31,-9],[-20,-4]]),T([[-20,-4],[-18,6],[-5,10]])],base=T([[-5,10],[10,20]]);
 const all=[...lead,...f.flatMap(q=>q.slice(1)),...base.slice(1)];
 return fill(all)+L(lead,4)+f.map(q=>L(q,2.9)).join('')+L(T([[-20,-28],[-8,-12]]),1.5,{alpha:.5,passes:1})+L(T([[-18,-14],[-5,-2]]),1.5,{alpha:.5,passes:1});}
const G={
 chick:{hy:76,hr:49,hry:46,by:128,brx:43,bry:35,face:13,gap:21,w:[50,104,.95],es:1.15,fy:174},
 ball:{ball:true,hy:104,hr:59,hry:57,face:2,gap:24,w:[38,106,1],es:1.3,fy:172},
 band:{hy:76,hr:49,hry:46,by:128,brx:43,bry:35,face:11,gap:21,w:[50,106,.95],es:1.15,fy:174,band:true},
};
function bird(kind='chick',m={}){sd=m.seed||3;const g=G[kind],X=100,{hy,hr,hry,face,gap,es}=g;let o='';
 if(m.feet!==false)o+=ground(g.fy+4)+foot(88,g.fy,1)+foot(112,g.fy,-1);
 for(const[s,v]of[[1,m.wl],[-1,m.wr]])if(v==='up')o+=wingUp(s,[g.ball?44:56,g.ball?98:112]);
 const wings=[[1,m.wl],[-1,m.wr]].filter(([,v])=>!v).map(([s])=>wing(s,g.w)).join('');
 const head=arc(X,hy,hr,hry,-90,252,26);
 const faceArt=()=>{const fx=m.fx||0,y=hy+face+(m.fy||0);return eye(X-gap+fx,y,m.eyes,es)+eye(X+gap+fx,y,m.eyes,es)+beak(X+fx,y+6,m.open)+blush(X-gap-9+fx,y+14)+blush(X+gap+9+fx,y+14)};
 const tuft=L([[X,hy-hry+2],[X-1,hy-hry-7],[X+5,hy-hry-13],[X+10,hy-hry-10]],3.4,{jit:.4})+L([[X-2,hy-hry+2],[X-6,hy-hry-6],[X-11,hy-hry-8]],2.2,{jit:.4});
 if(g.ball){o+=fill(head)+shade(head,{cx:X,r:hr,sand:.42,rub:.32,from:.68,from2:.55})+L(arc(X,hy,hr,hry,165,285),3.6)+L(arc(X,hy,hr,hry,265,395),4.6)+L(arc(X,hy,hr,hry,20,105),4)+L(arc(X,hy,hr,hry,85,185),3)+wings+`<g transform="rotate(${m.tilt||0} 100 ${hy+30})">${tuft+faceArt()}</g>`;}
 else{const body=arc(X,g.by,g.brx,g.bry,-90,252,22);o+=fill(body)+shade(body,{cx:X,r:g.brx,rub:.36,from:.6,from2:.45})+L(arc(X,g.by,g.brx,g.bry,-10,100),4.2)+L(arc(X,g.by,g.brx,g.bry,190,80),3.4);
  if(g.band){const c=arc(X,hy+12,36,42,12,168),d=arc(X,hy+22,37,44,168,12),b=[...c,...d];o+=`<path d="${closed(b)}" fill="${INK}" opacity=".86" filter="url(#s6)"/>`}
  o+=wings+`<g transform="translate(0 ${m.drop||0}) rotate(${m.tilt||0} 100 ${hy+36})">`+fill(head)+shade(head,{cx:X,r:hr,sand:.45,rub:.13,from:.85,from2:.72,dip:1.06})+tuft+L(arc(X,hy,hr,hry,160,285),3.6)+L(arc(X,hy,hr,hry,262,398),4.8)+L(arc(X,hy,hr,hry,170,122),2.8)+L(arc(X,hy,hr,hry,20,62),3)+L(arc(X,hy,hr,hry,112,72),1.6,{alpha:.4})+faceArt()+'</g>';}
 return o+(m.extra||'');}
const defs=`<defs><filter id="s6" filterUnits="userSpaceOnUse" x="-30" y="-40" width="260" height="280"><feGaussianBlur in="SourceGraphic" stdDeviation=".7" result="b"/><feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="2" seed="5" result="n"/><feColorMatrix in="n" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -0.7 1.25" result="m"/><feComposite in="b" in2="m" operator="in"/></filter><filter id="blur" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="4.5"/></filter><filter id="blur2" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="9"/></filter><filter id="rub" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur in="SourceGraphic" stdDeviation="7" result="b"/><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="8" result="n"/><feColorMatrix in="n" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -0.9 1.3" result="m"/><feComposite in="b" in2="m" operator="in"/></filter></defs>`;
const svg=(i,px=200,vb='0 0 200 200')=>`<svg viewBox="${vb}" width="${px}" height="${px*(vb.split(' ')[3]/vb.split(' ')[2])}" style="overflow:visible">${defs}${i}</svg>`;
// body cut at y=152 with wing tips over the edge
function peek(kind,m={}){const g=G[kind],cut=g.ball?140:140;const id='e'+ ++cid;return `<clipPath id="${id}"><rect x="-20" y="-30" width="240" height="${cut+30}"/></clipPath><g clip-path="url(#${id})">${bird(kind,{...m,feet:false,wl:'none',wr:'none',noWing:true})}</g>`+[1,-1].map(s=>wing(s,[g.ball?38:50,cut-38,.98])).join('');}
const z=L([[152,42],[166,40],[154,56],[169,54]],3.4,{n:60,jit:.2})+L([[174,22],[183,21],[175,31],[185,30]],2.6,{n:60,jit:.2});
const bang=L([[34,30],[37,54]],6,{jit:.2,tin:.05})+`<circle cx="38.5" cy="64" r="3.4" fill="${INK}"/>`;
const st=(x,y,r)=>L([[x,y-r],[x,y+r]],2.8,{jit:.1,color:'#C98F3A'})+L([[x-r,y],[x+r,y]],2.8,{jit:.1,color:'#C98F3A'});
const M={Idle:{eyes:'open'},Working:{eyes:'open',fx:-7,fy:5,tilt:-5},Focus:{eyes:'lid',fy:3},Break:{eyes:'sleep',drop:6,tilt:-9,fy:5,extra:z},Nudging:{eyes:'wide',fy:-5,tilt:8,wr:'up',open:true,extra:bang},Celebrating:{eyes:'happy',fy:-4,wl:'up',wr:'up',open:true,extra:st(160,28,9)+st(34,30,7)+st(182,120,5)}};
module.exports={bird,peek,svg,M,G,softMod};
if(require.main===module){const fs=require('fs');const page=(css,h)=>fs.writeFileSync('b.html',`<meta charset=utf-8><style>body{margin:0;background:#f3eee1;font-family:Segoe UI;color:#2f4236}#x{padding:24px;display:inline-grid;gap:14px;${css}}figure{margin:0;background:#faf6ec;border-radius:16px;padding:16px 8px;text-align:center}b{font-size:18px}</style><div id=x>${h}</div>`);const fig=(t,h)=>`<figure>${h}<br><b>${t}</b></figure>`;
 const V=require('./bird.cjs').V,old=require('./bird.cjs').svg;
 if(process.argv[2]==='v'){const img=x=>'data:image/svg+xml;base64,'+Buffer.from(x.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" ')).toString('base64');const I=x=>`<img width=230 src="${img(x)}">`;
 page('grid-template-columns:repeat(5,260px)',fig('Before: Dome',I(old(V.dome,230)))+fig('Soft 6B (reference)',I(`<svg viewBox="0 0 200 200" width="230" height="230">${softMod.draw('idle','q')}</svg>`))+fig('A · Chick',I(svg(bird('chick',M.Idle),230)))+fig('B · Round',I(svg(bird('ball',M.Idle),230)))+fig('C · Chick + plover band',I(svg(bird('band',M.Idle),230))));}
 else page('grid-template-columns:repeat(6,205px)',['chick','ball'].map(k=>Object.keys(M).map(n=>fig(n,svg(bird(k,M[n]),180))).join('')).join(''));}
