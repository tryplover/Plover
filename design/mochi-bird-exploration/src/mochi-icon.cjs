// Sheet: toolbar icon at 16, 32 and 128px on light and dark toolbars, plus a 1x pixel preview.
// node mochi-icon.cjs [out.png]
const {face,LOOK:BASE,C}=require('./pose.cjs');
const LOOK={...BASE};
const fc=(bg)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="1.5 4.4 37 37">${bg||''}${face({},LOOK,{icon:true})}</svg>`;
const I=[['I1 · Face only','transparent, head fills the square',fc()],
 ['I2 · Sage disc','face on brand sage',`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="${C.sage}"/><g transform="translate(3.4 2.2) scale(.83)">${face({},LOOK,{icon:true})}</g></svg>`],
 ['I3 · Cream tile','rounded square, sand edge',`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect x="1" y="1" width="38" height="38" rx="9" fill="#F3EEE1" stroke="#D9CFB4" stroke-width="2"/><g transform="translate(3.4 2.2) scale(.83)">${face({},LOOK,{icon:true})}</g></svg>`]];
const src=s=>'data:image/svg+xml;base64,'+Buffer.from(s).toString('base64');
const TB=[['Chrome light','#F1F3F4','#DADCE0'],['Chrome dark','#35363A','#202124'],['Dark page','#1E1F22','#1E1F22']];
const row=([n,d,svg],i)=>`<div class=r><div class=lab><b>${n}</b><small>${d}</small></div>${TB.map(([t,bg])=>`<div class=tb style="background:${bg}"><img class=i16 width=16 height=16 src="${src(svg)}"><canvas data-s="${i}" width=16 height=16 class=px></canvas><img width=32 height=32 src="${src(svg)}"></div>`).join('')}<div class=tb style="background:#fff"><img width=128 src="${src(svg)}"></div></div>`;
const html=`<meta charset=utf-8><style>body{margin:0;background:#e9e4d6;font-family:Segoe UI,system-ui,sans-serif;color:#2f4236}#x{padding:22px;display:inline-flex;flex-direction:column;gap:12px}h2{margin:4px 0;font-size:22px}
.r{display:flex;gap:12px;align-items:center}.lab{width:170px}.lab b{display:block;font-size:17px}.lab small{font-size:13px}.tb{display:flex;gap:18px;align-items:center;padding:14px 18px;border-radius:14px;height:132px;box-sizing:border-box}
.px{width:96px;height:96px;image-rendering:pixelated;border-radius:4px}.hd{display:flex;gap:12px;font-size:13px}.hd span{text-align:center}</style><div id=x>
<h2>Toolbar icon · 16px real size, 16px blown up 6x (1x pixels), 32px · then 128px</h2>
<div class=hd><span style="width:170px"></span>${TB.map(([t])=>`<span style="width:${16+96+32+18*2+36}px">${t}</span>`).join('')}<span style="width:164px">store, 128px</span></div>
${I.map(row).join('')}</div>
<script>window.done=Promise.all([...document.querySelectorAll('canvas')].map(c=>new Promise(r=>{const im=new Image();im.onload=()=>{const x=c.getContext('2d');x.drawImage(im,0,0,16,16);r()};im.src=${JSON.stringify(I.map(i=>src(i[2])))}[c.dataset.s]})))</script>`;
let pw;try{pw=require('../../../extension/node_modules/@playwright/test')}catch{pw=require('playwright')}
(async()=>{const fs=require('fs'),f=require('path').join(__dirname,'b.html');fs.writeFileSync(f,html);
 const b=await pw.chromium.launch(process.env.PW_CHROMIUM_PATH?{executablePath:process.env.PW_CHROMIUM_PATH}:{});const p=await b.newPage({deviceScaleFactor:2,viewport:{width:1500,height:900}});
 await p.goto('file://'+f);await p.evaluate(()=>window.done);await p.locator('#x').screenshot({path:process.argv[2]||'../renders/mochi-icon.png'});await b.close()})();
