const {bird,peek,svg}=require('./soft.cjs'),{M}=require('./soft.cjs'),fs=require('fs'),{chromium}=require('../../../extension/node_modules/@playwright/test');
(async()=>{const b=await chromium.launch({executablePath:process.env.PW_CHROMIUM_PATH});const p=await b.newPage({deviceScaleFactor:4});
for(const mode of ['chick','ball']){const A={bird:{},face:{}};for(const n in M){const k=n.toLowerCase();for(const[o,vb,w,inner]of[[A.bird,k==='idle'?'13 -34 174 190':'13 4 174 190',128,k==='idle'?peek(mode,M.Idle):bird(mode,M[n])],[A.face,mode==='ball'?'34 36 132 132':'42 22 116 116',60,bird(mode,{...M[n],extra:'',feet:false})]]){
await p.setContent(`<body style="margin:0;background:transparent"><div id=s style="display:inline-block;line-height:0;overflow:hidden">${svg(inner,w,vb)}</div>`);o[k]='data:image/png;base64,'+(await p.locator('#s').screenshot({omitBackground:true})).toString('base64')}}
fs.writeFileSync(`art-${mode}.ts`,Object.entries(A).map(([k,v])=>`export const ${k}: Record<string,string>=${JSON.stringify(v)};`).join('\n'))}
await b.close()})()
