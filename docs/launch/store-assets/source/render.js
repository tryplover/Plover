const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p=await b.newPage({viewport:{width:900,height:900},deviceScaleFactor:1});
const jobs=JSON.parse(process.argv[2]);
for(const [name,params,mood] of jobs){await p.goto('file://'+__dirname+'/bird.html?line='+(process.env.LINE||1)+'&mood='+(mood||'idle')+'&p='+encodeURIComponent(JSON.stringify(params)));await p.waitForTimeout(2500);
await p.locator('#c').screenshot({path:name,omitBackground:true});}
await b.close();})();
