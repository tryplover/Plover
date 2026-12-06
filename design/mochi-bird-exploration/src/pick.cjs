// Decision sheet: Claude's suggested Mochi next to one-change alternatives.
const {bird,L,BR,INK}=require('./mochi.cjs');const snap=require('./snap.cjs');
const H8={hx:57,hh:49,hy:84,gap:26,bw:.8,bh:.74},H9={hx:46,hh:39,hy:82,gap:20,bw:1.18,bh:1};
const T2=[3.6,8],U3={e:[3.6,8],ey:-4};
const C=[['Suggested','H8 Baby · T2 eyes · V4 Brush · soft brown',{...L.V4,...H8,e:T2,col:BR},true],
 ['Ink green','same, ink green line',{...L.V4,...H8,e:T2,col:INK}],
 ['H9 Chubby','same, small head and wide body',{...L.V4,...H9,e:T2,col:BR}],
 ['U3 eyes','same, eyes taller and a little higher',{...L.V4,...H8,...U3,col:BR}],
 ['V7 Hand-drawn','same, hand-drawn line',{...L.V7,...H8,e:T2,col:BR}]];
const im=(o,w)=>`<img width=${w} src="data:image/svg+xml;base64,${bird(o)}">`;
const html=`<meta charset=utf-8><style>body{margin:0;background:#e9e4d6;font-family:Segoe UI,system-ui,sans-serif;color:#2f4236}#x{padding:22px;display:inline-grid;gap:12px;grid-template-columns:repeat(5,236px)}h2{grid-column:1/-1;margin:4px 0 -4px}figure{margin:0;background:#f3eee1;border-radius:16px;padding:12px 4px 10px;text-align:center}figure.s{outline:3px solid #5E7F6B}b{font-size:18px;display:block;margin-top:4px}small{font-size:14px}</style><div id=x><h2>Choose your Mochi: one change from the suggestion in each card</h2>${C.map(([n,d,o,s])=>`<figure class="${s?'s':''}">${im(o,200)}<b>${n}</b><small>${d}</small></figure>`).join('')}</div>`;
snap(html,process.argv[2]||'../renders/pick.png');
