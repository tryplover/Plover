const {chromium}=require('@playwright/test'),fs=require('fs');const S=process.argv[2]+'/shots';
const N={current:'Today',soft6b:'Soft 6B',scribble:'Scribble'};const K=Object.keys(N);
const img=(st,f,w)=>`<img src="file:///${S}/${st}/${f}.png" style="width:${w}px;border-radius:10px;border:1px solid #ccc;display:block">`;
const cols=f=>`<div style="display:grid;grid-template-columns:repeat(3,auto);gap:20px;justify-content:start">${K.map(k=>`<div><h2>${N[k]}</h2><div class=r>${f(k)}</div></div>`).join('')}</div>`;
const B={};
for(const t of ['light','dark']){
 B[`popup-${t}`]=cols(k=>img(k,`${t}-popup-idle`,290)+img(k,`${t}-popup-working`,290));
 B[`blocked-${t}`]=cols(k=>img(k,`${t}-blocked`,560));
 B[`page-${t}`]=cols(k=>img(k,`${t}-page`,620));
}
B.pills=['light','dark'].map(t=>cols(k=>['idle','working','focus','break','nudging','celebrating'].map(m=>img(k,`${t}-pill-${m}`,260)).join(''))).join('');
(async()=>{const b=await chromium.launch({executablePath:process.env.PW_CHROMIUM_PATH});const p=await b.newPage({deviceScaleFactor:1.5,viewport:{width:2000,height:600}});
for(const n in B){fs.writeFileSync(S+'/b.html',`<meta charset=utf-8><style>body{margin:0;background:#eceae4;font-family:Segoe UI}#x{padding:20px;display:inline-block}h2{margin:0 0 8px}.r{display:flex;gap:10px${n=='pills'?';display:grid;grid-template-columns:260px 260px':''}}</style><div id=x>${B[n]}</div>`);
await p.goto('file:///'+S+'/b.html');await p.locator('#x').screenshot({path:`${S}/board-${n}.png`});}await b.close()})();
