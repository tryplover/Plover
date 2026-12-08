function __bird8Shared() {
  if (window.__bird8S !== undefined) return window.__bird8S;
  const glc = document.createElement('canvas'); glc.width = 2; glc.height = 2;
  const gl = glc.getContext('webgl', { antialias: false, premultipliedAlpha: true, alpha: true });
  if (!gl) return (window.__bird8S = null);
  const vs = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const fs = `
precision highp float;
uniform vec2 R; uniform float T, TS, YAW, BOB, BLINK, LINEW, HAPPY, HATCH, SQ;
uniform vec3 INK; uniform float BOIL; uniform vec3 HO; uniform float LEAN, HROLL, WING, TUCK, WL, WR, WF, HEADONLY, ZOOM, CY, TAILW; uniform vec4 FEAT;
const vec3 CREAM=vec3(.957,.945,.918), SHADE=vec3(.860,.825,.765),
  BEAK=vec3(.890,.700,.470), BLUSH=vec3(.900,.760,.710), LEGO=vec3(.880,.610,.380), COLLAR=vec3(.780,.715,.625);
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float sdEll(vec3 p,vec3 r){float k0=length(p/r),k1=length(p/(r*r));return k0*(k0-1.)/k1;}
float sdCap(vec3 p,vec3 a,vec3 b,float r){vec3 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);return length(pa-ba*h)-r;}
float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
const vec3 HC=vec3(0.,.5,.04);
float sdTail(vec3 p,out float th){vec3 a=vec3(.26,-.46-.04*TUCK,-.2); vec3 dir=normalize(vec3(.9,-.32,-.3)); dir.xz=rot(TAILW)*dir.xz; dir.xy=rot(-.6*TAILW)*dir.xy;
  vec3 b=a+dir*.62; vec3 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); th=h; vec3 r=pa-ba*h; r.y*=1.5; return length(r)-mix(.13,.03,h*h);}
vec3 xf(vec3 p){
  p.y-=BOB; p.x-=LEAN*(p.y+1.04); p.y=(p.y+1.04)/SQ-1.04; p.xz*=mix(1.,1./SQ,.5);
  p.xz=rot(YAW)*p.xz; return p;}
vec4 parts(vec3 p){
  p=xf(p);
  float body=sdEll(p-vec3(0.,-.24-.04*TUCK,0.),vec3(.47*(1.+.14*TUCK),.56*(1.-.1*TUCK),.44*(1.+.08*TUCK)));
  if(HEADONLY>.5) body=1e3;
  float head=length(p-HC-HO)-.45;
  float bh=smin(body,head,.07);
  vec3 q=p; float wa=WING+(p.x>0.?WR:WL); q.x=abs(q.x);
  vec3 sh=vec3(.33+.06*TUCK,.1,-.03); q-=sh; q.xy=rot(wa)*q.xy; q.yz=rot(WF)*q.yz; q-=vec3(.42,-.2,-.03)-sh; q.xy=rot(-.1)*q.xy;
  float wing=sdEll(q,vec3(.15,.42,.3));
  if(HEADONLY>.5){vec3 w2=p-HC-HO; w2.x=abs(w2.x); w2-=vec3(.38,-.16,-.04); w2.xy=rot(.55+WING+(p.x>0.?WR:WL))*w2.xy; w2-=vec3(0.,-.1,0.); wing=sdEll(w2,vec3(.07,.14,.1));}
  float th; float tail=sdTail(p,th)+(FEAT.x>.5?0.:1e3)+HEADONLY*1e3; wing=min(wing,tail);
  vec3 hb=p-HC-HO; hb.xy=rot(HROLL)*hb.xy; vec3 b=hb-vec3(0.,-.1,.41); b.yz=rot(.5)*b.yz; b.x*=clamp(1.-(b.y+.07)*6.,.45,2.5);
  float beak=sdEll(b,vec3(.03,.07,.05));
  vec3 l=p; l.x=abs(l.x);
  float lr=FEAT.z>.5?.024:.007, tr=FEAT.z>.5?.017:.006;
  float leg=min(sdCap(l,vec3(.15,-.74,.05),vec3(.16,-1.,.08),lr),
            min(sdCap(l,vec3(.16,-1.,.08),vec3(.08,-1.03,.18),tr),sdCap(l,vec3(.16,-1.,.08),vec3(.24,-1.03,.18),tr)));
  leg+=step(.3,TUCK)*9.+HEADONLY*1e3;
  return vec4(bh,wing,beak,leg);
}
float map(vec3 p){vec4 d=parts(p);return min(min(d.x,d.y),min(d.z,d.w));}
vec3 nrm(vec3 p){vec2 e=vec2(.002,0);return normalize(vec3(map(p+e.xyy)-map(p-e.xyy),map(p+e.yxy)-map(p-e.yxy),map(p+e.yyx)-map(p-e.yyx)));}
void main(){
  vec2 fc=gl_FragCoord.xy;
  vec2 wob=vec2(noise(fc*.035+TS*7.1),noise(fc*.035+TS*3.7+9.))-.5;
  vec2 uv=(fc+wob*1.3*LINEW*BOIL-.5*R)/R.y*2.75*ZOOM;
  uv.y+=.17+CY;
  vec3 ro=vec3(uv,6.), rd=vec3(0.,0.,-1.);
  float t=0., md=1e9, tm=0.;
  bool hit=false;
  for(int i=0;i<90;i++){
    float d=map(ro+rd*t);
    if(d<md){md=d;tm=t;}
    if(d<.001){hit=true;break;}
    t+=d; if(t>12.)break;
  }
  float px=2.75*ZOOM/R.y;
  float lw=LINEW*px;
  vec4 col=vec4(0.);
  vec2 g=(uv-vec2(0.,-1.04))/vec2(.5*(1.+.3*TUCK),.07);
  if(HEADONLY<.5&&dot(g,g)<1.){float h=step(.5,fract((fc.x+fc.y)/6.))*HATCH;col=vec4(SHADE*mix(1.,.88,h),.55);}
  if(hit){
    vec3 p=ro+rd*t; vec3 n=nrm(p); vec4 d=parts(p);
    vec3 lp=xf(p); vec3 ln=n; ln.xz=rot(YAW)*ln.xz;
    vec3 base=CREAM; bool wingHit=d.y<min(d.x,d.z)+.0005;
    if(wingHit) base=SHADE;
    if(d.z<.003) base=BEAK;
    if(wingHit&&FEAT.x>.5){float tt; float dt=sdTail(lp,tt); if(dt<.006&&tt>.7) base=mix(SHADE,INK,.5);}
    bool legHit=d.w<.003;
    vec3 hp=lp-HC-HO; hp.xy=rot(HROLL)*hp.xy;
    if(!wingHit && d.z>.003 && hp.y>.11+.02*sin(hp.x*9.) && length(hp)<.47) base=SHADE;
    if(FEAT.y>.5 && !wingHit && d.z>.003 && length(hp)>.435 && lp.y>-.05 && lp.y<.05+.02*sin(lp.x*7.)) base=COLLAR;
    vec3 hd=normalize(hp);
    bool face=d.x<.003&&length(hp)<.47&&hd.z>0.&&!wingHit;
    float ex=abs(hd.x);
    vec2 cheek=vec2(ex-.52,hd.y+.12); if(face&&dot(cheek,cheek)<.012) base=mix(base,BLUSH,.65);
    float dif=dot(n,normalize(vec3(-.45,.6,.75)));
    float band=step(-.08,dif);
    float hatch=step(.62,fract((fc.x-fc.y)/5.5))*(1.-band)*HATCH;
    vec3 c=base*mix(.9,1.,band);
    c=mix(c,INK,hatch*.28);
    if(abs(d.y-d.x)<lw*.9 && d.z>.003) c=INK;
    vec2 eye=vec2(ex-.33,hd.y-.03);
    if(face){
      if(BLINK<.5){ if(dot(eye/vec2(1.,1.35),eye/vec2(1.,1.35))<.0042) c=INK; }
      else if(abs(eye.y)<.012&&abs(eye.x)<.06) c=INK;
    }
    if(HEADONLY<.5&&!wingHit&&lp.z>0.&&d.z>.003){
      for(int k=0;k<4;k++){
        float xi=-.13+.085*float(k);
        float cy=FEAT.y>.5?-.15:0.; vec2 a=vec2(xi-.03,cy-.05*xi*xi*10.), bb=vec2(xi+.015,cy+.07-.05*xi*xi*10.);
        vec2 pa=lp.xy-a, ba=bb-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);
        if(length(pa-ba*h)<lw*.42) c=INK;
      }
    }
    if(d.z<.003){ c=BEAK*mix(.9,1.,band); if(FEAT.w>.5){if(hp.y<-.128) c=mix(INK,BEAK,.15);} }
    if(legHit) c=FEAT.z>.5?LEGO*mix(.88,1.,band):INK;
    col=vec4(c,1.);
  }
  if(!hit && md<lw) col=vec4(INK,1.);
  float gr=hash(floor(fc))*.05-.025;
  col.rgb+=gr*col.a;
  gl_FragColor=vec4(col.rgb*col.a,col.a);
}`;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr); gl.useProgram(pr);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,3,-1,-1,3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(pr, n);
  const u = { R: U('R'), T: U('T'), TS: U('TS'), YAW: U('YAW'), BOB: U('BOB'), BLINK: U('BLINK'), LINEW: U('LINEW'), HAPPY: U('HAPPY'), HO: U('HO'), LEAN: U('LEAN'), HROLL: U('HROLL'), WING: U('WING'), HATCH: U('HATCH'), SQ: U('SQ'), TUCK: U('TUCK'), WL: U('WL'), WR: U('WR'), WF: U('WF'), HEADONLY: U('HEADONLY'), ZOOM: U('ZOOM'), CY: U('CY'), TAILW: U('TAILW'), FEAT: U('FEAT'), INK: U('INK'), BOIL: U('BOIL') };
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  return (window.__bird8S = { glc, gl, u, hex });
}
function startBird8(canvas, opts) {
  opts = opts || {};
  const S = __bird8Shared();
  if (!S) return () => {};
  const { glc, gl, u, hex } = S;
  const ctx = canvas.getContext('2d');
  let visible = true;
  const io = window.IntersectionObserver ? new IntersectionObserver(es => { visible = es[es.length - 1].isIntersecting; }) : null;
  if (io) io.observe(canvas);
  let squashAt = -9;
  canvas.__poke = () => { if (performance.now() - squashAt > 900) squashAt = performance.now(); };
  let raf = 0, last = -1, t0 = performance.now();
  const fpsOf = () => (opts.fps && opts.fps()) || 30;
  const still = opts.still || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const t = (now - t0) / 1000;
    const fps = fpsOf();
    const step = Math.floor(t * fps);
    if (step === last) return;
    last = step;
    const ts = opts.at != null ? opts.at : step / fps;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    if (!w || !h || (!visible && !still)) return;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    if (glc.width < w || glc.height < h) { glc.width = Math.max(glc.width, w); glc.height = Math.max(glc.height, h); }
    gl.viewport(0, 0, w, h);
    const mood = opts.mood ? opts.mood() : 'idle';
    const calm = mood === 'focus' || mood === 'peek' ? 0.6 : 1;
    const sq = (now - squashAt) / 1000;
    const duck = mood === 'peek' && sq < 0.7 ? -0.26 * Math.sin(Math.PI * sq / 0.7) : 0;
    const js = mood === 'peek' ? sq - 0.55 : sq;
    const jel = js > 0 && js < 1.6 ? Math.sin(js * Math.PI * 2 * 1.7) * Math.exp(-js * 4) : 0;
    const jelLag = js > 0.07 && js < 1.7 ? Math.sin((js - 0.07) * Math.PI * 2 * 1.7) * Math.exp(-(js - 0.07) * 3.4) : 0;
    const hop = mood === 'done' ? Math.pow(Math.abs(Math.sin(ts * 3.2)), 1.6) * 0.12 : 0;
    const hopLag = mood === 'done' ? Math.pow(Math.abs(Math.sin(ts * 3.2 - 0.35)), 1.6) * 0.12 : 0;
    const br = Math.sin(ts * 1.7 * calm), brLag = Math.sin(ts * 1.7 * calm - 0.9);
    const sw = Math.sin(ts * 0.5), swLag = Math.sin(ts * 0.5 - 0.8);
    let look = 0;
    if (mood === 'peek') { const c = ts % 11; look = c > 6 && c < 9.5 ? Math.sin(Math.PI * (c - 6) / 3.5) : 0; look = look * look * (3 - 2 * look); }
    const ss = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
    const bell = (x, a, b) => ss(0, a, x) * (1 - ss(b, 1, x));
    let A = { yaw: 0, roll: 0, hx: 0, hy: 0, hz: 0, bob: 0, wing: 0, sq: 1, blink: -1 };
    const ACTS = { hum: 6, blink: 2.4, peck: 5, loaf: 7, nap: 11 };
    let act = null, au = 0;
    const pose = opts.pose && opts.pose !== 'stand' ? opts.pose : null;
    const P = { tuck: 0, wl: 0, wr: 0, wf: 0, bob: 0 };
    if (pose === 'sit') {
      P.tuck = 1; P.bob = -0.25; A.roll = 0.06 * Math.sin(ts * 1.25 * calm); A.hx = 0.01 * Math.sin(ts * 1.25 * calm - 0.5); A.hy = -0.015;
      A.wing = 0.05; A.blink = (ts % 5.4) > 4.5 ? 1 : 0;
    } else if (pose === 'sprawl') {
      P.tuck = 2.3; P.bob = -0.27; const pad = Math.sin(ts * 1.6);
      P.wl = 0.95 + 0.07 * pad; P.wr = 0.95 - 0.07 * pad; P.wf = 0.35; A.hy = -0.11; A.hz = 0.07; A.roll = 0.06 * Math.sin(ts * 0.8);
      A.blink = (ts % 7) < 5.6 ? 1 : 0;
    } else if (pose === 'wave') {
      const c = ts % 4.4, on = bell(Math.min(1, c / 2.6), 0.18, 0.82);
      P.wr = (0.15 + 2.05 * on) + 0.32 * Math.sin(ts * 7.5) * on; A.roll = -0.08 * on; A.hx = 0.015 * on; A.sq = 1 + 0.015 * Math.sin(ts * 7.5) * on;
      A.blink = c > 3.2 && c < 3.45 ? 1 : 0;
    } else if (pose === 'point') {
      const k = Math.sin(ts * 2.2);
      P.wr = 1.5 + 0.06 * k; A.yaw = 0.35; A.hx = 0.02; A.roll = -0.05; A.hy = 0.006 * k; A.blink = (ts % 4.8) > 4.6 ? 1 : 0;
    } else if (pose === 'stretch') {
      const c = ts % 6.5, e = bell(Math.min(1, c / 3.4), 0.35, 0.7);
      A.sq = 1 + 0.08 * e; P.wl = P.wr = 0.75 * e; P.wf = -0.5 * e; A.hy = 0.04 * e; A.blink = e > 0.3 ? 1 : 0; A.roll = 0.04 * e;
    } else if (pose === 'tilt') {
      const c = ts % 6, side = c < 3 ? 1 : -1, k = c % 3, e = bell(k / 3, 0.18, 0.75);
      A.roll = 0.34 * side * e; A.hx = -0.035 * side * e; A.hy = -0.01 * e; A.yaw = 0.12 * side * e; A.blink = k > 2.55 && k < 2.72 ? 1 : 0;
    } else if (pose === 'curl') {
      const deep = Math.sin(ts * 2 * Math.PI / 3.4);
      P.tuck = 1.15; P.bob = -0.27; A.sq = 1 + 0.03 * deep; A.hy = -0.07 + 0.008 * deep; A.hz = 0.03; A.roll = 0.16; A.blink = 1; P.wf = 0.1;
    } else if (pose === 'turn') {
      const c = ts % 9, e = bell(Math.min(1, c / 6), 0.22, 0.78);
      A.yaw = 1.15 * e; A.hx = -0.02 * e; A.roll = 0.05 * e; A.blink = c > 6.3 && c < 6.5 ? 1 : 0;
    }
    if (pose) {}
    else if (opts.act) { const d = ACTS[opts.act] + 1.5; const c = ts % d; if (c < ACTS[opts.act]) { act = opts.act; au = c / ACTS[opts.act]; } }
    else if (mood === 'idle' || mood === 'nudge') {
      const plan = mood === 'nudge' ? [['rest', 3], ['hum'], ['rest', 2.5], ['blink'], ['rest', 3], ['peck'], ['rest', 2]] : [['rest', 4], ['hum'], ['rest', 2], ['blink'], ['rest', 3], ['peck'], ['rest', 2], ['loaf'], ['nap'], ['rest', 3]];
      const total = plan.reduce((n, p) => n + (p[1] || ACTS[p[0]]), 0);
      let c = ts % total;
      for (const p of plan) { const d = p[1] || ACTS[p[0]]; if (c < d) { if (p[0] !== 'rest') { act = p[0]; au = c / d; } break; } c -= d; }
    }
    if (act === 'hum') {
      const e = bell(au, .12, .88), t2 = au * ACTS.hum;
      const beat = Math.pow(Math.abs(Math.sin(Math.PI * t2 / 0.95)), 2), side = Math.sin(Math.PI * t2 / 0.95);
      const lag = Math.pow(Math.abs(Math.sin(Math.PI * (t2 - 0.12) / 0.95)), 2);
      A.sq = 1 - 0.035 * beat * e; A.hy = (0.02 * (beat - lag) - 0.012 * lag) * e; A.roll = 0.07 * side * e; A.hx = 0.012 * side * e;
      A.blink = e > 0.5 && (t2 % 1.9) > 1.55 ? 1 : -1;
    } else if (act === 'blink') {
      const e = bell(au, .3, .7);
      A.blink = au > 0.32 && au < 0.7 ? 1 : 0; A.hy = -0.018 * e; A.roll = 0.05 * e; A.sq = 1 - 0.012 * e;
    } else if (act === 'peck') {
      const e = bell(au, .1, .9), t2 = au * ACTS.peck;
      const k = (t2 % 1.25) / 1.25, dip = k < 0.35 ? Math.sin(Math.PI * k / 0.35) : 0;
      A.hy = -0.06 * dip * e - 0.02 * e; A.hz = 0.07 * dip * e + 0.03 * e; A.sq = 1 - 0.03 * dip * e; A.lean = 0;
      A.blink = dip > 0.6 ? 1 : 0;
    } else if (act === 'loaf') {
      const e = ss(0, 0.25, au), puff = Math.sin(Math.PI * Math.min(1, au / 0.25));
      A.sq = 1 - 0.09 * e; A.wing = 0.12 * puff; A.hy = -0.03 * e; A.blink = au > 0.45 && au < 0.6 ? 1 : 0;
    } else if (act === 'nap') {
      const e = 1 - ss(0.82, 1, au), t2 = au * ACTS.nap, deep = Math.sin(t2 * 2 * Math.PI / 3.2);
      A.sq = (1 - 0.09 * e) * (1 + 0.03 * deep * e); A.hy = -0.03 * e - 0.035 * ss(0, .15, au) * e + 0.01 * deep * e; A.roll = 0.1 * ss(0, .2, au) * e;
      A.blink = au < 0.9 ? 1 : 0;
    }
    gl.uniform2f(u.R, w, h); gl.uniform1f(u.T, t); gl.uniform1f(u.TS, 0);
    gl.uniform1f(u.YAW, (opts.yaw != null ? opts.yaw : 0) + sw * 0.02 * calm - look * 0.45 + A.yaw);
    if (opts.part === 'head') { P.bob = 0; P.tuck = 0; P.wl = P.wr = 0.12 * Math.max(0, Math.sin(ts * 1.7)) ; }
    gl.uniform1f(u.BOB, hop + duck + A.bob + P.bob);
    const ft = opts.feat || '';
    gl.uniform4f(u.FEAT, /tail/.test(ft) ? 1 : 0, /collar/.test(ft) ? 1 : 0, /legs/.test(ft) ? 1 : 0, /tip/.test(ft) ? 1 : 0);
    const fk = (ts + 0.7) % 3.6, flick = fk < 0.6 ? Math.sin(fk / 0.6 * Math.PI * 2) * Math.sin(fk / 0.6 * Math.PI) : 0;
    gl.uniform1f(u.TAILW, 0.22 * flick + 0.05 * Math.sin(ts * 0.9) + (pose === 'sprawl' ? 0.18 * Math.sin(ts * 1.6) : 0));
    gl.uniform1f(u.TUCK, P.tuck); gl.uniform1f(u.WL, P.wl); gl.uniform1f(u.WR, P.wr); gl.uniform1f(u.WF, P.wf);
    const ho = opts.part === 'head'; gl.uniform1f(u.HEADONLY, ho ? 1 : 0); gl.uniform1f(u.ZOOM, ho ? 0.47 : 1); gl.uniform1f(u.CY, ho ? 0.29 : 0); gl.uniform1f(u.HROLL, A.roll); gl.uniform1f(u.WING, A.wing);
    gl.uniform1f(u.LEAN, sw * 0.01 * calm);
    gl.uniform3f(u.HO, swLag * 0.012 * calm - look * 0.03 + A.hx, A.hy + brLag * 0.012 * calm + (jel - jelLag) * 0.09 + (hopLag - hop) * 0.6 + (mood === 'focus' ? -0.02 : 0), A.hz);
    gl.uniform1f(u.BLINK, A.blink >= 0 ? A.blink : (ts % 4.6) > 4.45 || mood === 'focus' && (ts % 9) > 6.5 ? 1 : 0);
    gl.uniform1f(u.LINEW, Math.max(2.2, Math.min(4.5, h / 90)) * ((opts.line && opts.line()) || 1));
    gl.uniform1f(u.BOIL, 0);
    gl.uniform1f(u.HAPPY, mood === 'done' ? 1 : 0);
    const small = canvas.clientHeight < 160;
    gl.uniform1f(u.HATCH, small || (opts.hatch && !opts.hatch()) ? 0 : 1);
    gl.uniform1f(u.SQ, (1 + br * 0.022 * calm) * (1 - 0.17 * jel) * A.sq);
    gl.uniform3fv(u.INK, hex((opts.ink && opts.ink()) || '#3B3530'));
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    ctx.clearRect(0, 0, w, h); ctx.drawImage(glc, 0, glc.height - h, w, h, 0, 0, w, h);
    if (still) cancelAnimationFrame(raf);
  }
  raf = requestAnimationFrame(frame);
  return () => { cancelAnimationFrame(raf); if (io) io.disconnect(); };
}
