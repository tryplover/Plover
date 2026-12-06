const fs=require('fs'),path=require('path'),{chromium}=require('@playwright/test');
const [,, dir, style]=process.argv;
const c=require(path.resolve(dir,'src',`zf_stroke_${style}_v2.cjs`));
(async()=>{const b=await chromium.launch({executablePath:process.env.PW_CHROMIUM_PATH});const p=await b.newPage({deviceScaleFactor:4});const bird={},face={};
for(const m of ['idle','working','focus','break','nudging','celebrating']){
 for(const [o,vb,w,h,inner] of [[bird,'12 0 174 190',128,140,c.draw(m,'d'+m)],[face,'0 0 100 100',60,60,c.glyph(m,'g'+m)]]){
  await p.setContent(`<body style="margin:0;background:transparent"><svg id=s viewBox="${vb}" width="${w}" height="${h}" style="display:block">${inner}</svg>`);
  o[m]='data:image/png;base64,'+(await p.locator('#s').screenshot({omitBackground:true})).toString('base64');
 }}
await b.close();
fs.writeFileSync('src/ui/components/art.ts',`export const bird: Record<string,string>=${JSON.stringify(bird)};\nexport const face: Record<string,string>=${JSON.stringify(face)};\n`);
})();
