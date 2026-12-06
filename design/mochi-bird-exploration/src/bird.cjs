const make=require('../../sketched-bird-exploration/src/zf_stroke_base_v2.cjs');
let H;make({graph:'#34322F',pencil(p,o,h){H=h;return h.basePencil(p,o)}}).draw('idle','x');
const INK='#34322F',WHITE='#FFFDF8',SAND='#DDBB8B',CORAL='#E8795A',BEAK='#D98A52';
let sd=1;
const L=(pts,w=2.2,o={})=>`<g filter="url(#grain)">${H.basePencil(pts,{w:w*.86,passes:4,jit:1.2,wob:.7,alpha:.8,seed:sd+=17,...o})}</g>`;
const thin=(pts,o={})=>L(pts,1.1,{passes:2,alpha:.45,jit:1.6,...o});
const tick=(x,y,dx,dy,w=1.2,o={})=>L([[x,y],[x+dx*.5+.6,y+dy*.5],[x+dx,y+dy]],w,{passes:1,jit:.2,wob:.2,n:8,alpha:.6,...o});
const closed=(pts,n=60)=>'M'+H.sample([...pts,pts[0]],n).map(p=>p.map(v=>v.toFixed(1)).join(' ')).join('L')+'Z';
const fill=(pts,c=WHITE,o=1)=>`<path d="${closed(pts)}" fill="${c}" opacity="${o}"/>`;
const arc=(cx,cy,rx,ry,a,b,n=14)=>Array.from({length:n+1},(_,i)=>{const t=(a+(b-a)*i/n)*Math.PI/180;return[cx+Math.cos(t)*rx,cy+Math.sin(t)*ry]});
const mir=(pts,s)=>pts.map(([x,y])=>[100+s*(x-100),y]);
const wash=(pts,c=SAND,o=.35)=>`<path d="${closed(pts)}" fill="${c}" opacity="${o}" filter="url(#wash)"/>`;
// two dense wiggles of graphite, like the dark pencil ovals in the notebook
function eye(x,y,k,s=1){
 if(k==='sleep')return L([[x-5*s,y],[x,y+3.4*s],[x+5*s,y]],2.3,{jit:.3});
 if(k==='happy')return L([[x-5*s,y+2],[x,y-3.6*s],[x+5*s,y+2]],2.4,{jit:.3});
 const rx=(k==='wide'?4:3.1)*s,ry=(k==='wide'?6:5)*s;
 return `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${INK}"/>`+L(arc(x,y,rx,ry,-100,270),.9,{jit:.4,passes:2})+`<ellipse cx="${x+rx*.15}" cy="${y-ry*.42}" rx="${rx*.36}" ry="${ry*.26}" fill="#fff"/>`+(k==='squint'?`<rect x="${x-6*s}" y="${y-7*s}" width="${12*s}" height="${6.4*s}" fill="${WHITE}"/>`+L([[x-5.5*s,y+.3*s],[x,y-1.4*s],[x+5.5*s,y+.3*s]],2,{jit:.2}):'');
}
function beak(x,y,k,s=1){const e={jit:.25,wob:.1,passes:2,tin:.05,tout:.08};
 return `<path d="M${x-4.8*s} ${y-3*s}Q${x-3*s} ${y-7*s} ${x} ${y-7*s}Q${x+3*s} ${y-7*s} ${x+4.8*s} ${y-3*s}Q${x+3*s} ${y+4*s} ${x+.3} ${y+(k==='open'?6:8.5)*s}Q${x-3*s} ${y+4*s} ${x-4.8*s} ${y-3*s}Z" fill="${BEAK}" opacity=".75"/>`+L([[x-4.8*s,y-2.6*s],[x-3*s,y-6*s],[x,y-7*s],[x+3*s,y-6*s],[x+4.8*s,y-2.6*s]],1.3*s,e)+L([[x+4.8*s,y-3*s],[x+3.2*s,y+3*s],[x+.3,y+8.5*s]],1.7*s,e)+L([[x-4.8*s,y-3*s],[x-3*s,y+3*s],[x+.3,y+8.5*s]],1.2*s,e)+(k==='open'?`<ellipse cx="${x}" cy="${y+10*s}" rx="${2.6*s}" ry="${3*s}" fill="${CORAL}" opacity=".8"/>`:'');}
const foot=(x,y,s)=>L([[x+s,y-16],[x,y-8],[x-s*1,y-1]],2.2,{jit:.4})+L([[x-s,y-1],[x-s*9,y+6]],1.9,{jit:.5})+L([[x-s,y-1],[x-s*3,y+7.5]],2.1,{jit:.5})+L([[x-s,y-1],[x+s*4.5,y+5]],2,{jit:.5});
const blush=(x,y,s=1)=>`<ellipse cx="${x}" cy="${y}" rx="${6*s}" ry="${3.6*s}" fill="${CORAL}" opacity=".28" filter="url(#wash)"/>`+[-2.6,0,2.6].map(d=>tick(x+d*s+1,y-2,-2.4,4.5,1.3,{color:CORAL,alpha:.7})).join('');
function wingDown(s,d={}){const{sx=64,sy=82,out=49,tx=66,ty=151}=d;
 const outer=mir([[sx+6,sy-3],[sx-6,sy+5],[out,sy+26],[out+4,sy+46],[tx-2,ty]],s),inner=mir([[sx+9,sy+9],[sx+10,sy+30],[sx+6,sy+52],[tx,ty]],s);
 const sh=[...outer,...inner.slice().reverse().slice(1)];
 return fill(sh)+wash(sh)+L(outer,2.5)+L(inner,2.1)+thin(mir([[sx+1,sy+6],[sx-8,sy+28],[sx-5,sy+50]],s))+thin(mir([[sx+5,sy+10],[sx+3,sy+34],[tx-3,ty-12]],s))+thin(mir([[sx-9,sy+8],[out-6,sy+30],[out+1,sy+54]],s),{alpha:.28});}
function wingUp(s,d={}){const{lift=0}=d;const sh=mir([[66,92],[52,82],[34,58+lift],[25,36+lift],[33,34+lift],[40,41+lift],[43,52+lift],[52,60+lift],[58,74],[68,84],[72,104]],s);
 const p=mir([[70,108],[54,98],[38,84],[27,66+lift],[21,46+lift],[23,35+lift],[31,33+lift],[40,44+lift],[54,62],[66,78]],s);
 return fill(p)+wash(p)+L(p.slice(0,3),2)+L(p.slice(4),2.4)+L(mir([[21,46+lift],[17,58+lift],[26,66+lift]],s),2)+L(mir([[26,66+lift],[26,77],[37,82]],s),2)+L(mir([[37,82],[41,92],[53,96]],s),2)+thin(mir([[31,50+lift],[42,66],[54,76]],s))+thin(mir([[35,64+lift],[46,78],[58,86]],s));}
function bird(p={}){
 sd=p.seed||1;const{hx=100,hy=62,hr=45,hry=44,by=122,brx=42,bry=46,face=18,eyeGap=16,eyes='open',bk='',tilt=0,wl='down',wr='down',ruff,cap,collar,feet=true,es=1,bs=1,drop=0,wing={},puff,tuft,fx=0,noHead}=p;
 let o='';
 if(feet)o+=foot(84,by+bry+10,1)+foot(116,by+bry+10,-1);
 const pear=(a)=>a.map(([x,y])=>[100+(x-100)*(1+.16*Math.max(0,Math.sin((y-by)/bry*2.4))),y]);const body=pear(arc(100,by,brx,bry,-90,250,20));
 if(wl==='up')o+=wingUp(1,p.up);if(wr==='up')o+=wingUp(-1,p.up);
 o+=fill(body);
 if(puff){o+=`<path d="${closed(arc(100,by,brx,bry,30,150,12).concat([[70,by+bry*.5],[130,by+bry*.5]]))}" fill="${SAND}" opacity=".22" filter="url(#wash)"/>`;for(let a=-25;a<=205;a+=5){const t=a*Math.PI/180,j=(a*37%11)/11,c=Math.cos(t),q=Math.sin(t),k=c<0?-1:1;for(const m of[0,-5])o+=L([[100+c*(brx-4+m)-k*2,by+q*(bry-4+m)-4],[100+c*(brx+m),by+q*(bry+m)],[100+c*(brx+2+j*4+m)-k*2,by+q*(bry+2+j*3+m)+3]],m?1.1:1.9,{passes:m?1:2,jit:.6,wob:.2,n:8,tout:.6,alpha:m?.35:.8})}
for(const[x,y]of[[82,130],[96,140],[112,134],[104,122],[88,148],[120,146]])o+=tick(x,y,3,6)}
 else o+=L(pear(arc(100,by,brx,bry,wr==='up'?-40:22,95)),2.4)+L(pear(arc(100,by,brx,bry,wl==='up'?220:158,80)),2.8)+thin(arc(100,by-1,brx-3,bry-3,165,60),{alpha:.35})+thin(arc(100,by,brx-12,bry-14,130,60),{alpha:.2})+[[92,by+26],[103,by+30],[112,by+24]].map(([x,y])=>tick(x,y,2.5,5,1,{alpha:.3})).join('');
 if(collar){const c=arc(100,hy+6,hr*.78,46,20,160,12),d=arc(100,hy+15,hr*.78,50,160,20,12);o+=`<path d="${closed([...c,...d])}" fill="${INK}" opacity=".8" filter="url(#hatch)"/>`+L(c,2)+L(d,2);}
 if(wl==='down')o+=wingDown(1,wing);if(wr==='down')o+=wingDown(-1,wing);
 // head
 let h='';const hd=arc(hx,hy,hr,hry,-90,250,24);
 if(!noHead){h+=fill(hd);
 if(cap!=='none'){const c=[...arc(hx,hy,hr-1,hry-1,188,352,14),[hx+hr*.55,hy-hry*.12],[hx,hy-hry*.34],[hx-hr*.55,hy-hry*.12]];h+=wash(c,SAND,.42)}
 if(cap==='plover'){h+=`<path d="${closed([...[hx-hr*.72,hy-hry*.3],[hx-hr*.35,hy-hry*.5],[hx,hy-hry*.56],[hx+hr*.35,hy-hry*.5],[hx+hr*.72,hy-hry*.3],[hx+hr*.35,hy-hry*.26],[hx,hy-hry*.33],[hx-hr*.35,hy-hry*.26]])}" fill="${INK}" opacity=".78" filter="url(#hatch)"/>`;
   for(const s of[-1,1])for(let k=0;k<4;k++)h+=L([[hx+s*(eyeGap+5),hy+face-2+k*1.5],[hx+s*(eyeGap+14),hy+face-5+k*2.4],[hx+s*(hr-4),hy+face-6+k*3]],2.2,{alpha:.6})}
 else if(cap!=='none')h+=thin([[hx-hr*.82,hy+hry*.12],[hx-hr*.45,hy-hry*.16],[hx,hy-hry*.24],[hx+hr*.5,hy-hry*.12],[hx+hr*.84,hy+hry*.2]],{alpha:.55})+thin([[hx-hr*.5,hy-hry*.62],[hx,hy-hry*.74],[hx+hr*.45,hy-hry*.56],[hx+hr*.72,hy-hry*.25]],{alpha:.4});
 h+=L(arc(hx,hy,hr,hry,150,285),3)+L(arc(hx,hy,hr,hry,255,395),2.6)+L(arc(hx,hy,hr-2,hry-1,185,300),1.6,{alpha:.6})+thin(arc(hx-2,hy-1,hr+2,hry+2,170,330),{alpha:.35});
 if(ruff){for(let i=0;i<9;i++){const t=(150-i*15)*Math.PI/180,x=hx+Math.cos(t)*hr*.82,y=hy+Math.sin(t)*hry*.98;h+=tick(x,y,(i-4)*.7-2.6,5.5+(i%3),1.6,{alpha:.75})}h+=L(arc(hx,hy,hr,hry,160,128),2)+L(arc(hx,hy,hr,hry,22,52),2)}
 else h+=L(arc(hx,hy,hr,hry,160,90),2.1)+L(arc(hx,hy,hr,hry,95,28),1.7)+thin(arc(hx,hy+3,hr-6,hry,140,50));}
 if(tuft)h+=L([[hx,hy-hry+1],[hx+1,hy-hry-8],[hx+7,hy-hry-11]],1.8)+L([[hx-2,hy-hry+1],[hx-4,hy-hry-7],[hx-9,hy-hry-8]],1.6);
 const X=hx+fx,Y=hy+face;h+=eye(X-eyeGap,Y,eyes,es)+eye(X+eyeGap,Y,eyes,es)+beak(X+.5,Y+7,bk,bs);
 h+=blush(X-eyeGap-6*es,Y+10*es,es)+blush(X+eyeGap+6*es,Y+10*es,es);
 o+=`<g transform="translate(0 ${drop}) rotate(${tilt} ${hx} ${hy+hry*.8})">${h}</g>`;
 return o+(p.extra||'');
}
// three-quarter bird looking down, after the bottom-left sketch
function shy(){sd=9;let o=foot(74,167,1)+foot(112,169,-1);
 const tail=(a)=>fill(a)+L(a,1.8)+L([a[a.length-1],a[0]],1.6);
 o+=tail([[146,128],[156,112],[170,96],[172,102],[160,118],[148,134]])+tail([[148,132],[164,116],[184,104],[186,110],[170,124],[150,138]]);
 const b=arc(100,124,46,40,-90,250,20);o+=fill(b)+L(arc(100,124,46,40,200,95),2.5)+L(arc(100,124,46,40,110,10),2.3)+thin(arc(98,120,38,34,170,60))+thin(arc(96,112,28,28,150,50));
 o+=L([[57,108],[55,126],[63,143]],2.4)+L([[64,110],[63,128],[70,146]],2.2)+thin([[60,110],[58,126],[66,144]]);
 const w=[[112,72],[130,70],[146,86],[153,112],[154,136],[136,132],[118,118],[110,100]];o+=fill(w)+wash(w)+L([[112,72],[130,69],[146,86],[153,112],[154,138]],2.6)+L([[154,138],[136,133],[120,121],[110,106]],2.6)+L([[148,94],[153,116],[154,138]],2.2)+thin([[122,78],[138,92],[144,124]])+thin([[118,86],[130,102],[138,128]])+thin([[126,74],[142,88],[150,116]]);
 const hd=arc(84,66,45,46,-90,250,24);o+=`<g transform="rotate(-6 84 66)">`+fill(hd)+wash([...arc(84,66,44,45,190,355,14),[108,60],[84,52],[58,62]],SAND,.42)+L(arc(84,66,45,46,140,290),3)+L(arc(84,66,45,46,265,392),2.8)+L(arc(84,66,43,44,200,300),1.6,{alpha:.6})+L(arc(84,66,45,46,165,60),2.5)+L(arc(84,66,45,46,75,25),1.8,{alpha:.6})+thin([[46,72],[64,60],[86,58],[108,66]],{alpha:.5})+eye(58,90,'open')+eye(92,91,'open')+beak(73,97,'')+blush(101,103)+'</g>';return o;}
// head and toes over an edge at y=150
function peek(p={}){sd=3;const keep=bird({...p,feet:false,wl:'none',wr:'none',brx:38,bry:30,by:122,seed:3});
 const grip=(x)=>[-7,0,7].map(d=>`<ellipse cx="${x+d}" cy="152" rx="4" ry="5.5" fill="${WHITE}"/>`+L(arc(x+d,151,3.8,6,180,0),1.7,{jit:.3,passes:2})).join('');
 return `<clipPath id="edge"><rect x="-20" y="-20" width="240" height="171"/></clipPath><g clip-path="url(#edge)">${bird({...p,feet:false,wing:{sx:62,sy:88,out:46,tx:60,ty:160},seed:3})}</g>`+'GRIP'.replace('GRIP',grip(66)+grip(134));}
const defs=`<defs><filter id="wash" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="5"/><feGaussianBlur stdDeviation="1.3"/></filter><filter id="hatch" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".5 .09" numOctaves="2" seed="2" result="n"/><feColorMatrix in="n" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -2.6 0 0 0 2.2" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in" result="c"/><feTurbulence type="fractalNoise" baseFrequency=".08" seed="3"/><feDisplacementMap in="c" scale="3"/></filter><filter id="rough" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="2" result="n"/><feColorMatrix in="n" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -2 0 0 0 1.9" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter><filter id="grain" filterUnits="userSpaceOnUse" x="-30" y="-40" width="260" height="280"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="5" result="n"/><feColorMatrix in="n" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -2.3 0 0 0 1.85" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter></defs>`;
const svg=(inner,px=200,vb='0 0 200 200',bg='')=>`<svg viewBox="${vb}" width="${px}" height="${px*(vb.split(' ')[3]/vb.split(' ')[2])}" style="overflow:visible">${defs}${inner}</svg>`;
const ruffP={hy:62,hr:43,hry:38,by:124,brx:45,bry:47,face:6,eyeGap:17,ruff:true,cap:'soft',wing:{sx:60,sy:92,out:40,tx:60,ty:154}};
const V={}; Object.assign(V,{
 dome:bird({}),
 ruff:bird(ruffP),
 shy:shy(),
 ball:bird({hx:100,hy:104,hr:62,hry:62,by:118,brx:50,bry:44,face:10,eyeGap:21,es:1.25,bs:1.2,wl:'none',wr:'none',seed:4})+'',
 plover:bird({cap:'plover',collar:true,face:18,by:124,seed:6}),
 peek:peek({eyes:'open'})+L([[-10,152],[60,151],[140,153],[210,151]],2.4),
});
// wings for the ball sit on top of it
sd=50;V.ball+=[1,-1].map(s=>{const o=mir([[42,110],[35,124],[37,142],[51,154]],s),i=mir([[42,110],[53,120],[57,138],[51,154]],s);const sh=[...o,...i.slice().reverse().slice(1)];return fill(sh)+wash(sh)+L(o,2.5)+L(i,2.2)+thin(mir([[45,120],[45,132],[50,146]],s))}).join('');
module.exports={V,bird,peek,shy,svg,defs,ruffP,L,tick,INK,CORAL};
