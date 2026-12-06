// The notebook Dome with no forehead lines, drawable in each of the earlier pencil styles.
const D='../../sketched-bird-exploration/src/',basePath=require.resolve(D+'zf_stroke_base_v2.cjs'),orig=require(basePath);
function style(name){let H,S={};
 if(name!=='pencil'){require.cache[basePath].exports=s=>{S=s;return{}};const f=require.resolve(D+`zf_stroke_${name}_v2.cjs`);delete require.cache[f];require(f);require.cache[basePath].exports=orig;}
 orig({...S,pencil(p,o,h){H=h;return h.basePencil(p,o)}}).draw('idle','x');H.ctx='draw';
 return{name,S,H,ink:S.graph||'#34322F',grain:(S.grain?S.grain('g',H):'<filter id="g"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="5" result="n"/><feColorMatrix in="n" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -1.7 0 0 0 1.75" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter>').replace(/<filter id="g"[^>]*>/,'<filter id="g" filterUnits="userSpaceOnUse" x="-40" y="-40" width="280" height="280">')};}
const WHITE='#FFFDF8',SAND='#D6C195',CORAL='#E8795A',BEAK='#E3B55B';
const arc=(cx,cy,rx,ry,a,b,n=16)=>Array.from({length:n+1},(_,i)=>{const t=(a+(b-a)*i/n)*Math.PI/180;return[cx+Math.cos(t)*rx,cy+Math.sin(t)*ry]});
const mir=(p,s)=>p.map(([x,y])=>[100+s*(x-100),y]);
function bird(c={},st=style('pencil')){
 const{S,H,ink}=st;let sd=c.seed||1,k=0;
 const pen=(p,o)=>S.pencil?S.pencil(p,o,H):H.basePencil(p,o);
 const L=(p,w=2.2,o={})=>`<g filter="url(#g)">${pen(p,{w,passes:3,jit:1,wob:.7,alpha:.82,seed:sd+=17,color:ink,n:40,...o})}</g>`;
 const tick=(x,y,dx,dy,w=1.2,o={})=>`<g filter="url(#g)">${H.basePencil([[x,y],[x+dx*.5+.5,y+dy*.5],[x+dx,y+dy]],{w,passes:1,jit:.2,wob:.2,n:8,alpha:.6,seed:sd+=7,color:ink,...o})}</g>`;
 const hatch=(g,o)=>`<g filter="url(#g)">${S.hatch?S.hatch(g,{seed:sd+=9,color:ink,...o},H):H.baseHatch(g,{seed:sd+=9,color:ink,...o})}</g>`;
 const cl=p=>'M'+H.sample([...p,p[0]],70).map(q=>q.map(v=>v.toFixed(1)).join(' ')).join('L')+'Z';
 const fill=p=>`<path d="${cl(p)}" fill="${WHITE}"/>`;
 const clip=(p,inner)=>{const id='c'+ ++k;return`<clipPath id="${id}"><path d="${cl(p)}"/></clipPath><g clip-path="url(#${id})">${inner}</g>`};
 const colour=st.name==='colour';
 const {hx=100,hy=64,hr=45,hry=44,by=124,brx=41,bry=44,face=19,gap=16,es=1,eyes='open',fx=0,tilt=0,drop=0,look=0,blush=1,wing={},tuft,scruff,liftFoot,hide,lean=0,crown='cap',beakK='drop',wl='down',wr='down',speck,ruff,band,tail,freckle,egg,hold,fg=12,step=0,wingR={},sit,rad,behind,front}=c;
 const eye=(x,y,s=1)=>{
  if(eyes==='closed')return L([[x-5.5*es,y],[x,y+3.6*es],[x+5.5*es,y]],2.2,{jit:.2,passes:2});
  if(Array.isArray(eyes)){const[k,rx,ry]=eyes;return k==='solid'?`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${ink}"/>`:L(arc(x,y,rx,ry,-100,290,18),1.7,{jit:.3,wob:.2,passes:2,tin:.03,tout:.03})}if(eyes==='dot')return`<circle cx="${x}" cy="${y}" r="${3.3*es}" fill="${ink}"/>`;if(eyes==='half')return`<path d="M${x-4.6} ${y-1}Q${x} ${y+11} ${x+4.6} ${y-1}Z" fill="${ink}"/>`+L([[x-6.5,y-.5],[x,y-2.4],[x+6.5,y-.5]],2,{jit:.2,passes:2});if(eyes==='big')return`<ellipse cx="${x}" cy="${y}" rx="5.6" ry="6.8" fill="${ink}"/><circle cx="${x+1.8}" cy="${y-2.4}" r="2.1" fill="#FAF6EC"/><circle cx="${x-1.8}" cy="${y+2.8}" r="1" fill="#FAF6EC"/>`;const rx=3.2*es,ry=5*es;return`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${ink}"/><ellipse cx="${x+rx*.2+look}" cy="${y-ry*.42}" rx="${rx*.36}" ry="${ry*.27}" fill="#fff"/>`};
 const beak=(x,y,s)=>beakK==='wide'?`<path d="M${x-8} ${y-2}Q${x} ${y-8} ${x+8} ${y-2}Q${x} ${y+7} ${x-8} ${y-2}Z" fill="${BEAK}" opacity=".85"/>`+L([[x-8,y-2],[x,y-5.6],[x+8,y-2]],1.5,{jit:.2})+L([[x-8,y-2],[x,y+3],[x+8,y-2]],1.7,{jit:.2}):beakK==='tiny'?`<path d="M${x-3.6} ${y-3}H${x+3.6}L${x} ${y+3}Z" fill="${BEAK}" stroke="${ink}" stroke-width="1.1" stroke-linejoin="round"/>`:`<path d="M${x-4.4*s} ${y-3*s}Q${x} ${y-9*s} ${x+4.4*s} ${y-3*s}Q${x+3*s} ${y+3*s} ${x} ${y+7.5*s}Q${x-3*s} ${y+3*s} ${x-4.4*s} ${y-3*s}Z" fill="${BEAK}" opacity=".8"/><g filter="url(#g)">${H.basePencil([[x-4.4*s,y-3*s],[x,y-6.5*s],[x+4.4*s,y-3*s],[x+2.6*s,y+3*s],[x,y+7.5*s],[x-2.8*s,y+2.6*s],[x-4.4*s,y-3*s]],{w:1.4,passes:2,jit:.25,wob:.1,tin:.02,tout:.02,color:ink,seed:sd+=5})}</g>`;
 const cheek=(x,y)=>`<ellipse cx="${x}" cy="${y}" rx="6.5" ry="3.8" fill="${CORAL}" opacity="${.24*blush}" filter="url(#b)"/>`+[-2.6,0,2.6].map(d=>tick(x+d+1,y-2,-2,4,1.3,{color:CORAL,alpha:Math.min(.9,.65*blush)})).join('');
 const foot=(x,y,s,up)=>up?L([[x,y-18],[x+s*2,y-9],[x-s*3,y-5]],2,{jit:.3})+L([[x-s*3,y-5],[x-s*8,y-3]],1.7,{jit:.2})+L([[x-s*3,y-5],[x-s*5,y]],1.7,{jit:.2}):L([[x,y-17],[x-s,y-1]],2,{jit:.3})+[[-9,5],[-2.5,7],[5,4.5]].map(([a,b])=>L([[x-s,y-1],[x+s*a,y+b]],1.9,{jit:.3})).join('');
 const body=arc(100,by,brx,bry,-90,252,24);let o='';
 if(!hide)o+=foot(100-fg,by+bry+10+step,1)+foot(100+fg,by+bry+10,-1,liftFoot);
 if(tail)for(const t of[[[132,140],[152,130],[172,114],[176,121],[158,140],[136,152]],[[134,146],[156,142],[178,132],[180,139],[160,152],[136,156]]])o+=fill(t)+L([...t,t[0]],2);
 const up=s=>{const P=mir([[70,112],[54,102],[38,88],[27,70],[21,50],[23,39],[31,37],[40,48],[54,66],[68,84]],s);return fill(P)+clip(P,`<rect width="200" height="200" fill="${SAND}" opacity=".34"/>`)+L(mir([[70,112],[54,103],[53,100]],s),2)+L(P.slice(4),2.5)+[[[21,50],[17,62],[26,70]],[[26,70],[26,81],[37,86]],[[37,86],[41,97],[54,102]]].map(q=>L(mir(q,s),2)).join('')+L(mir([[31,54],[42,70],[54,80]],s),1.1,{passes:1,alpha:.45})};if(wl==='up')o+=up(1);if(wr==='up')o+=up(-1);
 o+=fill(body);
 if(st.name==='soft6b')o+=clip(body,`<ellipse cx="100" cy="${by+bry*.95}" rx="${brx*1.1}" ry="${bry*.6}" fill="${ink}" opacity=".34" filter="url(#b2)"/>`);
 o+=clip(body,hatch(arc(100,by-4,brx-8,bry-8,40,140,8),{count:st.name==='fine'?18:9,len:st.name==='fine'?14:7,ang:-60,alpha:.4}));
 if(colour)o+=clip(body,hatch(arc(100,by-2,brx-8,bry-8,25,155,8),{count:16,len:13,ang:-58,alpha:.7,color:SAND,w:2}));
 o+=L(arc(100,by,brx,bry,-20,95),2.1)+L(arc(100,by,brx,bry,200,80),2.5);
 const w0={sx:100-brx*.82,sy:hy+hry*.5,out:100-brx*1.24,tx:100-brx*.8,ty:by+bry*.58,...wing};
 const drawWing=s=>{if(c.wf){const w=c.wf,m=p=>mir(p,s),P=m(w.p),lines=(w.lines||[]).map(q=>L(m(q),w.lw||1.6,{jit:.3,alpha:.75})).join('');
   return `<path d="${cl(P)}" fill="${WHITE}" stroke="${WHITE}" stroke-width="6"/>`+clip(P,`<rect x="-10" width="230" height="210" fill="${w.f||SAND}" opacity="${w.o??.8}"/>`+(w.tip?`<path d="${cl(m(w.tip))}" fill="${w.tc||ink}" opacity="${w.to??.6}" filter="url(#b)"/>`:''))+L(P.slice(0,Math.ceil(P.length/2)+1),2.6,{jit:.6,tin:.06,tout:.06})+L([...P.slice(Math.ceil(P.length/2)),P[0]],2.2,{jit:.5,tin:.06,tout:.06})+lines;}
 const w={...w0,...(s<0?wingR:{})},h=w.ty-w.sy,X=(a,f)=>[a,w.sy+h*f];
  const outer=mir([X(w.sx+5,-.02),X((w.sx+w.out)/2-1,.1),X(w.out,.42),X((w.out*2+w.tx)/3,.74),X(w.tx,1)],s),inner=mir([X(w.sx+9,.14),X(w.sx+8,.45),X((w.sx+6+w.tx)/2,.75),X(w.tx,1)],s),sh=[...outer,...inner.slice().reverse().slice(1)];
  return fill(sh)+clip(sh,`<rect width="200" height="200" fill="${SAND}" opacity="${st.name==='fine'?.12:st.name==='soft6b'?.18:.26}"/>`+(colour?hatch(inner,{count:14,len:15,ang:s>0?-125:-55,alpha:.75,color:SAND,w:2.2}):''))+L(outer,2.5)+L(inner,1.9)+(st.name==='scribble'?'':L(mir([X(w.sx+1,.24),X((w.sx+w.out)/2+1,.5),X((w.out+w.tx)/2+2,.76)],s),1.1,{passes:1,alpha:.42}));};
 if(speck)for(const[x,y]of[[84,118],[98,124],[113,118],[90,134],[106,137],[120,132],[98,148],[111,150]])o+=tick(x,y,3,5,2,{alpha:.65});
 if(band){const t=arc(100,hy+10,36,44,15,165),q=arc(100,hy+20,37,46,165,15);o+=clip(body,`<path d="${cl([...t,...q])}" fill="${ink}" opacity=".5" filter="url(#b)"/>`+Array.from({length:26},(_,i)=>{const[x,y]=arc(100,hy+9,36,45,160,20,25)[i];return tick(x,y,2.5,12,2.4,{alpha:.85})}).join(''))}
 if(wl==='down')o+=drawWing(1);if(wr==='down')o+=drawWing(-1);
 if(hold)o+=`<g transform="rotate(${hold} 100 142)"><path d="M62 139H124L134 142L124 145H62Z" fill="#E3D6B0"/>`+L([[62,138.5],[94,139],[124,138.5]],1.7)+L([[62,146],[94,145.5],[124,146]],1.7)+L([[124,138.5],[135,142],[124,146]],1.8,{jit:.2})+L([[62,138],[60,142],[62,146]],1.8,{jit:.2})+'</g>';
 if(sit)for(const q of[-1,1]){const x=100+q*brx*.5,y=by+bry-2,f=arc(x,y,8.5,6.5,-90,252,14);o+=fill(f)+`<path d="${cl(f)}" fill="${BEAK}" opacity=".45"/>`+L(arc(x,y,8.5,6.5,150,400),1.9,{jit:.3})+tick(x-2.5,y-5,0,4.5,1.5)+tick(x+2.5,y-5,0,4.5,1.5)}
 const hA=(...q)=>arc(...q).map(([x,y])=>{if(!rad)return[x,y];const t=(Math.atan2(y-hy,x-hx)*180/Math.PI+360)%360,m=rad(t);return[hx+(x-hx)*m,hy+(y-hy)*m]});
 const blob=(p,f,op=.8)=>fill(p)+`<path d="${cl(p)}" fill="${f}" opacity="${op}" filter="url(#b0)"/>`;
 // a feather or leaf rooted at x,y; 0 degrees points straight up
 const feather=(x,y,deg,len,wd,f=SAND,op=.75,bend=0)=>{const t=deg*Math.PI/180,R=([u,v])=>[x+u*Math.cos(t)+v*Math.sin(t),y+u*Math.sin(t)-v*Math.cos(t)],P=[[-wd*.35,0],[-wd,len*.45],[-wd*.5+bend*.6,len*.8],[bend,len],[wd*.7+bend*.5,len*.75],[wd,len*.42],[wd*.35,0]].map(R);return blob(P,f,op)+L(P.slice(0,4),2.1,{jit:.4})+L(P.slice(3),2.1,{jit:.4})};
 const K={L,tick,blob,feather,fill,clip,hx,hy,hr,hry,hA,ink,SAND,cl,SAGE:'#5E7F6B',top:hy-hry};
const hd=hA(hx,hy,hr,hry,-90,252,26);let h=(behind?behind(K):'')+fill(hd);
 // crown colour fades out, so its edge never reads as a line on the forehead
 const top=hA(hx,hy,hr,hry,185,355,16),cx=(f,g)=>[hx+hr*f,hy+hry*g];
 const CR={cap:[...top,cx(.55,-.14),cx(0,-.32),cx(-.55,-.14)],heart:[...hA(hx,hy,hr,hry,180,360,16),cx(.8,-.1),cx(.42,-.42),cx(.14,-.36),cx(0,-.1),cx(-.14,-.36),cx(-.42,-.42),cx(-.8,-.1)],swoop:[...hA(hx,hy,hr,hry,160,350,18),cx(.5,-.52),cx(.1,-.42),cx(-.3,-.12),cx(-.62,.3)],cheek:null};
 const W=(p,x='.6')=>`<path d="${cl(p)}" fill="${SAND}" opacity="${x}" filter="url(#b)"/>`;
 h+=clip(hd,(crown==='fade'?`<ellipse cx="${hx-8}" cy="${hy-hry*.86}" rx="${hr*1.02}" ry="${hry*.62}" fill="${SAND}" opacity=".7" filter="url(#b2)"/>`:crown==='none'?'':W(CR[crown]))+(colour?hatch(hA(hx,hy,hr-4,hry-4,200,335,10),{count:18,len:13,ang:110,alpha:.8,color:SAND,w:2.3}):'')+(st.name==='fine'?hatch(hA(hx,hy,hr-1,hry-1,160,215,6),{count:14,len:15,ang:-48,alpha:.4}):''));
 h+=L(hA(hx-1,hy-1,hr+3,hry+3,172,318),1.1,{passes:1,alpha:.34})+L(hA(hx+2,hy,hr+2.5,hry+2,262,372),1,{passes:1,alpha:.3});
 h+=L(hA(hx,hy,hr,hry,140,560,46),2.5,{n:120,wob:.3,jit:.6,tin:.03,tout:.05})+L(hA(hx,hy,hr,hry,165,330,24),1.9,{n:60,wob:.3,jit:.7});
 if(tuft||scruff)h+=L([[hx,hy-hry+2],[hx,hy-hry-7],[hx+7,hy-hry-11]],2,{jit:.4})+L([[hx-2,hy-hry+2],[hx-5,hy-hry-6],[hx-10,hy-hry-7]],1.7,{jit:.4});
 if(scruff)for(const a of[196,212,228,310,326,342,18,36,52,128,146,162]){const t=a*Math.PI/180;h+=tick(hx+Math.cos(t)*(hr-1),hy+Math.sin(t)*(hry-1),Math.cos(t+.5)*7,Math.sin(t+.5)*7,1.8,{alpha:.75})}
 if(ruff)for(let i=0;i<11;i++){const t=(160-i*14)*Math.PI/180;h+=tick(hx+Math.cos(t)*hr*.86,hy+Math.sin(t)*hry*1.0,(i-5)*.6-2,6+i%3,1.8,{alpha:.75})}
 if(front)h+=front(K);
 const Y=hy+face,FX=hx+fx;if(freckle)for(const[x,y]of[[-24,5],[-28,9],[-22,11]])for(const q of[1,-1])h+=`<circle cx="${FX+q*x}" cy="${Y+y}" r="1.2" fill="${ink}" opacity=".55"/>`;
 h+=eye(FX-gap,Y)+eye(FX+gap,Y)+beak(FX,Y+7,.75+es*.25)+(blush?(c.nearBlush===false?'':cheek(FX-gap-5*es,Y+9*es+1))+cheek(FX+gap+5*es,Y+9*es+1):'');
 o+=`<g transform="translate(0 ${drop}) rotate(${tilt} ${hx} ${hy+hry*.8})">${h}</g>`;
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-8 -16 216 216" width="400" height="400"><defs>${st.grain}<filter id="b0"><feGaussianBlur stdDeviation=".6"/></filter><filter id="b" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="1.6"/></filter><filter id="b2" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="8"/></filter></defs><g transform="rotate(${lean} 100 180)">${o}</g></svg>`;}
const short={sy:106,sx:61,out:49,tx:58,ty:143},plump={hy:70,hr:45,hry:43,by:126,brx:46,bry:41,face:17};
const bump=(t,at,w)=>Math.exp(-((((t-at+540)%360-180)/w)**2));
const base={...plump,hy:72,fg:16,tilt:4,face:15,gap:18,es:1.15,wing:{sy:104,sx:61,out:47,tx:61,ty:150}};
const C={
 H1:['Curl','one springy feather',{front:k=>k.L([[k.hx+2,k.top+2],[k.hx-3,k.top-10],[k.hx+3,k.top-21],[k.hx+14,k.top-20],[k.hx+14,k.top-11],[k.hx+7,k.top-12]],3,{n:60,jit:.5})}],
 H2:['Crest','three soft feathers',{front:k=>k.feather(k.hx-6,k.top+9,-34,30,7,k.SAND,.6,-3)+k.feather(k.hx+14,k.top+9,40,32,7,k.SAND,.6,5)+k.feather(k.hx+4,k.top+9,6,37,8,k.SAND,.6,4)}],
 H3:['Lapwing','long swept-back crest',{front:k=>k.L([[k.hx+8,k.top+3],[k.hx+30,k.top+1],[k.hx+52,k.top-8],[k.hx+68,k.top-26]],6.5,{jit:.6,tin:.1,tout:.75})+k.L([[k.hx+4,k.top+2],[k.hx+22,k.top-3],[k.hx+38,k.top-13],[k.hx+46,k.top-26]],5,{jit:.5,tin:.1,tout:.75})}],
 H4:['Bed-head','messy fluff',{front:k=>[[-17,11,-58,22,-5],[-8,9,-22,28,-6],[21,12,62,27,7],[13,9,32,24,6],[3,8,2,33,7]].map(([x,y,d,l,b])=>k.feather(k.hx+x,k.top+y,d,l,5.5,k.SAND,.6,b)).join('')}],
 H5:['Peak','pointed like a tit',{rad:t=>1+.24*bump(t,292,24)}],
 H6:['Cheeks','wide, soft cheeks',{rad:t=>1+.13*bump(t,22,30)+.13*bump(t,158,30)-.05*bump(t,270,60)}],
 H7:['Cloud','soft bumps on top',{rad:t=>t>195&&t<345?1+.1*Math.abs(Math.sin((t-195)/150*Math.PI*4)):1}],
 H8:['Quiff','swoosh of hair',{front:k=>{const P=[[k.hx-20,k.top+9],[k.hx-18,k.top-8],[k.hx-2,k.top-18],[k.hx+20,k.top-15],[k.hx+32,k.top-21],[k.hx+30,k.top-6],[k.hx+24,k.top+9]];return k.blob(P,k.SAND,.6)+k.L(P.slice(0,5),2.6,{jit:.5})+k.L(P.slice(4),2.3,{jit:.5})+k.L([[k.hx-6,k.top-2],[k.hx+6,k.top-9],[k.hx+20,k.top-9]],1.2,{passes:1,alpha:.5})}}],
 H9:['Sprout','two sage leaves',{behind:k=>k.L([[k.hx+3,k.top+4],[k.hx+2,k.top-6],[k.hx+4,k.top-14]],2.6,{jit:.3})+k.feather(k.hx+3,k.top-12,-58,23,7,k.SAGE,.8)+k.feather(k.hx+4,k.top-12,48,27,8,k.SAGE,.8)}],
 H10:['Headphones','for focus time',{front:k=>{const o=k.hA(k.hx,k.hy,k.hr+5,k.hry+5,196,352,16),q=k.hA(k.hx,k.hy,k.hr-1,k.hry-1,352,196,16),cup=(x,y,w,h)=>{const P=Array.from({length:17},(_,i)=>{const t=i/16*6.283;return[x+Math.cos(t)*w,y+Math.sin(t)*h]});return k.blob(P,k.SAGE,.9)+k.L(P,2.4,{jit:.4})};return k.blob([...o,...q],k.SAGE,.9)+k.L(o,2.4)+k.L(q,1.8)+cup(k.hx-k.hr,k.hy+4,9,15)+cup(k.hx+k.hr,k.hy+4,9,15)}}],
 H11:['Beanie','sage knitted hat',{crown:'none',front:k=>{const X=k.hx,Y=k.hy,d=k.hA(X,Y,k.hr+3,k.hry+5,200,340,16),lo=[[X+42,Y-16],[X+20,Y-26],[X,Y-28],[X-20,Y-26],[X-42,Y-16]],hi=[[X+43,Y-7],[X+21,Y-16],[X,Y-18],[X-21,Y-16],[X-43,Y-7]],pom=Array.from({length:17},(_,i)=>{const t=i/16*6.283;return[X+4+Math.cos(t)*8.5,k.top-10+Math.sin(t)*8]});return k.blob(pom,'#F3EEE1',1)+k.L(pom,2,{jit:.6,tin:.02,tout:.02})+k.tick(k.hx,k.top-13,3,3)+k.tick(k.hx+6,k.top-8,3,2)+k.blob([...d,...lo],k.SAGE,.85)+k.L(d,2.5)+k.blob([...lo,...hi.slice().reverse()],'#4D6B59',.9)+k.L(lo,1.9)+k.L(hi,2.3)+k.L([lo[0],hi[0]],2)+k.L([lo[4],hi[4]],2)}}],
 H12:['Pencil','tucked behind its head',{behind:k=>{const x=k.hx+33,y=k.hy-36;return`<g transform="rotate(38 ${x} ${y})">`+`<path d="M${x-3.6} ${y-26}h7.2v42l-3.6 9-3.6-9Z" fill="#E6D9B4"/><path d="M${x-3.6} ${y-32}h7.2v7h-7.2Z" fill="${k.SAGE}"/><path d="M${x-1.5} ${y+21}h3l-1.5 4Z" fill="${k.ink}"/>`+k.L([[x-3.8,y-32],[x-3.8,y+16]],1.8,{jit:.2})+k.L([[x+3.8,y-32],[x+3.8,y+16]],1.8,{jit:.2})+k.L([[x-3.8,y-32],[x+3.8,y-32]],1.8,{jit:.2})+k.L([[x-3.8,y+16],[x,y+25]],1.7,{jit:.2})+k.L([[x+3.8,y+16],[x,y+25]],1.7,{jit:.2})+'</g>'}}],
};
const ck=C.H6[2];C.P=['Plain','for comparison',{}];C.LC=['Lapwing + Cheeks','my mix',{...ck,...C.H3[2]}];C.HC=['Headphones + Cheeks','focus mode',{...C.H10[2],rad:ck.rad}];
for(const k in C)C[k][2]={...base,...C[k][2]};
module.exports={bird,style,C};
if(require.main===module){const fs=require('fs');const I=(x,w)=>`<img width=${w} src="data:image/svg+xml;base64,${Buffer.from(x).toString('base64')}">`;
 const page=(cols,h)=>fs.writeFileSync('b.html',`<meta charset=utf-8><style>body{margin:0;background:#f3eee1;font-family:Segoe UI;color:#2f4236}#x{padding:24px;display:inline-grid;gap:14px;grid-template-columns:${cols}}figure{margin:0;background:#faf6ec;border-radius:16px;padding:10px 6px 16px;text-align:center}b{font-size:20px;display:block}small{font-size:15px}</style><div id=x>${h}</div>`);const fig=(t,s,x,w)=>`<figure>${I(x,w)}<b>${t}</b><small>${s}</small></figure>`;
 const mochi={...base,tilt:3,hy:74,hr:52,hry:44,by:130,brx:45,bry:37,face:14,gap:23,es:1.25,wing:{sy:108,sx:63,out:48,tx:63,ty:151},rad:t=>1+.14*bump(t,28,32)+.14*bump(t,152,32)};
 const leaf=[[64,108],[53,114],[46,127],[47,142],[56,154],[66,145],[71,130],[70,116]];
 const feath=[[65,108],[54,113],[45,126],[42,143],[46,152],[51,146],[54,156],[60,148],[64,155],[69,143],[72,128],[71,115]];
 const flare=[[64,109],[50,113],[36,124],[25,140],[26,148],[40,149],[55,142],[67,127]],flip=[[62,110],[48,111],[34,118],[27,127],[31,134],[44,134],[58,129],[66,120]];
 const big=[[66,106],[50,113],[42,130],[46,150],[62,160],[76,150],[82,132],[78,114]];
 const V=[['Before','pale, blends in',{}],
 ['1 · Darker','same sand as the cap, full outline',{p:leaf}],
 ['2 · Sage','brand green',{p:leaf,f:'#5E7F6B',o:.72}],
 ['3 · Dark tips','three feathers, dark ends',{p:feath,tip:[[30,139],[78,139],[78,165],[30,165]],o:.6}],
 ['4 · Flared','held away from the body',{p:flare,lines:[[[35,138],[46,136],[54,129]],[[40,146],[50,142],[58,135]]]}],
 ['5 · Flippers','short and perky',{p:flip}],
 ['6 · Layered','two rows of feathers',{p:big,o:.65,lw:1.7,lines:[[[46,127],[52,134],[57,128]],[[57,128],[63,135],[68,128]],[[68,128],[74,134],[80,126]],[[46,142],[52,148],[57,142]],[[57,142],[63,149],[69,142]],[[69,142],[74,147],[78,141]]]}],
 ['7 · Flared sage','green, away from the body',{p:flare,f:'#5E7F6B',o:.72,lines:[[[35,138],[46,136],[54,129]],[[40,146],[50,142],[58,135]]]}]];
 const E=[['Before','small white shine',{}],['A · Blank','same eyes, no shine',['solid',4,6.2]],['B · Blank dots','small and round',['solid',3.2,3.2]],['C · Big blank','larger round eyes',['solid',5.6,5.8]],['D · Wide apart','small dots, far apart',['solid',3.4,3.6],{gap:31,face:15}],['E · Wide ovals','flat ovals',['solid',5.6,3.8]],['F · Hollow','empty outlines',['line',4.4,6]],['G · Hollow round','empty circles',['line',6,6]]];
 page('repeat(4,300px)',E.map(([n,d,e,x={}])=>fig(n,d,bird({...mochi,wf:{p:leaf},...(Array.isArray(e)?{eyes:e}:{}),...x}),276)).join(''));}
