// The notebook Dome with no forehead lines, drawable in each of the earlier pencil styles.
const D='../../sketched-bird-exploration/src/',basePath=require.resolve(D+'zf_stroke_base_v2.cjs'),orig=require(basePath);
function style(name){let H,S={};
 if(name!=='pencil'){require.cache[basePath].exports=s=>{S=s;return{}};const f=require.resolve(D+`zf_stroke_${name}_v2.cjs`);delete require.cache[f];require(f);require.cache[basePath].exports=orig;}
 orig({...S,pencil(p,o,h){H=h;return h.basePencil(p,o)}}).draw('idle','x');H.ctx='draw';
 return{name,S,H,ink:S.graph||'#34322F',grain:(S.grain?S.grain('g',H):'<filter id="g"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="5" result="n"/><feColorMatrix in="n" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -1.7 0 0 0 1.75" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter>').replace(/<filter id="g"[^>]*>/,'<filter id="g" filterUnits="userSpaceOnUse" x="-30" y="-30" width="260" height="260">')};}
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
 const {hx=100,hy=64,hr=45,hry=44,by=124,brx=41,bry=44,face=19,gap=16,es=1,eyes='open',fx=0,tilt=0,drop=0,look=0,blush=1,wing={},tuft,scruff,liftFoot,hide,lean=0,crown='cap',beakK='drop',wl='down',wr='down',speck,ruff,band,tail,freckle,egg,hold,fg=12,step=0,wingR={},sit}=c;
 const eye=(x,y,s=1)=>{
  if(eyes==='closed')return L([[x-5.5*es,y],[x,y+3.6*es],[x+5.5*es,y]],2.2,{jit:.2,passes:2});
  if(eyes==='dot')return`<circle cx="${x}" cy="${y}" r="${3.3*es}" fill="${ink}"/>`;if(eyes==='half')return`<path d="M${x-4.6} ${y-1}Q${x} ${y+11} ${x+4.6} ${y-1}Z" fill="${ink}"/>`+L([[x-6.5,y-.5],[x,y-2.4],[x+6.5,y-.5]],2,{jit:.2,passes:2});if(eyes==='big')return`<ellipse cx="${x}" cy="${y}" rx="5.6" ry="6.8" fill="${ink}"/><circle cx="${x+1.8}" cy="${y-2.4}" r="2.1" fill="#FAF6EC"/><circle cx="${x-1.8}" cy="${y+2.8}" r="1" fill="#FAF6EC"/>`;const rx=3.2*es,ry=5*es;return`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${ink}"/><ellipse cx="${x+rx*.2+look}" cy="${y-ry*.42}" rx="${rx*.36}" ry="${ry*.27}" fill="#fff"/>`};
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
 const drawWing=s=>{const w={...w0,...(s<0?wingR:{})},h=w.ty-w.sy,X=(a,f)=>[a,w.sy+h*f];
  const outer=mir([X(w.sx+5,-.02),X((w.sx+w.out)/2-1,.1),X(w.out,.42),X((w.out*2+w.tx)/3,.74),X(w.tx,1)],s),inner=mir([X(w.sx+9,.14),X(w.sx+8,.45),X((w.sx+6+w.tx)/2,.75),X(w.tx,1)],s),sh=[...outer,...inner.slice().reverse().slice(1)];
  return fill(sh)+clip(sh,`<rect width="200" height="200" fill="${SAND}" opacity="${st.name==='fine'?.12:st.name==='soft6b'?.18:.26}"/>`+(colour?hatch(inner,{count:14,len:15,ang:s>0?-125:-55,alpha:.75,color:SAND,w:2.2}):''))+L(outer,2.5)+L(inner,1.9)+(st.name==='scribble'?'':L(mir([X(w.sx+1,.24),X((w.sx+w.out)/2+1,.5),X((w.out+w.tx)/2+2,.76)],s),1.1,{passes:1,alpha:.42}));};
 if(speck)for(const[x,y]of[[84,118],[98,124],[113,118],[90,134],[106,137],[120,132],[98,148],[111,150]])o+=tick(x,y,3,5,2,{alpha:.65});
 if(band){const t=arc(100,hy+10,36,44,15,165),q=arc(100,hy+20,37,46,165,15);o+=clip(body,`<path d="${cl([...t,...q])}" fill="${ink}" opacity=".5" filter="url(#b)"/>`+Array.from({length:26},(_,i)=>{const[x,y]=arc(100,hy+9,36,45,160,20,25)[i];return tick(x,y,2.5,12,2.4,{alpha:.85})}).join(''))}
 if(wl==='down')o+=drawWing(1);if(wr==='down')o+=drawWing(-1);
 if(hold)o+=`<g transform="rotate(${hold} 100 142)"><path d="M62 139H124L134 142L124 145H62Z" fill="#E3D6B0"/>`+L([[62,138.5],[94,139],[124,138.5]],1.7)+L([[62,146],[94,145.5],[124,146]],1.7)+L([[124,138.5],[135,142],[124,146]],1.8,{jit:.2})+L([[62,138],[60,142],[62,146]],1.8,{jit:.2})+'</g>';
 if(sit)for(const q of[-1,1]){const x=100+q*brx*.5,y=by+bry-2,f=arc(x,y,8.5,6.5,-90,252,14);o+=fill(f)+`<path d="${cl(f)}" fill="${BEAK}" opacity=".45"/>`+L(arc(x,y,8.5,6.5,150,400),1.9,{jit:.3})+tick(x-2.5,y-5,0,4.5,1.5)+tick(x+2.5,y-5,0,4.5,1.5)}
 const hd=arc(hx,hy,hr,hry,-90,252,26);let h=fill(hd);
 // crown colour fades out, so its edge never reads as a line on the forehead
 const top=arc(hx,hy,hr,hry,185,355,16),cx=(f,g)=>[hx+hr*f,hy+hry*g];
 const CR={cap:[...top,cx(.55,-.14),cx(0,-.32),cx(-.55,-.14)],heart:[...arc(hx,hy,hr,hry,180,360,16),cx(.8,-.1),cx(.42,-.42),cx(.14,-.36),cx(0,-.1),cx(-.14,-.36),cx(-.42,-.42),cx(-.8,-.1)],swoop:[...arc(hx,hy,hr,hry,160,350,18),cx(.5,-.52),cx(.1,-.42),cx(-.3,-.12),cx(-.62,.3)],cheek:null};
 const W=(p,x='.6')=>`<path d="${cl(p)}" fill="${SAND}" opacity="${x}" filter="url(#b)"/>`;
 h+=clip(hd,(crown==='fade'?`<ellipse cx="${hx-8}" cy="${hy-hry*.86}" rx="${hr*1.02}" ry="${hry*.62}" fill="${SAND}" opacity=".7" filter="url(#b2)"/>`:crown==='none'?'':W(CR[crown]))+(colour?hatch(arc(hx,hy,hr-4,hry-4,200,335,10),{count:18,len:13,ang:110,alpha:.8,color:SAND,w:2.3}):'')+(st.name==='fine'?hatch(arc(hx,hy,hr-1,hry-1,160,215,6),{count:14,len:15,ang:-48,alpha:.4}):''));
 h+=L(arc(hx-1,hy-1,hr+3,hry+3,172,318),1.1,{passes:1,alpha:.34})+L(arc(hx+2,hy,hr+2.5,hry+2,262,372),1,{passes:1,alpha:.3});
 h+=S.name&&st.name==='scribble'?L(arc(hx,hy,hr,hry,140,400,24),2.4,{n:70})+L(arc(hx+1,hy-1,hr+1,hry,200,505,24),1.5,{n:70,alpha:.6}):L(arc(hx,hy,hr,hry,150,285),2.8)+L(arc(hx,hy,hr,hry,255,395),2.6)+L(arc(hx,hy,hr,hry,162,88),2)+L(arc(hx,hy,hr,hry,94,26),1.8);
 if(tuft||scruff)h+=L([[hx,hy-hry+2],[hx,hy-hry-7],[hx+7,hy-hry-11]],2,{jit:.4})+L([[hx-2,hy-hry+2],[hx-5,hy-hry-6],[hx-10,hy-hry-7]],1.7,{jit:.4});
 if(scruff)for(const a of[196,212,228,310,326,342,18,36,52,128,146,162]){const t=a*Math.PI/180;h+=tick(hx+Math.cos(t)*(hr-1),hy+Math.sin(t)*(hry-1),Math.cos(t+.5)*7,Math.sin(t+.5)*7,1.8,{alpha:.75})}
 if(ruff)for(let i=0;i<11;i++){const t=(160-i*14)*Math.PI/180;h+=tick(hx+Math.cos(t)*hr*.86,hy+Math.sin(t)*hry*1.0,(i-5)*.6-2,6+i%3,1.8,{alpha:.75})}
 const Y=hy+face,FX=hx+fx;if(freckle)for(const[x,y]of[[-24,5],[-28,9],[-22,11]])for(const q of[1,-1])h+=`<circle cx="${FX+q*x}" cy="${Y+y}" r="1.2" fill="${ink}" opacity=".55"/>`;
 h+=eye(FX-gap,Y)+eye(FX+gap,Y)+beak(FX,Y+7,.75+es*.25)+(blush?cheek(FX-gap-5*es,Y+9*es+1)+cheek(FX+gap+5*es,Y+9*es+1):'');
 o+=`<g transform="translate(0 ${drop}) rotate(${tilt} ${hx} ${hy+hry*.8})">${h}</g>`;
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="400" height="400"><defs>${st.grain}<filter id="b" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="1.6"/></filter><filter id="b2" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="8"/></filter></defs><g transform="rotate(${lean} 100 180)">${o}</g></svg>`;}
const short={sy:106,sx:61,out:49,tx:58,ty:143},plump={hy:70,hr:45,hry:43,by:126,brx:46,bry:41,face:17};
const C={
 before:{},
 s1:{wing:{sy:88,sx:66,out:52,tx:60,ty:130}},
 s2:{...plump,wing:short},
 s3:{...plump,wing:short,fg:17},
 s4:{...plump,wing:short,fg:17,tilt:7,face:15,fx:2},
 R1:{...plump,wing:short,fg:17,tilt:7,face:15,fx:2},
 R2:{...plump,wing:short,fg:16,lean:-4,tilt:11,step:3,face:14,hx:101,wingR:{out:45,ty:139}},
 R3:{...plump,hx:93,fx:-9,face:18,wing:{sy:106,sx:66,out:55,tx:62,ty:138},wingR:{sx:72,out:44,tx:56,ty:148},tail:true,fg:15,tilt:-4},
 R4:{...plump,hy:84,by:136,brx:50,bry:37,wing:{sy:114,sx:57,out:45,tx:55,ty:152},hide:true,sit:true,face:15,tilt:-5},
 R5:{...plump,hy:92,hr:47,hry:43,by:134,brx:54,bry:37,wing:{sy:116,sx:54,out:43,tx:53,ty:154},fg:15,face:13,gap:18,tuft:true,tilt:4},
 R6:{...plump,wing:short,fg:16,tilt:-8,face:20,fx:-4,wingR:{sx:62,out:50,tx:84,ty:138}},
};
module.exports={bird,style,C};
if(require.main===module){const fs=require('fs');const I=(x,w)=>`<img width=${w} src="data:image/svg+xml;base64,${Buffer.from(x).toString('base64')}">`;
 const page=(cols,h)=>fs.writeFileSync('b.html',`<meta charset=utf-8><style>body{margin:0;background:#f3eee1;font-family:Segoe UI;color:#2f4236}#x{padding:24px;display:inline-grid;gap:14px;grid-template-columns:${cols}}figure{margin:0;background:#faf6ec;border-radius:16px;padding:10px 6px 16px;text-align:center}b{font-size:20px;display:block}small{font-size:15px}</style><div id=x>${h}</div>`);const fig=(t,s,x,w)=>`<figure>${I(x,w)}<b>${t}</b><small>${s}</small></figure>`;
 const B=k=>bird(C[k]);const dot=(x,y,n)=>`<i style="left:${x}%;top:${y}%">${n}</i>`;
 const st=[['before','Before','stiff and straight',dot(31,62,1)+dot(50,62,2)+dot(50,94,3)+dot(50,9,4)],['s1','1 · Shorter wings','no long sleeves',''],['s2','2 · Rounder body','no waist, head sits low',''],['s3','3 · Wider feet','stable, with weight',''],['s4','4 · Small head tilt','alive, not symmetrical','']];
 const rs=[['R1','Relaxed','a small head tilt'],['R2','Leaning','weight on one foot'],['R3','Glancing','turned to your work'],['R4','Sitting','feet forward'],['R5','Snug','head sunk into fluff'],['R6','Thinking','one wing on its tummy']];
 page('repeat(30,40px)',`<style>.w{position:relative;display:inline-block}i{position:absolute;transform:translate(-50%,-50%);width:26px;height:26px;border-radius:50%;background:#5E7F6B;color:#F3EEE1;font:700 15px/26px Segoe UI}.f{grid-column:span 6}.t{grid-column:span 10}h2{grid-column:1/-1;margin:8px 0 -4px}#x{gap:14px 8px!important}</style><h2>What makes it awkward, fixed one step at a time</h2>`+st.map(([k,t,d,o])=>`<figure class=f><div class=w>${I(B(k),238)}${o}</div><b>${t}</b><small>${d}</small></figure>`).join('')+'<h2>New normal poses</h2>'+rs.map(([k,t,d])=>`<figure class=t>${I(B(k),300)}<b>${k} · ${t}</b><small>${d}</small></figure>`).join(''));}
