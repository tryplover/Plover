(opts)=>{
const {style,full,dark}=opts, soft=style==='soft6b';
const INK=dark?'#efe8d8':(soft?'#2a2927':'#3a3835'), GREEN=dark?'#a8c9b3':'#4c6d58', DEEP=dark?'#f3eee1':'#2f4236', SAND=dark?'#1f2c24':'#d9cfb4', SURF=dark?'#2f4236':'#faf6ec', TRACK=dark?'#5b6a5c':'#cbbf9f';
let seed=7;const R=()=>{seed=(seed*16807)%2147483647;return seed/2147483647},J=a=>(R()-.5)*2*a;
const pre=document.createElement('style');pre.textContent=`
#sk{position:absolute;left:0;top:0;z-index:0;pointer-events:none}
#root,body>div{position:relative;z-index:1}
.plover-panel{background:transparent!important}
.plover-btn-compact,.plover-btn-brand,.plover-btn-round,.plover-tab[aria-selected=true],.plover-step-current{background:transparent!important}
.plover-tab[aria-selected=true]{color:${full&&0?'':DEEP}!important;font-weight:600}
.plover-btn-compact:disabled{opacity:1}
.plover-ring svg circle{opacity:0}
input[type=checkbox]{opacity:0}
:focus-visible{outline:none!important}
${full?`.plover-card,button,input[type=text]{border-color:transparent!important;background:transparent!important}
.plover-btn-icon svg,.plover-btn-round svg,.plover-card svg.plover-icon{filter:url(#wob)}`:''}
.plover-card{background:transparent!important}
.plover-buddy-large{margin-bottom:-31px;position:relative;z-index:2}
.plover-buddy-large .plover-buddy.plover-buddy{width:176px!important;margin:-34px 0 0!important}
.plover-timer.plover-card{margin-top:30px}
.plover-timer>.plover-buddy-small{top:-74px!important;right:10px!important}
.plover-timer>.plover-buddy-small .plover-buddy.plover-buddy{width:76px!important;margin:0!important}
`;document.head.append(pre);
document.activeElement?.blur?.();
const box=e=>{const r=e.getBoundingClientRect();return{x:r.left+scrollX,y:r.top+scrollY,w:r.width,h:r.height}};
const q=s=>[...document.querySelectorAll(s)].filter(e=>e.offsetParent!==null&&e.getBoundingClientRect().width>2);
const smooth=p=>{let d=`M${p[0][0].toFixed(1)} ${p[0][1].toFixed(1)}`;for(let i=1;i<p.length-1;i++){const m=[(p[i][0]+p[i+1][0])/2,(p[i][1]+p[i+1][1])/2];d+=`Q${p[i][0].toFixed(1)} ${p[i][1].toFixed(1)} ${m[0].toFixed(1)} ${m[1].toFixed(1)}`}const l=p[p.length-1];return d+`L${l[0].toFixed(1)} ${l[1].toFixed(1)}`};
// point list around rounded rect, starting along the top edge, overshooting the start
const rr=(b,r,off,jit,over=14)=>{const x=b.x+J(off),y=b.y+J(off),w=b.w+J(off),h=b.h+J(off);r=Math.min(r,w/2,h/2);const pts=[];const el=document.createElementNS('http://www.w3.org/2000/svg','path');
el.setAttribute('d',`M${x+w*.2} ${y}H${x+w-r}A${r} ${r} 0 0 1 ${x+w} ${y+r}V${y+h-r}A${r} ${r} 0 0 1 ${x+w-r} ${y+h}H${x+r}A${r} ${r} 0 0 1 ${x} ${y+h-r}V${y+r}A${r} ${r} 0 0 1 ${x+r} ${y}Z`);
const L=el.getTotalLength(),n=Math.max(16,L/9),st=R()*L*.1;for(let i=0;i<=n;i++){const t=(st+i/n*(L+over))%L,p=el.getPointAtLength(t);const k=i/n;pts.push([p.x+J(jit)+(soft?0:Math.sin(k*9+seed%7)*jit*.8),p.y+J(jit)+(soft?0:Math.cos(k*7+seed%5)*jit*.8)])}return pts};
const P=(p,c,w,o=1,f='grain')=>`<path d="${typeof p==='string'?p:smooth(p)}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="${o}" filter="url(#${f})"/>`;
const border=(b,r,c=INK,k=1)=>soft?P(rr(b,r,.5,.5),c,5*k,dark?.07:.16,'smudge')+P(rr(b,r,.5,.45),c,1.9*k,.85)+P(rr(b,r,1,.5).slice(3,-12),c,1.2*k,.5):
 P(rr(b,r+2,1.6,.7,26),c,1.25*k,.9)+P(rr(b,r+4,2.4,.8,34),c,1.05*k,.75)+(b.w>150?P(rr(b,r,2.8,.9,10),c,.8*k,.45):'');
const zig=(b,step,c,w,o,pad=2,slant=14)=>{const p=[];let up=true;for(let x=b.x-slant+pad;x<b.x+b.w+slant;x+=step){const lo=[x+J(1.2),b.y+b.h-pad+J(1.5)],hi=[x+slant+J(1.2),b.y+pad+J(1.5)];up?p.push(lo,hi):p.push(hi,lo);up=!up}return p.map(([x,y])=>[Math.min(b.x+b.w-pad,Math.max(b.x+pad,x)),y]).map((q,i)=>(i?'L':'M')+q[0].toFixed(1)+' '+q[1].toFixed(1)).join('')};
const solid=(b,r,c,o=1)=>`<path d="${smooth(rr(b,r,.6,soft?.5:.9,0))}Z" fill="${c}" opacity="${o}" filter="url(#${soft?'fillg':'wob'})"/>`;
const primary=(b,r)=>soft?solid(b,r,DEEP)+P(rr(b,r,.4,.5),DEEP,3,.8)+P(rr({x:b.x,y:b.y+2,w:b.w,h:b.h},r,.6,.6),DEEP,6,.22,'smudge'):
 solid(b,r,DEEP,.95)+P(zig({x:b.x-2,y:b.y-1,w:b.w+4,h:b.h+2},4.5,DEEP,0,0,-1),DEEP,2.4,.95,'wob')+P(rr(b,r+2,2,.9,30),DEEP,1.5,.9)+P(rr(b,r+2,3,1,30),DEEP,1.1,.8);
const ell=(cx,cy,rx,ry,a0,a1,jit,n=60)=>{const p=[];for(let i=0;i<=n;i++){const a=a0+(a1-a0)*i/n;p.push([cx+Math.cos(a)*(rx+J(jit)),cy+Math.sin(a)*(ry+J(jit))])}return p};
let o='',defs=`<filter id="grain" x="-10%" y="-10%" width="120%" height="120%" filterUnits="objectBoundingBox"><feTurbulence type="fractalNoise" baseFrequency="${soft?.75:.9}" numOctaves="2" seed="4" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 ${soft?-2.6:-3} ${soft?2.15:2.3}" result="m"/>${soft?'<feGaussianBlur in="SourceGraphic" stdDeviation=".35" result="s"/>':'<feOffset in="SourceGraphic" result="s"/>'}<feComposite in="s" in2="m" operator="in"/></filter>
<filter id="smudge" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.2"/></filter>
<filter id="fillg" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="9" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -.9 1.4" result="m"/><feGaussianBlur in="SourceGraphic" stdDeviation=".5" result="s"/><feComposite in="s" in2="m" operator="in"/></filter>
<filter id="wob" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="2" seed="3"/><feDisplacementMap in="SourceGraphic" scale="${soft?1.4:2.4}"/></filter>`;
let cid=0;
if(!full)for(const e of q('.plover-card')){const b=box(e);o+=`<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="14" fill="${SURF}"/>`}
if(full){ for(const e of q('.plover-card')){const b=box(e);o+=`<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="14" fill="${SURF}"/>`;
  if(soft){defs+=`<clipPath id="c${++cid}"><rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="14"/></clipPath>`;o+=`<g clip-path="url(#c${cid})"><path d="M${b.x+10} ${b.y+b.h}H${b.x+b.w}V${b.y+16}" fill="none" stroke="${INK}" stroke-width="10" opacity=".13" filter="url(#smudge)"/></g>`}
  o+=border(b,14,INK,soft?.75:1)} }
// tab
for(const e of q('.plover-tab[aria-selected=true]')){const b=box(e);if(soft)o+=P([[b.x+4,b.y+b.h-9],[b.x+b.w*.4,b.y+b.h-7.5],[b.x+b.w-4,b.y+b.h-9.5]],INK,7,.2,'smudge')+P([[b.x+5,b.y+b.h-9],[b.x+b.w*.5,b.y+b.h-7],[b.x+b.w-3,b.y+b.h-9.5]],INK,3.6,.9);
 else o+=P(ell(b.x+b.w/2,b.y+b.h/2,b.w/2+1,b.h/2-5,-2.4,-2.4+Math.PI*4.25,1.3,80),DEEP,1.4,.9)}
for(const e of q('.plover-btn-compact,.plover-btn-brand'))o+=primary(box(e),8);
for(const e of q('.plover-btn-round')){const b=box(e),cx=b.x+b.w/2,cy=b.y+b.h/2;o+=soft?primary(b,28):`<circle cx="${cx}" cy="${cy}" r="25" fill="${DEEP}" filter="url(#wob)"/>`+P(ell(cx,cy,26,26,0,Math.PI*9,2.6,140),DEEP,1.6,.95)}
if(full)for(const e of q('.plover-btn-secondary,.plover-btn-icon.is-outlined'))o+=border(box(e),8,dark?INK:'#4b5b50');
if(full)for(const e of q('input[type=text]')){const b=box(e);o+=border(b,8)}
// highlight
for(const e of q('.plover-step-current')){const b=box(e);o+=soft?solid({x:b.x+1,y:b.y+3,w:b.w-2,h:b.h-6},8,SAND)+P([[b.x+6,b.y+b.h-5],[b.x+b.w/2,b.y+b.h-3],[b.x+b.w-8,b.y+b.h-5]],INK,5,.18,'smudge'):P(zig({x:b.x,y:b.y+3,w:b.w,h:b.h-6},7,SAND,0,0,3,20),SAND,7,.85,'wob')}
// checkbox + toggle
for(const e of q('input[type=checkbox]')){const b=box(e);
 if(e.closest('.plover-toggle')){const on=e.checked;o+=border(b,10,INK,.9);const cx=on?b.x+b.w-10:b.x+10,cy=b.y+b.h/2;o+=soft?`<circle cx="${cx}" cy="${cy}" r="6.5" fill="${INK}" filter="url(#fillg)"/>`:P(ell(cx,cy,4,4,0,Math.PI*9,2.2,70),INK,1.5,.95)}
 else{if(soft)o+=border(b,5,e.checked?GREEN:INK,.95);else for(let i=0;i<2;i++){const c=e.checked?GREEN:INK,x=b.x+1,y=b.y+1,t=18,k=()=>J(1.4);o+=P(`M${x-2+k()} ${y+k()}L${x+t+k()} ${y+k()}L${x+t+k()} ${y+t+k()}L${x+k()} ${y+t+k()}L${x+k()} ${y-2+k()}`,c,1.3,.9)}if(e.checked){o+=P([[b.x+4,b.y+10],[b.x+8,b.y+16],[b.x+9,b.y+15.5],[b.x+17,b.y+3],[b.x+25,b.y-5]],GREEN,soft?3.6:2,1);if(!soft)o+=P([[b.x+3,b.y+9],[b.x+8,b.y+17],[b.x+18,b.y+3],[b.x+24,b.y-4]],GREEN,1.3,.8);
  const t=e.parentElement;const rg=document.createRange();rg.selectNodeContents(t);const tb=[...rg.getClientRects()].pop();if(tb&&tb.width>40){const y=tb.top+scrollY+tb.height*.55;const x=tb.left+scrollX;o+=P([[x-2,y+1],[x+tb.width*.5,y-1.5],[x+tb.width+5,y]],INK,soft?2:1.2,.7);if(!soft)o+=P([[x+tb.width+5,y],[x+tb.width*.5,y+3],[x+2,y+2]],INK,1.1,.6)}}}}
// ring
for(const e of q('.plover-ring')){const b=box(e),cx=b.x+b.w/2,cy=b.y+b.h/2,r=b.w*.45;const pr=1-+(document.querySelector('.plover-ring-fill')?.getAttribute('stroke-dashoffset')||.7);const a0=-Math.PI/2,a1=a0+Math.PI*2*pr;
 if(soft){o+=P(ell(cx,cy,r,r,0,Math.PI*2,0.3,90),TRACK,11,.55,'smudge')+P(ell(cx,cy,r,r,0,Math.PI*2.02,.4,90),TRACK,6,.8)+P(ell(cx,cy,r+1,r+1,a0,a1,.3,50),GREEN,15,.25,'smudge')+P(ell(cx,cy,r,r,a0,a1,.5,50),GREEN,11,1)+P(ell(cx,cy,r+4,r+4,a0+.03,a1-.05,.4,50),DEEP,2.5,.6)}
 else{for(let i=0;i<4;i++)o+=P(ell(cx+J(1.5),cy+J(1.5),r+J(3.5),r+J(3.5),i,i+Math.PI*2.1,.8,80),dark?'#8f9a86':'#a89c7c',1.2,.75);
  const turns=Math.max(6,Math.round(pr*78)),n=turns*14,p=[];for(let i=0;i<=n;i++){const a=a0+(a1-a0)*i/n,ph=i/n*turns*Math.PI*2;const rad=r+Math.cos(ph)*8.5;p.push([cx+Math.cos(a+Math.sin(ph)*.045)*rad,cy+Math.sin(a+Math.sin(ph)*.045)*rad])}o+=P(p,GREEN,2,1,'wob')}}
document.getElementById('sk')?.remove();
const H=Math.max(innerHeight,document.documentElement.scrollHeight);
const d=document.createElement('div');d.innerHTML=`<svg id="sk" xmlns="http://www.w3.org/2000/svg" width="${innerWidth}" height="${H}"><defs>${defs}</defs>${o}</svg>`;document.body.prepend(d.firstChild);
}
