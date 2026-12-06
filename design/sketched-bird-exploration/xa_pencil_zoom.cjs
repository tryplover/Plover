const path=require('path');const {chromium}=require('playwright');const {MOODS}=require('./lib.cjs');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1200,height:420}});
const c=require(path.resolve(process.argv[2]));
const s=(m,i)=>`<svg viewBox="0 0 200 200" width="380" height="380" style="background:#fff">${c.draw(m,'z'+i)}</svg>`;
const ms=(process.argv[3]||'idle,nudging,celebrating').split(',');
await p.setContent(`<body style="margin:0;display:flex;gap:8px;background:#ddd">${ms.map(s).join('')}</body>`);
await p.screenshot({path:path.join(__dirname,'out',path.basename(process.argv[2],'.cjs')+'_zoom.png'),fullPage:true});await b.close();})();
