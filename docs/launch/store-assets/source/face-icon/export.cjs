// Run from the repo root: pnpm --filter ./extension exec node ../docs/launch/store-assets/source/face-icon/export.cjs "$(cat docs/launch/store-assets/source/face-icon/settings.json)"
// Writes icon-{16,32,48,128,1024}.png, store-icon-128.png and plover-face.svg next to this file.
// Copy icon-16..128 into extension/public/icon/, store-icon-128.png and icon-1024.png (as logo-1024.png) into docs/launch/store-assets/.
const path=require('path');const {chromium}=require('module').createRequire(process.cwd()+'/')('@playwright/test');
const D={zoom:1.25,radius:230,border:30,eyeGap:350,eyeY:477,eyeSize:64,beakSize:98,beakY:462,beakLine:13,faceShift:0,capShift:0,capScale:1,cheeks:true,cheekGap:630,cheekY:590,cheekSize:96,cheekAlpha:0.65,face:'#F4F1EA',cap:'#DCCFBB',ink:'#6B5545',beak:'#E8A33D',blush:'#EBB9A6'};
const CAP=[[-150,1062.2],[120.6,554.2],[127.7,542.4],[134.8,527.4],[141.8,514.4],[148.9,502.7],[156.0,491.7],[163.0,481.1],[170.1,470.9],[177.1,461.2],[184.2,451.6],[191.3,442.1],[198.3,433.0],[205.4,424.4],[212.5,416.0],[219.5,408.0],[226.6,400.3],[233.6,392.9],[240.7,385.9],[247.8,379.5],[254.8,373.8],[261.9,368.7],[268.9,364.0],[276.0,359.9],[283.1,356.2],[290.1,353.2],[297.2,350.7],[304.3,348.7],[311.3,347.2],[318.4,346.1],[325.4,345.4],[332.5,345.1],[339.6,345.2],[346.6,345.6],[353.7,346.1],[360.8,346.7],[367.8,347.4],[374.9,348.1],[381.9,348.8],[389.0,349.4],[396.1,349.8],[403.1,349.9],[410.2,349.9],[417.2,349.6],[424.3,349.0],[431.4,348.0],[438.4,346.7],[445.5,345.0],[452.6,343.2],[459.6,341.1],[466.7,338.9],[473.7,336.5],[480.8,334.0],[487.9,331.4],[494.9,328.7],[502.0,326.1],[509.0,323.5],[516.1,321.2],[523.2,319.2],[530.2,317.4],[537.3,316.1],[544.4,315.0],[551.4,314.4],[558.5,314.2],[565.5,314.5],[572.6,315.2],[579.7,316.4],[586.7,318.2],[593.8,320.4],[600.9,323.1],[607.9,326.0],[615.0,329.4],[622.0,333.2],[629.1,337.3],[636.2,341.5],[643.2,346.1],[650.3,350.8],[657.3,355.5],[664.4,360.3],[671.5,365.1],[678.5,369.7],[685.6,374.2],[692.7,378.5],[699.7,382.6],[706.8,386.5],[713.8,390.2],[720.9,393.7],[728.0,396.6],[735.0,399.3],[742.1,401.9],[749.1,404.3],[756.2,406.4],[763.3,408.4],[770.3,410.5],[777.4,412.6],[784.5,414.9],[791.5,417.4],[798.6,420.2],[805.6,423.2],[812.7,426.9],[819.8,431.2],[826.8,436.0],[833.9,441.6],[841.0,448.1],[848.0,455.6],[855.1,464.4],[862.1,473.3],[865.7,476.4],[1150,810.5]];
function capPath(shift,scale){const vc=326.8;const q=CAP.map(([u,v])=>[(500+(u-500)*scale).toFixed(1),(vc+(v-vc)*scale+shift).toFixed(1)]);const f=q[0],l=q[q.length-1];return 'M-1000 -1000H2000V'+l[1]+'H'+l[0]+'L'+q.slice().reverse().map(t=>t[0]+' '+t[1]).join(' ')+'L'+f[0]+' '+f[1]+'H-1000Z'}
const p=Object.assign({},D,JSON.parse(process.argv[2]||'{}'));
const svg=(mult)=>{const eyeW=p.eyeSize,eyeH=p.eyeSize*94/64,beakW=p.beakSize,beakH=p.beakSize*166/98,cheekW=p.cheekSize,cheekH=p.cheekSize*80/96;const gTop=Math.min(p.eyeY-eyeH/2,p.beakY),gBot=Math.max(p.eyeY+eyeH/2,p.beakY+beakH+p.beakLine/2);const F=p.faceShift+500-(gTop+gBot)/2,eY=p.eyeY+F,bY=p.beakY+F,cY=p.cheekY+F;const r=beakW/2,cy=bY+r,ty=bY+beakH,d=Math.max(ty-cy,r+1),s=r/d,c=Math.sqrt(1-s*s);
const lx=(500-r*c).toFixed(1),rx=(500+r*c).toFixed(1),ly=(cy+r*s).toFixed(1);
const bw=p.border*mult,R=p.radius;
const cheeks=p.cheeks?`<ellipse cx="${500-p.cheekGap/2}" cy="${cY}" rx="${cheekW/2}" ry="${cheekH/2}" fill="${p.blush}" opacity="${p.cheekAlpha}"/><ellipse cx="${500+p.cheekGap/2}" cy="${cY}" rx="${cheekW/2}" ry="${cheekH/2}" fill="${p.blush}" opacity="${p.cheekAlpha}"/>`:'';
return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000"><defs><clipPath id="t"><rect width="1000" height="1000" rx="${R}"/></clipPath></defs>
<g clip-path="url(#t)"><g transform="translate(500 500) scale(${p.zoom}) translate(-500 -500)">
<rect x="-1000" y="-1000" width="3000" height="3000" fill="${p.face}"/>
<path d="${capPath(p.capShift,p.capScale)}" fill="${p.cap}"/>
${cheeks}
<ellipse cx="${500-p.eyeGap/2}" cy="${eY}" rx="${eyeW/2}" ry="${eyeH/2}" fill="${p.ink}"/><ellipse cx="${500+p.eyeGap/2}" cy="${eY}" rx="${eyeW/2}" ry="${eyeH/2}" fill="${p.ink}"/>
<path d="M${lx} ${ly}A${r} ${r} 0 1 1 ${rx} ${ly}L500 ${ty}Z" fill="${p.beak}" stroke="${p.ink}" stroke-width="${p.beakLine}" stroke-linejoin="round"/>
</g></g>${bw>0?`<rect x="${bw/2}" y="${bw/2}" width="${1000-bw}" height="${1000-bw}" rx="${Math.max(R-bw/2,0)}" fill="none" stroke="${p.ink}" stroke-width="${bw}"/>`:''}</svg>`};
(async()=>{const br=await chromium.launch({channel:'chrome'});const pg=await br.newPage({deviceScaleFactor:1});
// [canvas px, artwork px, border multiplier, file]; the store icon is 96 px artwork with 16 px transparent padding
for(const [S,A,m,f] of [[1024,1024,1,'icon-1024.png'],[128,128,40/30,'icon-128.png'],[48,48,55/30,'icon-48.png'],[32,32,65/30,'icon-32.png'],[16,16,80/30,'icon-16.png'],[128,96,40/30,'store-icon-128.png']]){await pg.setViewportSize({width:S,height:S});
 const o=(S-A)/2;
 await pg.setContent(`<html><body style="margin:0;background:transparent"><div style="position:absolute;left:${o}px;top:${o}px;width:${A}px;height:${A}px">${svg(m).replace('<svg ',`<svg width="${A}" height="${A}" style="display:block" `)}</div></body></html>`);
 await pg.screenshot({path:path.join(__dirname,f),omitBackground:true,clip:{x:0,y:0,width:S,height:S}});}
require('fs').writeFileSync(path.join(__dirname,'plover-face.svg'),svg(1));await br.close();})();
