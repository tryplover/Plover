const {bird,svg,M,V}=require('./solid.cjs'),fs=require('fs');const v=V['1 · Dome'];const A={bird:{},face:{}};
const u=x=>'data:image/svg+xml;base64,'+Buffer.from(x).toString('base64');
for(const n in M){const k=n.toLowerCase();A.bird[k]=u(svg(bird(v,M[n]),128,'6 4 188 205'));A.face[k]=u(svg(bird(v,{...M[n],extra:'',feet:false}),60,'30 22 140 140'))}
fs.writeFileSync('art-solid.ts',Object.entries(A).map(([k,o])=>`export const ${k}: Record<string,string>=${JSON.stringify(o)};`).join('\n'));
console.log('art bytes',fs.statSync('art-solid.ts').size);
