// Mochi with pose controls (the chosen design; W1 Mitten wings for nudging and celebrating). Every part is its own SVG group so CSS can animate it later:
// .shadow, .mochi > .feet(.foot-l,.foot-r) .sway > .wing-l .wing-r .body .head(.cap .head-line .cheeks .eyes .beak) .marks
const {L,INK,BR,line,cat,ring,poly,taper,bump}=require('./mochi.cjs');

// The look. Swap one line to try another choice:
//   head H9: {hx:46,hh:39,hy:82,gap:20,bw:1.18,bh:1}   eyes U3: {e:[3.6,8],ey:-4}
//   line V7: {...L.V7,brush:false}                      ink line: {col:INK}
const LOOK={...L.V4,hx:57,hh:49,hy:84,gap:26,bw:.8,bh:.74,e:[3.6,8],ey:0,ck:.14,fy:0,col:BR};
const C={cream:'#FAF6EC',sand:'#D9CFB4',amber:'#E3B55B',blush:'#EBC7B4',sage:'#5E7F6B',ink:INK};

// pose defaults; wl/wr are wing angles in degrees: + lifts the wing outward, - tucks it over the tummy.
// From 60 up the wing opens into its raised shape (natural angle 120).
// A wing may also be an object {shape,a,layer,dx,dy,k}: shape from SHAPES (or 'leaf'/'fan'), a = angle from hanging down,
// layer 'back' (behind body), 'mid' (over body, under head) or 'front' (over head), dx/dy move the shoulder, k scales.
const POSE={wl:0,wr:0,tilt:0,hdy:0,sx:1,sy:1,lean:0,hop:0,sit:0,foot:null,eyes:'open',look:[0,0],beak:'closed',blush:1,marks:[],pencil:false};
const R=a=>a*Math.PI/180;
const SHAPES={
 mitten:[[-6,-2],[-9.5,6],[-10.5,14],[-9,21],[-4,25.5],[2,25.5],[6.5,21],[7.5,13],[6.5,5],[4.5,-2]],
 scallop:[[-6,-2],[-10.5,6],[-12.5,15],[-13,23],[-11,30],[-6.5,29.5],[-3.5,34],[1,31.5],[4.5,34.5],[8,29],[9.5,20],[8.5,10],[6,2],[4,-2]],
 scallop_in:[[[-6.5,29.5],[-6,25]],[[1,31.5],[1,27]]],
 arm:[[-5,-2],[-8.5,8],[-9,18],[-7.5,27],[-3.5,32.5],[2,33.5],[6,29.5],[7,20],[6.5,10],[5,-2]],
 hand:[[-5,-2],[-8.5,10],[-9,22],[-8,32],[-5,40],[0,44.5],[6,45],[9,41.5],[6.5,39.5],[3,38.5],[4.5,30],[6,18],[5.5,6],[4,-2]],
 raise:[[4,6],[-8,8.5],[-20,6],[-27,-1],[-30,-12],[-30.5,-24],[-34,-31],[-35,-41],[-30.5,-48],[-22.5,-48],[-18,-41],[-18.5,-31],[-17,-24],[-16,-14],[-11,-6.5],[-2,-4.5],[4,-3]],
 tip:[[-5,-1],[-8.5,7],[-8,15],[-3,24],[1,27],[3.5,18],[5,8],[4,-1]],
};
let uid=0;

// opts.dark: shadow and default mark colour for dark pages; opts.halo: a light edge round the bird only
function mochi(pose={},look=LOOK,{w:W=400,vb='0 0 200 200',bg='',dark=false,halo=''}={}){
 const P={...POSE,...pose},K={...LOOK,...look},col=K.col,id='m'+(uid++);
 const {hx:rx,hh:ry,hy,ck,bw,bh,gap,e,ey,fy}=K;
 const brush=!!K.brush,F=(p,f,x='')=>`<path d="${poly(p)}" fill="${f}" ${x}/>`;
 const open=(p,m)=>line(p,q=>m*taper(q.t),col,false);
 const shut=(p,m,part)=>brush?line(p,q=>m*(.62+.38*Math.sin(q.t*6.2832+1.3)),col,true):line(p,K.w,col,true,part);
 const g=(cls,s,t='')=>`<g class="${cls}"${t?` transform="${t}"`:''}>${s}</g>`;

 // body
 const bcy=167-37*bh,brx=45*bw,bry=37*bh,bd=ring(100,bcy,brx,bry);
 const body=F(bd,C.cream)+(brush?open([...bd.slice(147),...bd.slice(0,93)],6.2):line(bd,K.w,col,true,'body'));
 const scale=`translate(100 167) scale(${P.sx} ${P.sy}) translate(-100 -167)`;

 // wings: folded leaf, and a raised spread shape; both rotate about the shoulder
 const sp=[100-brx*.86,bcy-bry*.3];
 const leaf=cat([[65,106],[53,114],[46,127],[47,142],[56,155],[66,145],[71,130],[71,114]].map(([x,y])=>[100+(x-100)*bw-sp[0],167+(y-167)*bh-sp[1]]),true);
 const kx=rx/57,ky=ry/49,UP=[[72,141],[58,141],[43,136],[30,127],[19,116],[13,107],[16,103],[11,93],[15,88],[12,77],[17,71],[26,72],[38,82],[52,98],[64,114],[71,127]];
 const spread=cat(UP.map(([x,y])=>[(x-sp[0])*kx,(y-sp[1])*ky]),true);
 const plume=[[[16,103],[24,105],[31,111]],[[15,88],[23,91],[31,98]]].map(p=>p.map(([x,y])=>[(x-sp[0])*kx,(y-sp[1])*ky]));
 const wing=(a,s)=>{const raised=a>=60,m=p=>p.map(([x,y])=>[x*s,y]),sh=m(raised?spread:leaf);
  const inner=raised?plume.map(p=>open(cat(m(p),false),2)).join(''):'';
  const px=100+(sp[0]-100)*P.sx*s,py=167+(sp[1]-167)*P.sy,rot=(raised?a-120:a)*s;
  return{raised,svg:g(`wing wing-${s>0?'l':'r'}`,F(sh,C.sand)+inner+shut(sh,brush?4.8:0,s>0?'wingL':'wingR'),`translate(${px.toFixed(2)} ${py.toFixed(2)}) rotate(${rot})`)}};
 const wing2=(W,s)=>{const m=p=>p.map(([x,y])=>[x*s,y]),k=W.k||1,base=W.shape==='leaf'?leaf:W.shape==='fan'?spread:cat(SHAPES[W.shape].map(([x,y])=>[x*k*kx,y*k*ky]),true),sh=m(base);
  const px=100+(sp[0]+(W.dx||0)-100)*P.sx*s,py=167+(sp[1]+(W.dy||0)-167)*P.sy,rot=(W.shape==='fan'?W.a-120:W.a)*s;
  const inner=(W.shape==='fan'?plume.map(p=>open(cat(m(p),false),2)):(SHAPES[W.shape+'_in']||[]).map(p=>open(cat(m(p.map(([x,y])=>[x*k*kx,y*k*ky])),false),2.2))).join('');
  return{layer:W.layer||'mid',svg:g(`wing wing-${s>0?'l':'r'}`,F(sh,C.sand)+inner+shut(sh,brush?4.8:0,s>0?'wingL':'wingR'),`translate(${px.toFixed(2)} ${py.toFixed(2)}) rotate(${rot})`)}};
 const pick=(v,s)=>{if(typeof v==='object')return wing2(v,s);const r=wing(v,s);return{layer:r.raised?'back':'mid',svg:r.svg}};
 const wl=pick(P.wl,1),wr=pick(P.wr,-1),lay=n=>[wl,wr].filter(w=>w.layer===n).map(w=>w.svg).join('');

 // head
 const hd=ring(100,hy,rx,ry,t=>1+ck*bump(t,28,32)+ck*bump(t,152,32));
 const cap=`<clipPath id="${id}k"><path d="${poly(hd)}"/></clipPath><g clip-path="url(#${id}k)"><path transform="translate(0 ${hy+fy-74})" d="M0 -40H200V70C160 72 128 58 100 58C72 58 40 72 0 70Z" fill="${C.sand}"/></g>`;
 const hline=brush?open([...hd.slice(68),...hd.slice(0,14)],6.6)+open(hd.slice(10,72),3.4):line(hd,K.w,col,true,'head');
 const Y=hy+14+fy+ey,[lx,ly]=P.look;
 const eye=(x)=>{const y=Y+ly;x+=lx;switch(P.eyes){
  case 'closed':return open(cat([[x-6.5,y-.5],[x-3,y+2.6],[x+3,y+2.6],[x+6.5,y-.5]],false),3);
  case 'happy':return open(cat([[x-6.5,y+2.5],[x-3,y-2.8],[x+3,y-2.8],[x+6.5,y+2.5]],false),3.2);
  case 'half':{const a=e[0]*1.4,b=e[1]*.7,t=y-.4;return `<path d="M${x-a} ${t}Q${x} ${t-2.2} ${x+a} ${t}A${a} ${b} 0 0 1 ${x-a} ${t}Z" fill="${col}"/>`}
  default:return `<ellipse cx="${x}" cy="${y}" rx="${e[0]}" ry="${e[1]}" fill="${col}"/>`}};
 const eyes=g('eye eye-l',eye(100-gap))+g('eye eye-r',eye(100+gap));
 const cheeks=[-1,1].map(q=>`<ellipse cx="${100+q*(gap+8)+lx*.4}" cy="${hy+28+fy+ly*.3}" rx="6.5" ry="3.8" fill="${C.blush}" opacity="${P.blush}"/>`).join('');
 const bo=[lx*.8,Y-88+ly*.6],bp=p=>cat(p.map(([x,y])=>[x+bo[0],y+bo[1]]),true),bl=p=>F(p,C.amber)+line(p,q=>brush?2.2*(.5+.5*Math.abs(q.ny)):2,col);
 const beak=P.beak==='open'?`<path d="M${95+bo[0]} ${94.5+bo[1]}Q${100+bo[0]} ${109+bo[1]} ${105+bo[0]} ${94.5+bo[1]}Z" fill="${col}"/>`+bl(bp([[96.2,101.8],[100,100.8],[103.8,101.8],[102.8,105],[100,106.8],[97.2,105]]))+bl(bp([[94.8,90],[100,88],[105.2,90],[104.6,95],[100,97.6],[95.4,95]])):bl(bp([[95,91],[100,89],[105,91],[104,98],[100,103],[96,98]]));
 const neck=[100,hy+ry*.78],hdy=P.hdy+(1-P.sy)*2*bry*.8;
 const head=g('head',F(hd,C.cream)+g('cap',cap)+g('head-line',hline)+g('cheeks',cheeks)+g('eyes',eyes)+g('beak',beak),`translate(0 ${hdy.toFixed(2)}) rotate(${P.tilt} ${neck[0]} ${neck[1]})`);

 // feet: standing, lifted, dangling (hop) or tucked toes (sit)
 const foot=(x,lift,dangle)=>{const s=x<100?1:-1,Wf=q=>brush?4.2*(1-q.t*.75):K.w({...q,nx:0,ny:.2,part:'foot'})*.9;
  const o=[[[x,150],[x,174]],[[x,173],[x-s*9,180]],[[x,173],[x-s,182]],[[x,173],[x+s*7,179]]].map(p=>line(cat(p,false),Wf,col,false)).join('');
  const t=lift?`translate(${s*-2} -8) rotate(${s*18} ${x} 173)`:dangle?`translate(0 -2) rotate(${s*-10} ${x} 165)`:'';
  return g(`foot foot-${s>0?'l':'r'}`,o,t)};
 const toes=x=>{const s=x<100?1:-1;return g(`foot foot-${s>0?'l':'r'}`,[[-6,5],[0,6.5],[6,4.5]].map(([a,b])=>open(cat([[x,173],[x+a*s*.5,173+b*.6],[x+a*s*.9,174+b]],false),3.6)).join(''))};
 const feet=P.sit?'':g('feet',foot(84,P.foot==='l',P.hop>0)+foot(116,P.foot==='r',P.hop>0));

 // pencil held under a tucked wing
 const pencil=P.pencil?g('pencil',`<g transform="rotate(-20 98 146)" stroke="${col}" stroke-width="1.8" stroke-linejoin="round"><path d="M74 142.5H112L121 146L112 149.5H74Z" fill="${C.cream}"/><path d="M74 142.5H112V149.5H74Z" fill="${C.sage}"/><path d="M119 145.2L121 146L119 146.8Z" fill="${col}"/></g>`):'';

 const marks=g('marks',P.marks.map(mark).join(''));
 let sway=lay('back')+g('body',body,scale)+(P.sit?g('feet',toes(86)+toes(114)):'')+pencil+lay('mid')+head+lay('front');
 sway=g('sway',sway,`translate(0 ${P.sit}) rotate(${P.lean} 100 181)`);
 const shadow=`<ellipse class="shadow" cx="100" cy="${182+P.sit*0}" rx="${(40-P.hop*.9).toFixed(1)}" ry="4" fill="${dark?'#000':C.sand}" opacity="${dark?.35:P.hop||P.sit?.7:.45}"/>`;
 const hf=halo?`<filter id="${id}h" x="-10%" y="-10%" width="120%" height="120%"><feMorphology in="SourceAlpha" operator="dilate" radius="2.2" result="d"/><feFlood flood-color="${halo}"/><feComposite in2="d" operator="in" result="o"/><feMerge><feMergeNode in="o"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`:'';
 const out=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${W}">${bg}${hf}${shadow}<g class="mochi" transform="translate(0 ${-P.hop})"${halo?` filter="url(#${id}h)"`:''}>${feet}${sway}</g>${marks}</svg>`;
 return out;

 function mark(m){const [k,x,y,s=1,a=0]=m,T=`translate(${x} ${y}) rotate(${a}) scale(${s})`,c=dark&&m[5]===C.sage?'#A8C9B3':m[5]||(dark?C.cream:col);switch(k){
  case 'zz':return g('mark zz',`<path d="M0 0H9L0 10H9" fill="none" stroke="${c}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M13 -12H19L13 -5H19" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity=".75"/>`,T);
  case 'bang':return g('mark bang',`<path d="M-2.6 -14Q0 -16 2.6 -14L1 2Q0 3.4 -1 2Z" fill="${c}"/><circle cx="0" cy="8" r="2.4" fill="${c}"/>`,T);
  case 'spark':return g('mark spark',`<path d="M0 -8Q1 -1 8 0Q1 1 0 8Q-1 1 -8 0Q-1 -1 0 -8Z" fill="${c}"/>`,T);
  case 'dot':return g('mark dot',`<circle r="2.2" fill="${c}"/>`,T);
  case 'motion':return g('mark motion',[[0,0,10],[3,7,7]].map(([dx,dy,l])=>`<path d="M${dx} ${dy}q${l/2} -3 ${l} 0" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round"/>`).join(''),T);
  case 'arc':return g('mark motion',`<path d="M0 0A16 16 0 0 1 10 -12" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round"/><path d="M-6 -2A22 22 0 0 1 6 -19" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" opacity=".6"/>`,T);
  default:return ''}}
}

// Purpose-drawn Mochi head for small sizes (mini player disc, toolbar icon). 40x40 units, head centred.
// mood: eyes, tilt and look; icon:true thickens everything for 16px.
const FACE={idle:{tilt:8,look:[1,0]},working:{tilt:-6,look:[-1,1.4]},focus:{tilt:3,eyes:'half',look:[0,1]},break:{tilt:-10,eyes:'closed'},nudging:{tilt:-7,look:[0,-1],beak:'open'},celebrating:{tilt:7,eyes:'happy'}};
function face(m={},look=LOOK,{icon=false,cy=22.4,rx=16,ry=13.8,cheeks=!icon}={}){
 const P={tilt:0,look:[0,0],eyes:'open',beak:'closed',...m},col=look.col,id='f'+(uid++),[lx,ly]=P.look;
 const hd=ring(20,cy,rx,ry,t=>1+.12*bump(t,28,32)+.12*bump(t,152,32));
 const lw=icon?[3.4,3.1]:[2.5,1.7],o=[];
 o.push(`<path d="${poly(hd)}" fill="${C.cream}"/>`);
 const cap=icon?cy-5.2:cy-6.6,top=cy-ry-2;
 o.push(`<clipPath id="${id}c"><path d="${poly(hd)}"/></clipPath><path clip-path="url(#${id}c)" d="M0 ${top}H40V${cap+2.4}C33 ${cap+2.8} 27 ${cap} 20 ${cap}C13 ${cap} 7 ${cap+2.8} 0 ${cap+2.4}Z" fill="${C.sand}"/>`);
 o.push(line(hd,q=>q.y<cy?lw[0]+.5*Math.sin(q.t*6.2832*2):lw[1]+.3*Math.sin(q.t*6.2832*3),col,true));
 const g=icon?8.6:7.2,ey=cy+(icon?.6:1.8)+ly,er=icon?[2.4,3.9]:[1.45,2.7];
 if(cheeks)for(const q of[-1,1])o.push(`<ellipse cx="${20+q*(g+3.4)+lx*.4}" cy="${cy+5.6}" rx="2.4" ry="1.4" fill="${C.blush}"/>`);
 for(const q of[-1,1]){const x=20+q*g+lx,y=ey,a=icon?3:2.4,sw=icon?2.2:1.5;
  if(P.eyes==='open')o.push(`<ellipse cx="${x}" cy="${y}" rx="${er[0]}" ry="${er[1]}" fill="${col}"/>`);
  else if(P.eyes==='half')o.push(`<path d="M${x-er[0]*1.45} ${y}Q${x} ${y-1} ${x+er[0]*1.45} ${y}A${er[0]*1.45} ${er[1]*.75} 0 0 1 ${x-er[0]*1.45} ${y}Z" fill="${col}"/>`);
  else o.push(`<path d="M${x-a} ${y+(P.eyes==='happy'?1:-.4)}Q${x} ${y+(P.eyes==='happy'?-2.6:2.4)} ${x+a} ${y+(P.eyes==='happy'?1:-.4)}" fill="none" stroke="${col}" stroke-width="${sw}" stroke-linecap="round"/>`)}
 const bx=20+lx*.8,by=ey+(icon?1.8:.4)+ly*.2,k=icon?1.15:1,bw2=(icon?1.4:1.1);
 const bk=(dy,h)=>`<path d="M${bx-2.3*k} ${by+dy}Q${bx} ${by+dy-1.2*k} ${bx+2.3*k} ${by+dy}Q${bx+1.4*k} ${by+dy+h*k} ${bx} ${by+dy+h*k+.4}Q${bx-1.4*k} ${by+dy+h*k} ${bx-2.3*k} ${by+dy}Z" fill="${C.amber}" stroke="${col}" stroke-width="${bw2}" stroke-linejoin="round"/>`;
 if(P.beak==='open')o.push(`<ellipse cx="${bx}" cy="${by+3.4*k}" rx="${1.9*k}" ry="${1.7*k}" fill="${col}"/>`+bk(-.3,2.6)+`<path d="M${bx-1.5*k} ${by+3.9*k}Q${bx} ${by+3.3*k} ${bx+1.5*k} ${by+3.9*k}Q${bx} ${by+6*k} ${bx-1.5*k} ${by+3.9*k}Z" fill="${C.amber}" stroke="${col}" stroke-width="${bw2*.85}" stroke-linejoin="round"/>`);
 else o.push(bk(0,4.6));
 return `<g class="face" transform="rotate(${P.tilt} 20 ${cy+ry*.7})">${o.join('')}</g>`;}
const b64=s=>Buffer.from(s).toString('base64');
const img=(pose,w=200,look,opts)=>`<img width=${w} src="data:image/svg+xml;base64,${b64(mochi(pose,look,opts))}">`;

// the six moods
const MOODS={
 idle:{tilt:8,wl:4,wr:-3,lean:-1.5,look:[1.5,0]},
 working:{tilt:-6,hdy:3,wl:-48,wr:6,lean:2,look:[-2,3],pencil:true},
 focus:{tilt:3,sx:1.05,sy:.93,wl:-6,wr:-2,eyes:'half',look:[1,2.5],hdy:2,lean:-1},
 break:{tilt:-9,sit:10,sx:1.07,sy:.9,wl:-8,wr:-5,eyes:'closed',lean:1.5,marks:[['zz',140,40,1.1]]},
 // nudging and celebrating use the W1 Mitten wing, chosen by the owner on 2026-12-06
 nudging:{tilt:-8,wl:2,wr:{shape:'mitten',a:140,layer:'front',dx:-6,dy:5},look:[-1,-2],beak:'open',lean:-2,foot:'l',marks:[['bang',44,42,1.1,-12],['arc',158,92,1,30,C.sage]]},
 celebrating:{tilt:6,hop:12,sx:.96,sy:1.05,wl:{shape:'mitten',a:122,layer:'mid',dx:-4,dy:4},wr:{shape:'mitten',a:104,layer:'mid',dx:-4,dy:6},eyes:'happy',beak:'open',marks:[['spark',30,34,1,0,C.sage],['spark',168,26,.8,0,C.sage],['spark',184,66,.55,0,C.sage]]},
};
module.exports={SHAPES,face,FACE,mochi,img,b64,LOOK,POSE,MOODS,C,L,INK,BR};
