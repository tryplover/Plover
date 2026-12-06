const {bird,peek,svg}=require('./bird.cjs'),{M}=require('./r2.cjs'),fs=require('fs'),{chromium}=require('../../../extension/node_modules/@playwright/test');
(async()=>{const b=await chromium.launch({executablePath:process.env.PW_CHROMIUM_PATH});const p=await b.newPage({deviceScaleFactor:4});
for(const mode of ['stand','peek']){const A={bird:{},face:{}};for(const n in M){const k=n.toLowerCase();for(const[o,vb,w,inner]of[[A.bird,mode==='peek'&&k==='idle'?'13 -23 174 190':'13 10 174 190',128,mode==='peek'&&k==='idle'?peek({}):bird(M[n])],[A.face,'44 14 112 112',60,bird({...M[n],extra:'',feet:false})]]){
await p.setContent(`<body style="margin:0;background:transparent"><div id=s style="display:inline-block;line-height:0;overflow:hidden">${svg(inner,w,vb)}</div>`);o[k]='data:image/png;base64,'+(await p.locator('#s').screenshot({omitBackground:true})).toString('base64')}}
fs.writeFileSync(`art-${mode}.ts`,Object.entries(A).map(([k,v])=>`export const ${k}: Record<string,string>=${JSON.stringify(v)};`).join('\n'))}
await b.close()})()
