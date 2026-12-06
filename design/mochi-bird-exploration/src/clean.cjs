const fs=require('fs');let n=0;
// closed smooth curve through points
const cl=p=>{const N=p.length,g=i=>p[(i+N)%N];let d=`M${p[0]}`;for(let i=0;i<N;i++){const[a,b,c,e]=[g(i-1),g(i),g(i+1),g(i+2)];d+=`C${b[0]+(c[0]-a[0])/6} ${b[1]+(c[1]-a[1])/6} ${c[0]-(e[0]-b[0])/6} ${c[1]-(e[1]-b[1])/6} ${c[0]} ${c[1]}`}return d+'Z'};
const bump=(t,at,w)=>Math.exp(-((((t-at+540)%360-180)/w)**2));
const ring=(cx,cy,rx,ry,f=()=>1)=>Array.from({length:48},(_,i)=>{const t=i*7.5,a=t*Math.PI/180,m=f(t);return[cx+Math.cos(a)*rx*m,cy+Math.sin(a)*ry*m]});
const W={leaf:[[65,106],[53,114],[46,127],[47,142],[56,155],[66,145],[71,130],[71,114]],flare:[[66,107],[50,113],[36,124],[25,140],[28,149],[41,149],[55,142],[68,126]],sketch:[[72,90],[58,91],[46,104],[42,124],[47,144],[60,158],[70,150],[72,120]]};
function bird(o={}){const{head='mochi',eyes='A',wing='leaf',wc='#D9CFB4',cap='#D9CFB4',line='#2F4236',lw=3.6,body='#FAF6EC',blush='#EBC7B4',flat}=o;
 const S=`stroke="${line}" stroke-width="${flat?0:lw}" stroke-linejoin="round" stroke-linecap="round"`,ln=(d,w=lw,c=line)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`,sk=head==='sketch',id='h'+ ++n;
 const B=sk?ring(100,127,42,41):ring(100,130,45,37),hd=sk?ring(100,66,42,36):ring(100,74,52,44,t=>1+.14*bump(t,28,32)+.14*bump(t,152,32)),by=sk?168:167,fg=sk?20:16;
 const foot=x=>{const s=x<100?1:-1;return ln(`M${x} ${by-5}V${by+7}M${x} ${by+7}l${-s*8} 6M${x} ${by+7}l${-s*1} 8M${x} ${by+7}l${s*6} 5`,flat?4:lw*.9,flat?'#B9A97E':line)};
 const wp=`<path d="${cl(W[wing])}" fill="${wc}" ${S}/>`,wings=wp+`<g transform="matrix(-1 0 0 1 200 0)">${wp}</g>`;
 const y=sk?74:88,g=sk?17:eyes==='D'?31:23;
 const eye=x=>eyes==='D'?`<circle cx="${x}" cy="${y+1}" r="4.2" fill="${flat?'#2F4236':line}"/>`:`<ellipse cx="${x}" cy="${y}" rx="${sk?3.6:4.4}" ry="${sk?5.8:6.6}" fill="${flat?'#2F4236':line}"/>`;
 const bk=`<path d="M${95} ${y+3}Q100 ${y-1} 105 ${y+3}Q104 ${y+10} 100 ${y+15}Q96 ${y+10} 95 ${y+3}Z" fill="#E3B55B" stroke="${line}" stroke-width="${flat?0:lw*.65}" stroke-linejoin="round"/>`;
 const cheeks=blush?[-1,1].map(s=>`<ellipse cx="${100+s*(g+(sk?4:8))}" cy="${y+(sk?11:14)}" rx="6.5" ry="3.8" fill="${blush}"/>`).join(''):'';
 const capD=sk?'M0 0H200V60C150 60 130 48 100 48C70 48 50 60 0 60Z':'M0 0H200V70C160 72 128 58 100 58C72 58 40 72 0 70Z';
 let h=`<path d="${cl(hd)}" fill="${body}"/>`+(cap?`<clipPath id="${id}"><path d="${cl(hd)}"/></clipPath><g clip-path="url(#${id})"><path d="${capD}" fill="${cap}"/></g>`:'');
 // the notebook bird has neck fluff where a chin line would be
 const ap=(t,k=1)=>[100+Math.cos(t*Math.PI/180)*42*k,66+Math.sin(t*Math.PI/180)*36*k].map(v=>+v.toFixed(1)).join(' ');
 h+=sk?ln('M'+Array.from({length:60},(_,i)=>ap(148+i*244/59)).join('L')+'L'+Array.from({length:15},(_,i)=>ap(36+i*112/15+3,i%2?.95:1.09)).join('L')+'L'+ap(148)):(flat?'':`<path d="${cl(hd)}" fill="none" ${S}/>`);
 const seam=flat&&!sk?`<path d="M52 108Q100 130 148 108Q140 122 100 124Q60 122 52 108Z" fill="#E6DEC8"/>`:'';
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="14 18 172 172" width="236" height="236">${sk?wings:''}${foot(100-fg)+foot(100+fg)}<path d="${cl(B)}" fill="${body}" ${S}/>${seam}${sk?'':wings}<g transform="rotate(${sk?0:2} 100 110)">${h+eye(100-g)+eye(100+g)+cheeks+bk}</g></svg>`;}
const fig=(t,d,x,bg)=>`<figure ${bg?`style="background:${bg}"`:''}>${x}<b>${t}</b><small>${d}</small></figure>`,h2=t=>`<h2>${t}</h2>`;
const c=bird;
fs.writeFileSync('b.html',`<meta charset=utf-8><style>body{margin:0;background:#e9e4d6;font-family:Segoe UI;color:#2f4236}#x{padding:24px;display:inline-grid;gap:14px;grid-template-columns:repeat(4,290px)}h2{grid-column:1/-1;margin:6px 0 -4px}figure{margin:0;background:#f3eee1;border-radius:16px;padding:14px 6px 16px;text-align:center}b{font-size:20px;display:block}small{font-size:15px}</style><div id=x>${
h2('Your sketch, in solid lines')+fig('Your sketch','the notebook photo','<img src="sketch.png" width=236 height=236 style="border-radius:12px">')+fig('S1 · Line only','same shape as yours',c({head:'sketch',wing:'sketch',cap:null,wc:'#FAF6EC'}))+fig('S2 · Colour','with cap and sand wings',c({head:'sketch',wing:'sketch'}))+fig('S3 · Sage wings','brand green',c({head:'sketch',wing:'sketch',wc:'#8FA998'}))
+h2('Mochi, in solid lines')+fig('M1 · 1 + A','darker wings, blank eyes',c())+fig('M2 · 1 + D','darker wings, eyes far apart',c({eyes:'D'}))+fig('M3 · 2 + A','sage wings',c({wc:'#8FA998'}))+fig('M4 · 4 + D','flared wings',c({wing:'flare',eyes:'D'}))
+h2('Line style, on Mochi')+fig('L1 · Thin','light and quiet',c({lw:2.2}))+fig('L2 · Thick','bold and simple',c({lw:5.4}))+fig('L3 · Soft brown','warm, low contrast',c({line:'#7A6A4C'}))+fig('L4 · No lines','colour only',c({flat:true,cap:'#CFC19A',wc:'#CFC19A'}),'#cfdcd2')}</div>`);
