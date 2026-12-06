const {bird,peek,svg,L,INK,CORAL}=require('./bird.cjs');const fs=require('fs');
const z=L([[150,30],[164,28],[152,44],[167,42]],2.4,{n:60,jit:.3})+L([[172,12],[180,11],[173,20],[182,19]],1.8,{n:60,jit:.3});
const bang=L([[38,18],[40,40]],4.5,{jit:.3})+`<circle cx="41" cy="49" r="2.6" fill="${INK}"/>`;
const star=(x,y,r)=>L([[x,y-r],[x,y+r]],2,{jit:.2,color:'#C98F3A'})+L([[x-r,y],[x+r,y]],2,{jit:.2,color:'#C98F3A'});
const M={Idle:{},Working:{fx:-6,face:21,tilt:-5},Focus:{eyes:'squint',face:22,drop:5},Break:{eyes:'sleep',drop:9,tilt:-9,face:20,extra:z},Nudging:{eyes:'wide',face:10,tilt:9,wr:'up',bk:'open',extra:bang},Celebrating:{eyes:'happy',face:12,wl:'up',wr:'up',bk:'open',extra:star(152,24,8)+star(40,14,6)+star(176,100,5)}};
const fig=(t,h)=>`<figure>${h}<br><b>${t}</b></figure>`;
const pill=(n)=>`<div class=pill><span>${svg(bird({...M[n],extra:'',feet:false}),36,'46 8 108 108')}</span><i>18 min<small>Focus</small></i><u>❚❚</u></div>`;
fs.writeFileSync('b.html',`<meta charset=utf-8><style>body{margin:0;background:#f3eee1;font-family:Segoe UI;color:#2f4236}#x{padding:24px;width:1250px}.g{display:grid;grid-template-columns:repeat(6,1fr);gap:12px}figure{margin:0;background:#faf6ec;border-radius:16px;padding:14px 6px;text-align:center}b{font-size:17px}</style><div id=x><div class=g>${Object.keys(M).map(k=>fig(k,svg(bird(M[k]),176))).join('')}</div></div>`);
module.exports={M};
