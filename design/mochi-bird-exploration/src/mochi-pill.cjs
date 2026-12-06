// Sheet: 30px mini player (Mochi head in a mood disc) on light and dark pages, and the full bird on dark.
// node mochi-pill.cjs [out.png]
const {face,FACE,img,MOODS,LOOK:BASE,C}=require('./pose.cjs');const snap=require('./snap.cjs');
const LOOK={...BASE};
const T={light:{page:'#F3EEE1',pill:'#FAF6EC',text:'#2F4236',sub:'#5E6B60',border:'#D9CFB4',arc:'#55745F',warn:'#9A453C',track:'#D9CFB4'},
 dark:{page:'#1E1F22',pill:'#2F4236',text:'#F3EEE1',sub:'#C9C2AE',border:'rgba(217,207,180,.25)',arc:'#A8C9B3',warn:'#E7B6AE',track:'rgba(217,207,180,.3)'}};
const DISC={idle:'#E9E1CA',working:'#DCE7DD',focus:'#C8D8CC',break:'#DDE0DA',nudging:'#F1DCD4',celebrating:'#EFE2BF'};
// badge glyphs on a 12px badge, drawn in a 12x12 box
const GLYPH={focus:c=>`<circle cx="6" cy="6" r="3.3" fill="none" stroke="${c}" stroke-width="1.3"/><circle cx="6" cy="6" r="1.2" fill="${c}"/>`,
 break:c=>`<path d="M3.6 3.7H8.4L3.6 8.3H8.4" fill="none" stroke="${c}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`,
 nudging:c=>`<path d="M5.1 2.6Q6 2.1 6.9 2.6L6.4 7Q6 7.5 5.6 7Z" fill="${c}"/><circle cx="6" cy="9.1" r="1.05" fill="${c}"/>`,
 celebrating:c=>`<path d="M6 2Q6.5 5.5 10 6Q6.5 6.5 6 10Q5.5 6.5 2 6Q5.5 5.5 6 2Z" fill="${c}"/>`};
const BADGE={focus:'#5E7F6B',break:'#2F4236',nudging:null,celebrating:'#5E7F6B'},BADGE_DARK={focus:'#A8C9B3',break:'#D9CFB4',celebrating:'#A8C9B3'};
const disc=(mood,t,size=30)=>{const th=T[t],s=size;
 const ring=mood==='working'?`<svg class=ring viewBox="0 0 36 36"><circle cx="18" cy="18" r="16.6" fill="none" stroke="${th.track}" stroke-width="2.6"/><circle cx="18" cy="18" r="16.6" fill="none" stroke="${th.arc}" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="${(2*Math.PI*16.6*.62).toFixed(1)} 200" transform="rotate(-90 18 18)"/></svg>`
  :mood==='nudging'?`<svg class=ring viewBox="0 0 36 36"><circle cx="18" cy="18" r="16.6" fill="none" stroke="${th.warn}" stroke-width="2.6"/></svg>`:'';
 const bc=mood==='nudging'?th.warn:(t==='dark'?BADGE_DARK:BADGE)[mood];
 const badge=GLYPH[mood]?`<span class=badge style="background:${bc};border-color:${th.pill}"><svg viewBox="0 0 12 12">${GLYPH[mood](t==='dark'?'#2F4236':'#FAF6EC')}</svg></span>`:'';
 return `<span class=disc style="width:${s}px;height:${s}px">${ring}<svg class=face viewBox="0 0 40 40" style="background:${DISC[mood]}">${face(FACE[mood],LOOK)}</svg>${badge}</span>`;};
const pill=(mood,t)=>`<div class=cell><span class=pill style="background:${T[t].pill};color:${T[t].text};box-shadow:0 0 0 1px ${T[t].border},0 2px 8px rgba(0,0,0,${t==='dark'?.35:.08})">${disc(mood,t)}<span class=time>18:42</span></span><small style="color:${T[t].sub}">${mood}</small></div>`;
const moods=Object.keys(FACE);
const halo=c=>`filter:drop-shadow(1.6px 0 0 ${c}) drop-shadow(-1.6px 0 0 ${c}) drop-shadow(0 1.6px 0 ${c}) drop-shadow(0 -1.6px 0 ${c})`;
const DARK=[['A · As is','brown line, cream fill',{},{}],['B · Cream halo (pick)','thin cream edge round the bird',{halo:'#F3EEE1'},{}],['C · Light line','sand line instead of brown',{},{col:'#D9CFB4'}]];
const bird=(p,o={},lk={})=>`<img width=150 src="data:image/svg+xml;base64,${Buffer.from(require('./pose.cjs').mochi(p,{...LOOK,...lk},{vb:'0 10 200 190',dark:true,...o})).toString('base64')}">`;
const big=m=>`<div class=big><span class=disc style="width:120px;height:120px">${disc(m,'light',120).replace(/^<span class=disc[^>]*>/,'').replace(/<\/span>$/,'')}</span></div>`;
const html=`<meta charset=utf-8><style>body{margin:0;background:#e9e4d6;font-family:Segoe UI,system-ui,sans-serif;color:#2f4236}
#x{padding:22px;display:inline-flex;flex-direction:column;gap:12px;width:1160px}h2{margin:6px 0 -2px;font-size:22px}p{margin:0;font-size:14px}
.row{display:flex;gap:18px;padding:22px 24px;border-radius:16px;flex-wrap:wrap}.cell{display:flex;flex-direction:column;align-items:center;gap:6px}
.pill{display:inline-flex;align-items:center;gap:9px;height:38px;padding:0 15px 0 4px;border-radius:19px}.time{font-size:17px;font-weight:650;font-variant-numeric:tabular-nums;letter-spacing:.2px}
small{font-size:13px}.disc{position:relative;display:inline-block;flex:none}.disc>svg.face{width:100%;height:100%;border-radius:50%;clip-path:circle(50%);display:block}
.disc>svg.ring{position:absolute;inset:-14%;width:128%;height:128%}.badge{position:absolute;right:-4px;top:-4px;width:12px;height:12px;border-radius:50%;border:2px solid;display:block}.badge svg{display:block;width:12px;height:12px}
.big .disc .badge{width:40px;height:40px;border-width:6px;right:-12px;top:-12px}.big .disc .badge svg{width:40px;height:40px}
.birds{display:flex;gap:14px}.bc{text-align:center;padding:14px 10px 12px;border-radius:16px;width:270px}.bc b{display:block;font-size:16px}.bc small{display:block}</style><div id=x>
<h2>Mini player · 30px Mochi head, mood disc and badge</h2>
<div class=row style="background:${T.light.page}">${moods.map(m=>pill(m,'light')).join('')}</div>
<div class=row style="background:${T.dark.page}">${moods.map(m=>pill(m,'dark')).join('')}</div>
<p>Same pills at 4x, light, to check the drawing:</p>
<div class=row style="background:${T.light.page};gap:44px;padding:34px">${moods.map(big).join('')}</div>
<h2>Full bird on a dark page (#1E1F22)</h2>
<div class=birds>${DARK.map(([n,d,o,lk])=>`<div class=bc style="background:#1E1F22;color:#F3EEE1">${bird(MOODS.idle,o,lk)}${bird(MOODS.nudging,o,lk)}<b>${n}</b><small style="color:#C9C2AE">${d}</small></div>`).join('')}<div class=bc style="background:#2F4236;color:#F3EEE1">${bird(MOODS.break,{halo:'#F3EEE1'})}${bird(MOODS.celebrating,{halo:'#F3EEE1'})}<b>B on the forest panel</b><small style="color:#C9C2AE">#2F4236, the in-page surface</small></div></div>
</div>`;
snap(html,process.argv[2]||'../renders/mochi-pill.png',1300);
