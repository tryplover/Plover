const {chromium}=require('@playwright/test'),fs=require('fs');const S=process.argv[2]+'/shots';
const im=f=>`<img src="file:///${S}/${f}.png" style="width:330px;border-radius:12px;border:1px solid #bbb;display:block">`;
(async()=>{const b=await chromium.launch({executablePath:process.env.PW_CHROMIUM_PATH});const p=await b.newPage({deviceScaleFactor:1.5,viewport:{width:1500,height:600}});
const go=async(n,h)=>{fs.writeFileSync(S+'/b.html',`<meta charset=utf-8><style>body{margin:0;background:#e6e4de;font-family:Segoe UI}#x{padding:20px;display:inline-flex;gap:36px}h2{margin:0 0 8px}.r{display:flex;gap:12px;align-items:flex-start}</style><div id=x>${h}</div>`);await p.goto('file:///'+S+'/b.html');await p.locator('#x').screenshot({path:`${S}/sketch-${n}.png`})};
const pair=(t,s,th,f)=>`<div><h2>${t}</h2><div class=r>${im(`sketch/${s}-${th}-idle-${f}`)}${im(`sketch/${s}-${th}-working-${f}`)}</div></div>`;
for(const s of ['soft6b','scribble'])await go(s,pair('Light touch',s,'light','light')+pair('Full sketch',s,'light','full'));
await go('dark',pair('Soft 6B, full',"soft6b",'dark','full')+pair('Scribble, full','scribble','dark','full'));await b.close()})();
