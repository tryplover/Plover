// Screenshot an HTML file's #x element. Uses the extension's Playwright if present, else a global one.
let pw;try{pw=require('../../../extension/node_modules/@playwright/test')}catch{pw=require('playwright')}
module.exports=async(html,out,width=1600)=>{const fs=require('fs'),path=require('path');const f=path.join(require('os').tmpdir(),`mochi-${process.pid}-${Date.now()}.html`);fs.writeFileSync(f,html);
 const b=await pw.chromium.launch(process.env.PW_CHROMIUM_PATH?{executablePath:process.env.PW_CHROMIUM_PATH}:{});const p=await b.newPage({deviceScaleFactor:2,viewport:{width,height:900}});
 await p.goto('file://'+f);await p.locator('#x').screenshot({path:out});await b.close();fs.unlinkSync(f);};
