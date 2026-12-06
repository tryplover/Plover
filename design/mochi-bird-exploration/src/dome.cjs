// The notebook Dome with no forehead lines, drawable in each of the earlier pencil styles.
const D='../../sketched-bird-exploration/src/',basePath=require.resolve(D+'zf_stroke_base_v2.cjs'),orig=require(basePath);
function style(name){let H,S={};
 if(name!=='pencil'){require.cache[basePath].exports=s=>{S=s;return{}};const f=require.resolve(D+`zf_stroke_${name}_v2.cjs`);delete require.cache[f];require(f);require.cache[basePath].exports=orig;}
 orig({...S,pencil(p,o,h){H=h;return h.basePencil(p,o)}}).draw('idle','x');H.ctx='draw';
 return{name,S,H,ink:S.graph||'#34322F',grain:(S.grain?S.grain('g',H):'<filter id="g"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="5" result="n"/><feColorMatrix in="n" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -1.7 0 0 0 1.75" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter>').replace(/<filter id="g"[^>]*>/,'<filter id="g" filterUnits="userSpaceOnUse" x="-30" y="-30" width="260" height="260">')};}
const WHITE='#FFFDF8',SAND='#D9B27C',CORAL='#E8795A',BEAK='#D98A52';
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
 const {hx=100,hy=64,hr=45,hry=44,by=124,brx=41,bry=44,face=19,gap=16,es=1,eyes='open',fx=0,tilt=0,drop=0,look=0,blush=1,wing={},tuft,scruff,liftFoot,hide,lean=0}=c;
 const eye=(x,y,s=1)=>{
  if(eyes==='closed')return L([[x-5.5*es,y],[x,y+3.6*es],[x+5.5*es,y]],2.2,{jit:.2,passes:2});
  const rx=3.2*es,ry=5*es;return`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${ink}"/><ellipse cx="${x+rx*.2+look}" cy="${y-ry*.42}" rx="${rx*.36}" ry="${ry*.27}" fill="#fff"/>`};
 const beak=(x,y,s)=>`<path d="M${x-4.4*s} ${y-3*s}Q${x} ${y-9*s} ${x+4.4*s} ${y-3*s}Q${x+3*s} ${y+3*s} ${x} ${y+7.5*s}Q${x-3*s} ${y+3*s} ${x-4.4*s} ${y-3*s}Z" fill="${BEAK}" opacity=".8"/><g filter="url(#g)">${H.basePencil([[x-4.4*s,y-3*s],[x,y-6.5*s],[x+4.4*s,y-3*s],[x+2.6*s,y+3*s],[x,y+7.5*s],[x-2.8*s,y+2.6*s],[x-4.4*s,y-3*s]],{w:1.4,passes:2,jit:.25,wob:.1,tin:.02,tout:.02,color:ink,seed:sd+=5})}</g>`;
 const cheek=(x,y)=>`<ellipse cx="${x}" cy="${y}" rx="6.5" ry="3.8" fill="${CORAL}" opacity="${.24*blush}" filter="url(#b)"/>`+[-2.6,0,2.6].map(d=>tick(x+d+1,y-2,-2,4,1.3,{color:CORAL,alpha:Math.min(.9,.65*blush)})).join('');
 const foot=(x,y,s,up)=>up?L([[x,y-18],[x+s*2,y-9],[x-s*3,y-5]],2,{jit:.3})+L([[x-s*3,y-5],[x-s*8,y-3]],1.7,{jit:.2})+L([[x-s*3,y-5],[x-s*5,y]],1.7,{jit:.2}):L([[x,y-17],[x-s,y-1]],2,{jit:.3})+[[-9,5],[-2.5,7],[5,4.5]].map(([a,b])=>L([[x-s,y-1],[x+s*a,y+b]],1.9,{jit:.3})).join('');
 const body=arc(100,by,brx,bry,-90,252,24);let o='';
 if(!hide)o+=foot(88,by+bry+10,1)+foot(112,by+bry+10,-1,liftFoot);
 o+=fill(body);
 if(st.name==='soft6b')o+=clip(body,`<ellipse cx="100" cy="${by+bry*.95}" rx="${brx*1.1}" ry="${bry*.6}" fill="${ink}" opacity=".34" filter="url(#b2)"/>`);
 o+=clip(body,hatch(arc(100,by-4,brx-8,bry-8,40,140,8),{count:st.name==='fine'?18:9,len:st.name==='fine'?14:7,ang:-60,alpha:.4}));
 if(colour)o+=clip(body,hatch(arc(100,by-2,brx-8,bry-8,25,155,8),{count:16,len:13,ang:-58,alpha:.7,color:SAND,w:2}));
 o+=L(arc(100,by,brx,bry,-20,95),2.1)+L(arc(100,by,brx,bry,200,80),2.5);
 const w={sx:100-brx*.82,sy:hy+hry*.5,out:100-brx*1.24,tx:100-brx*.8,ty:by+bry*.58,...wing};
 const drawWing=s=>{const h=w.ty-w.sy,X=(a,f)=>[a,w.sy+h*f];
  const outer=mir([X(w.sx+5,-.02),X((w.sx+w.out)/2-1,.1),X(w.out,.42),X((w.out*2+w.tx)/3,.74),X(w.tx,1)],s),inner=mir([X(w.sx+9,.14),X(w.sx+8,.45),X((w.sx+6+w.tx)/2,.75),X(w.tx,1)],s),sh=[...outer,...inner.slice().reverse().slice(1)];
  return fill(sh)+clip(sh,`<rect width="200" height="200" fill="${SAND}" opacity="${st.name==='fine'?.12:st.name==='soft6b'?.18:.26}"/>`+(colour?hatch(inner,{count:14,len:15,ang:s>0?-125:-55,alpha:.75,color:SAND,w:2.2}):''))+L(outer,2.5)+L(inner,1.9)+(st.name==='scribble'?'':L(mir([X(w.sx+1,.24),X((w.sx+w.out)/2+1,.5),X((w.out+w.tx)/2+2,.76)],s),1.1,{passes:1,alpha:.42}));};
 o+=drawWing(1)+drawWing(-1);
 const hd=arc(hx,hy,hr,hry,-90,252,26);let h=fill(hd);
 // crown colour fades out, so its edge never reads as a line on the forehead
 h+=clip(hd,`<ellipse cx="${hx-8}" cy="${hy-hry*.86}" rx="${hr*1.02}" ry="${hry*.62}" fill="${SAND}" opacity="${st.name==='fine'?.3:.5}" filter="url(#b2)"/>`+(colour?hatch(arc(hx,hy,hr-4,hry-4,200,335,10),{count:18,len:13,ang:110,alpha:.8,color:SAND,w:2.3}):'')+(st.name==='fine'?hatch(arc(hx,hy,hr-1,hry-1,160,215,6),{count:14,len:15,ang:-48,alpha:.4}):''));
 h+=S.name&&st.name==='scribble'?L(arc(hx,hy,hr,hry,140,400,24),2.4,{n:70})+L(arc(hx+1,hy-1,hr+1,hry,200,505,24),1.5,{n:70,alpha:.6}):L(arc(hx,hy,hr,hry,150,285),2.8)+L(arc(hx,hy,hr,hry,255,395),2.6)+L(arc(hx,hy,hr,hry,162,88),2)+L(arc(hx,hy,hr,hry,94,26),1.8);
 if(tuft||scruff)h+=L([[hx,hy-hry+2],[hx,hy-hry-7],[hx+7,hy-hry-11]],2,{jit:.4})+L([[hx-2,hy-hry+2],[hx-5,hy-hry-6],[hx-10,hy-hry-7]],1.7,{jit:.4});
 if(scruff)for(const a of[196,212,228,310,326,342,18,36,52,128,146,162]){const t=a*Math.PI/180;h+=tick(hx+Math.cos(t)*(hr-1),hy+Math.sin(t)*(hry-1),Math.cos(t+.5)*7,Math.sin(t+.5)*7,1.8,{alpha:.75})}
 const Y=hy+face,FX=hx+fx;
 h+=eye(FX-gap,Y)+eye(FX+gap,Y)+beak(FX,Y+7,.75+es*.25)+(blush?cheek(FX-gap-5*es,Y+9*es+1)+cheek(FX+gap+5*es,Y+9*es+1):'');
 o+=`<g transform="translate(0 ${drop}) rotate(${tilt} ${hx} ${hy+hry*.8})">${h}</g>`;
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="400" height="400"><defs>${st.grain}<filter id="b" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="1.6"/></filter><filter id="b2" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="8"/></filter></defs><g transform="rotate(${lean} 100 180)">${o}</g></svg>`;}
const C={
 'Dome':['your sketch, creases gone',{}],
 'Baby':['huge head, tiny body, wide eyes',{hy:76,hr:52,hry:48,by:140,brx:33,bry:31,face:16,gap:21,es:1.3,wing:{sy:112,out:56,ty:160}}],
 'Curious':['head tilt, one foot up',{tilt:13,face:13,gap:17,es:1.2,fx:3,look:.4,liftFoot:true,hy:62}],
 'Shy':['wings together, looking down',{face:24,gap:14,es:.95,blush:1.8,drop:4,tilt:-5,fx:-3,wing:{tx:92,ty:146,out:54}}],
 'Calm':['a round loaf, eyes closed',{hy:92,hr:47,hry:42,by:140,brx:56,bry:38,face:11,gap:19,eyes:'closed',hide:true,es:1.1,wing:{sy:116,ty:166}}],
 'Brave':['tall, chest out, chin up',{hy:50,hr:37,hry:35,by:120,brx:45,bry:52,face:4,gap:14,es:.95,blush:.7,wing:{sy:76,out:43,tx:57,ty:138}}],
 'Scruffy':['bed-head feathers',{scruff:true,face:14,gap:18,es:1.15,hy:68,hr:46,by:126,tilt:-4}],
 'Pear':['small head, big bottom',{hy:62,hr:38,hry:37,by:128,brx:53,bry:43,face:10,gap:15,wing:{sy:88,sx:62,out:40,tx:50,ty:152}}],
};
module.exports={bird,style,C};
if(require.main===module){const fs=require('fs');const I=(x,w)=>`<img width=${w} src="data:image/svg+xml;base64,${Buffer.from(x).toString('base64')}">`;
 const page=(cols,h)=>fs.writeFileSync('b.html',`<meta charset=utf-8><style>body{margin:0;background:#f3eee1;font-family:Segoe UI;color:#2f4236}#x{padding:24px;display:inline-grid;gap:14px;grid-template-columns:${cols}}figure{margin:0;background:#faf6ec;border-radius:16px;padding:10px 6px 16px;text-align:center}b{font-size:20px;display:block}small{font-size:15px}</style><div id=x>${h}</div>`);const fig=(t,s,x,w)=>`<figure>${I(x,w)}<b>${t}</b><small>${s}</small></figure>`;
 if(process.argv[2]==='c')page('repeat(4,300px)',Object.entries(C).map(([n,[d,c]],i)=>fig(`${i+1} · ${n}`,d,bird(c),270)).join(''));
 else page('repeat(5,250px)',[['pencil','Pencil'],['soft6b','Soft 6B'],['fine','Fine 0.3mm'],['colour','Coloured pencil'],['scribble','Scribble']].map(([k,t])=>fig(t,'',bird(C.Dome[1],style(k)),236)).join(''));}
