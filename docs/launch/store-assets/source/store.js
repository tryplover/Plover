const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1400,height:800},deviceScaleFactor:1});
const jobs=[['s1',1280,800],['s2',1280,800],['s3',1280,800],['s4',1280,800],['s5',1280,800],['small',440,280],['marquee',1400,560]];
for(const [k,w,h] of jobs){await p.goto(`${pathToFileURL(`${__dirname}/store.html`).href}?k=${k}&w=${w}&h=${h}`);await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(300);
await p.screenshot({path:`store/${k}.png`,clip:{x:0,y:0,width:w,height:h}});}
await b.close();})();
