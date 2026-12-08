// LOCKED SPEC (Dec 8 2026, from plover-bird-specs.json): the defaults below are the approved bird.
// Plover v8 bird: raymarched shapes, flat toon bands, hand-inked outline.
// Every dimension is a live parameter in window.PLOVER (see PLOVER_SCHEMA).
// startBird2(canvas, opts) -> stop()

var PLOVER_SCHEMA = [
  ['View', [
    ['yaw',      'Turn left/right (deg) · drag sideways', -180, 180, 1, -5],
    ['pitch',    'Tilt up/down (deg) · drag up/down', -80, 80, 1, -4],
  ]],
  ['Body', [
    ['bodyW',    'Width',              .30, .70, .005, 0.47],
    ['bodyH',    'Height (half)',      .30, .70, .005, 0.46],
    ['bodyD',    'Depth',              .25, .65, .005, 0.44],
    ['legLen',   'Leg length (visible)', .05, .45, .005, 0.2],
  ]],
  ['Body side shape (tail)', [
    ['bodyZ',    'Body back from head',  -.6, .3, .005, -0.19],
    ['tailLen',  'Tail point distance',    0, 1.8, .01, 1],
    ['tailY',    'Tail point height',     -1, .8, .01, -0.05],
    ['tailR',    'Tail root thickness',   .3, 1.1, .01, 0.95],
    ['tailRootZ','Narrowing starts (back)', 0, .8, .005, 0.38],
    ['tailRootY','Narrowing root height', -.5, .5, .01, 0.05],
    ['tailBlend','Tail blend',             0, .4, .005, 0.2],
    ['tailTip',  'Tail point sharpness',  .005, .1, .001, 0.015],
    ['legZ',     'Leg position (front/back)', -.7, .3, .005, -0.38],
  ]],
  ['Head', [
    ['headR',    'Radius',             .30, .60, .005, 0.45],
    ['headLift', 'Height above body top', -.10, .40, .005, 0.16],
    ['headZ',    'Forward offset',     -.15, .25, .005, 0.04],
    ['neck',     'Neck fillet (head-body blend)', 0, .30, .005, 0.18],
  ]],
  ['Markings (plover pattern)', [
    ['capLine',  'Cap edge at forehead',  -.2, .9, .01, 0.42],
    ['capBack',  'Cap edge at nape',      -1, .5, .01, -0.85],
    ['capCurve', 'Cap edge sweep',         .3, 3, .01, 1.4],
    ['capWave',  'Cap edge wave',           0, .08, .002, 0.056],
    ['neckClean','Clean neck (no shadow) size', 0, .25, .005, 0.1],
  ]],
  ['Wings (cupped)', [
    ['wingStyle','Style: 1 cupped, 0 old', 0, 1, 1, 1],
    ['cupShell', 'Thickness (sides)',    0, .30, .002, 0.12],
    ['cupPeak',  'Thickest point height', 0, .8, .01, 0.3],
    ['cupTop',   'Shoulder height',     -.2, .4, .005, 0.04],
    ['cupRound', 'Shoulder roundness',    0, .25, .005, 0.08],
    ['cupFront', 'Thickness (front/back)', 0, .30, .002, 0.08],
    ['cupW',     'Crescent width (front view)', .05, .8, .005, 0.44],
    ['cupWPeak', 'Crescent widest point', .1, .9, .01, 0.5],
    ['cupTipB',  'Crescent bottom tip',  -1.1, 0, .01, -0.92],
    ['cupTipT',  'Crescent top tip',       .3, 2, .01, 1.05],
    ['cupBulge', 'Crescent fullness',     .3, 4, .01, 2.4],
    ['cupDepth', 'Wrap toward front',    .6, 1.6, .01, 1.06],
    ['cupBack',  'Front opening depth', -.5, .4, .01, -0.05],
    ['cupEdge',  'Edge line weight',      0, 1.5, .05, 0.55],
  ]],
  ['Wing tips (meet the tail point)', [
    ['tipLen',   'Tip: past tail point',  -.3, .3, .005, 0.02],
    ['tipY',     'Tip: above tail point', -.4, .4, .005, 0.06],
    ['tipX',     'Tip spread (left/right)', 0, .4, .005, 0.06],
    ['tipR',     'Tip sharpness (radius)', .005, .12, .001, 0.02],
    ['tipRootR', 'Root thickness',        .1, .5, .005, 0.28],
    ['tipRootY', 'Root height',          -.6, .8, .01, 0.25],
    ['tipRootZ', 'Root position (front/back)', -.4, .2, .005, -0.12],
    ['tipRootX', 'Root spread',            0, .5, .005, 0.26],
    ['tipBlend', 'Blend into wing',        0, .3, .005, 0.12],
    ['tailCover','Wing thickness over tail', 0, .12, .002, 0.03],
    ['lowRise',  'Lower edge: rises from (front/back)', -1, 1.2, .01, 0],
    ['lowEndY',  'Lower edge: height at tip', -1.3, .8, .01, -0.3],
  ]],
  ['Back & tail (3D)', [
    ['backLineW','Inner outline weight (× outer)', .3, 2, .05, 1],
    ['lineGap',  'Depth-jump lines: threshold', .2, 3, .05, 1],
    ['lowEdgeThick','Wing lower edge: thickness', .005, .15, .002, 0.03],
    ['lowEdgeTaper','Wing lower edge: taper height', .02, .8, .01, 0.35],
    ['edgeRound','Wing edge rounding',          0, .2, .005, 0.08],
    ['backShX',  'Wing edge at shoulder: width', .2, 1.1, .01, 0.72],
    ['backShY',  'Wing edge at shoulder: height', .3, 1.4, .01, 0.97],
    ['backCY',   'Wings meet: point height', -.9, .5, .01, -0.28],
    ['tailFan',  'Tail fan between wings (0 off)', 0, 1, 1, 0],
    ['backPlate','Separate back plate (0 off)', 0, 1, 1, 0],
    ['bellyGap', 'Belly gap between wings underneath', 0, .8, .01, 0.3],
    ['backLowX', 'Tail fan: corner width',   .1, 1.2, .01, 0.62],
    ['backLowY', 'Tail fan: corner height', -1.2, -.2, .01, -0.68],
    ['backZ',    'Back region starts (front/back)', -1, .6, .01, -0.1],
    ['backThick','Back cover thickness',      .005, .1, .001, 0.015],
    ['backTail', 'Tail fan shade',              0, .6, .01, 0.18],
    ['bellyLine','Belly: brown stops above (height)', -1.3, 0, .01, -0.7],
    ['bellyShade','Belly shading (0 = pure white)', 0, 1, .01, 0],
  ]],
  ['Wings (old v8)', [
    ['wingW',    'Thickness',          .05, .30, .005, 0.15],
    ['wingH',    'Length',             .15, .60, .005, 0.36],
    ['wingD',    'Depth',              .10, .45, .005, 0.3],
    ['wingInset','Inset from body edge', -.10, .20, .005, 0.05],
    ['wingY',    'Height',             -.30, .30, .005, 0.04],
    ['wingZ',    'Forward offset',     -.25, .20, .005, -0.03],
    ['wingTilt', 'Tilt (deg)',          -30, 30, .5, -5.7],
  ]],
  ['Beak', [
    ['beakLen',  'Length',             .03, .16, .002, 0.07],
    ['beakW',    'Width',              .01, .08, .002, 0.038],
    ['beakT',    'Thickness',          .02, .10, .002, 0.05],
    ['beakY',    'Height on face',     -.30, .15, .005, -0.1],
    ['beakOut',  'Poke-out',           -.08, .10, .002, 0],
    ['beakAng',  'Angle (deg)',          0, 60, .5, 28.6],
    ['beakSharp','Sharp beak (0 = rounded)', 0, 1, 1, 1],
    ['beakTip',  'Tip roundness',        .001, .03, .001, 0.003],
  ]],
  ['Face', [
    ['eyeSep',   'Eye spacing',        .15, .55, .005, 0.425],
    ['eyeY',     'Eye height',         -.20, .25, .005, -0.005],
    ['eyeR',     'Eye size',           .03, .12, .002, 0.088],
    ['eyeTall',  'Eye tallness',        .8, 2.0, .01, 1.35],
    ['cheekSep', 'Cheek spacing',      .30, .75, .005, 0.66],
    ['cheekY',   'Cheek height',       -.35, .10, .005, -0.19],
    ['cheekR',   'Cheek size',          0, .20, .002, 0.092],
    ['cheekAmt', 'Cheek strength',      0, 1, .01, 0.65],
  ]],
  ['Chest marks', [
    ['chestOn',  'Show neck marks (0 off)', 0, 1, 1, 0],
    ['chestN',   'Count (0 = fill between wings)', 0, 16, 1, 0],
    ['chestY',   'Offset from neck edge (+ down)', -.15, .2, .005, 0],
    ['chestGap', 'Spacing',            .04, .14, .002, 0.1],
    ['chestSpan','Fill: how close to the wings', .3, 1, .01, 0.85],
    ['chestLen', 'Length',             .02, .14, .002, 0.07],
  ]],
  ['Legs & feet', [
    ['legSep',   'Spacing',            .05, .30, .005, 0.15],
    ['legThick', 'Thickness',         .003, .02, .0005, 0.007],
    ['toeSpread','Toe spread',           0, .15, .002, 0.095],
    ['toeFwd',   'Toe forward',          0, .20, .002, 0.1],
    ['toeMid',   'Middle toe length (×)', 0, 2.5, .05, 1.4],
  ]],
  ['Frame & line', [
    ['zoom',     'Zoom out',           2.0, 4.0, .01, 2.75],
    ['frameY',   'Frame Y',            -.40, .60, .005, 0.17],
    ['peekAnchor','Peek: keep head in place', 0, 1, 1, 1],
    ['autoCenter','Keep centred when turned', 0, 1, 1, 1],
    ['line',     'Line weight ×',       .4, 2.5, .05, 1],
    ['shadowW',  'Shadow width',         0, .9, .01, 0.5],
    ['shadowH',  'Shadow height',        0, .2, .005, 0.07],
    ['hatch',    'Hatching',             0, 1, 1, 1],
  ]],
  ['Shading & quality', [
    ['shadeSoft',    'Light/shadow edge softness', 0, .3, .005, 0.05],
    ['shadeWarm',    'Shadow warmth',              0, 1, .01, 0.7],
    ['contactShadow','Contact shadow (joins)',     0, .6, .01, 0.15],
    ['rimLight',     'Rim light',                  0, .6, .01, 0.25],
    ['supersample',  'Supersampling (0 = auto)',   0, 2, .25, 0],
  ]],
  ['Motion', [
    ['breathe',  'Breathing',            0, .08, .002, 0.022],
    ['sway',     'Sway',                 0, .2, .005, 0.06],
    ['lean',     'Lean',                 0, .1, .002, 0.035],
    ['jelly',    'Tap squash',           0, .4, .005, 0.17],
    ['blinkEvery','Blink every (s)',     1.5, 10, .1, 4.6],
    ['speed',    'Speed ×',             0, 3, .05, 1],
  ]],
];
var PLOVER_COLORS = [
  ['cream', 'Body',  '#F4F1EA'],
  ['shade', 'Wing & cap', '#DCCFBB'],
  ['beakC', 'Beak',  '#E8A33D'],
  ['blush', 'Cheek', '#EBB9A6'],
];
var PLOVER_DEFAULTS = (function () {
  var d = {};
  PLOVER_SCHEMA.forEach(function (g) { g[1].forEach(function (r) { d[r[0]] = r[5]; }); });
  PLOVER_COLORS.forEach(function (c) { d[c[0]] = c[2]; });
  return d;
})();
// Original v8 numbers, for "Compare to original".
var PLOVER_ORIGINAL = Object.assign({}, PLOVER_DEFAULTS, { bodyH: .56, headLift: .18, wingH: .42, neck: .07, chestY: .24, wingStyle: 0, yaw: 6.9, bodyZ: 0, tailLen: 0, legZ: 0, autoCenter: 0, chestOn: 1, chestN: 4, chestGap: .085, chestY: .20, beakSharp: 0, capLine: .24, capBack: .24 });
window.PLOVER = window.PLOVER || Object.assign({}, PLOVER_DEFAULTS);
try { var saved = JSON.parse(localStorage.getItem('plover.bird.v8') || 'null'); if (saved) { if (saved.yaw === 6.9) delete saved.yaw; if (!saved.__v || saved.__v < 3) ['browW','browAmt','browSide','collarW','collarFront','bandW','bandAmt','bandGap','bandY','capLine','capBack','capCurve','capWave'].forEach(function (k) { delete saved[k]; }); if (!saved.__v || saved.__v < 7) saved = {}; /* v5: settings locked in; earlier tweaks are discarded */ Object.assign(window.PLOVER, saved); } } catch (e) {}

function ploverDerived(P) {
  var feetY = -1.0;
  var bodyBottom = feetY + P.legLen;
  var bodyCY = bodyBottom + P.bodyH;
  var headY = bodyCY + P.bodyH + P.headLift;
  return { feetY: feetY, bodyBottom: bodyBottom, bodyCY: bodyCY, headY: headY, legTop: bodyBottom + .06 };
}

function startBird2(canvas, opts) {
  opts = opts || {};
  const gl = canvas.getContext('webgl', { antialias: false, premultipliedAlpha: true, alpha: true });
  if (!gl) return () => {};
  const vs = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const fs = `
precision highp float;
uniform vec2 R; uniform float T, TS, YAW, BOB, BLINK, LINEW, HAPPY, HATCH, SQ;
uniform vec3 INK; uniform float BOIL; uniform vec3 HO; uniform float LEAN; uniform float VIEWX, PITCH, PIV;
uniform vec3 BODY; uniform float BODYCY, HEADR, NECK; uniform vec3 HC;
uniform vec3 WINGP, WINGR; uniform float WINGT;
uniform vec4 CUP; uniform vec3 CUP2; uniform vec4 CUP3; uniform float CUP4, CUPE; uniform vec2 CUP5;
uniform vec4 TIPA, TIPB; uniform vec3 TIPC; uniform vec2 LOWE;
uniform float BODYZ, LEGZ; uniform vec4 BACKL, BACKY, BACKZ; uniform vec2 BELLY; uniform float GAPK; uniform vec2 EDGT, GAPB; uniform float CHESTS; uniform vec2 BEAKS; uniform vec4 LOOK; uniform float CHESTON; uniform float NECKC; uniform vec4 TAIL; uniform float TAILT; uniform vec2 TAIL2;
uniform vec3 BEAKP, BEAKR; uniform float BEAKA;
uniform vec4 LEG; uniform vec2 TOE; uniform float TOEM;
uniform vec4 EYE, CHEEK, CHEST; uniform vec2 CAP, VIEW, SHAD;
uniform vec4 CAPB;
uniform vec3 CREAM, SHADE, BEAK, BLUSH;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float sdEll(vec3 p,vec3 r){float k0=length(p/r),k1=length(p/(r*r));return k0*(k0-1.)/k1;}
float sdEll2(vec2 p,vec2 r){float k0=length(p/r),k1=length(p/(r*r));return k0*(k0-1.)/k1;}
float sdCap(vec3 p,vec3 a,vec3 b,float r){vec3 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);return length(pa-ba*h)-r;}
float smin(float a,float b,float k){k=max(k,1e-4);float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
float smax(float a,float b,float k){return -smin(-a,-b,k);}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
vec3 xf(vec3 p){
  p.y-=PIV; p.yz=rot(PITCH)*p.yz; p.y+=PIV;
  p.y-=BOB; p.x-=LEAN*(p.y+1.04); p.y=(p.y+1.04)/SQ-1.04; p.xz*=mix(1.,1./SQ,.5);
  p.xz=rot(YAW)*p.xz; return p;}
float sdRoundCone(vec3 p,vec3 a,vec3 b,float r1,float r2){
  vec3 ba=b-a; float l2=dot(ba,ba); float rr=r1-r2; float a2=l2-rr*rr; float il2=1./l2;
  vec3 pa=p-a; float y=dot(pa,ba); float z=y-l2; vec3 xv=pa*l2-ba*y; float x2=dot(xv,xv);
  float y2=y*y*l2; float z2=z*z*l2; float k=sign(rr)*rr*rr*x2;
  if(sign(z)*a2*z2>k) return sqrt(x2+z2)*il2-r2;
  if(sign(y)*a2*y2<k) return sqrt(x2+y2)*il2-r1;
  return (sqrt(x2*a2*il2)+y*rr)*il2-r1;
}
// Wing shell: the body ellipsoid, widened and lifted so it is widest higher up,
// with its bottom landing on the body's bottom (flush).
float shellSD(vec3 p){
  float lift=CUP3.y*BODY.y;
  vec3 c=vec3(0.,BODYCY+lift,0.);
  vec3 r=vec3(BODY.x+CUP.x, BODY.y+lift, BODY.z*CUP2.y+CUP3.z);
  float lifted=sdEll(p-c,r);
  float cap=sdEll(p-vec3(0.,BODYCY,0.),vec3(BODY.x,BODY.y,BODY.z*CUP2.y)+vec3(CUP.x,CUP5.x,CUP3.z));
  float k=CUP5.y; float h=clamp(.5-.5*(cap-lifted)/max(k,1e-4),0.,1.);
  float sh=mix(cap,lifted,h)+k*h*(1.-h);
  // wing tips reaching past the back
  vec3 q=vec3(abs(p.x),p.y,p.z);
  float tip=sdRoundCone(q,TIPA.xyz,TIPB.xyz,TIPA.w,TIPB.w);
  sh=smin(sh,tip,TIPC.x);
  if(TAIL.y<-.02){
    // wings cover the tail too, so wings and tail meet in one point
    float tl=sdRoundCone(p,vec3(0.,BODYCY+TAIL2.y,TAIL2.x),vec3(0.,TAIL.x,TAIL.y),TAIL.z+TIPC.y,TAILT+TIPC.y*.5);
    sh=smin(sh,tl,TAIL.w);
  }
  return sh;
}
// Opening in the front of the shell. Its edge is the wing's outer outline moved
// inward by the crescent width, so the inner line curves with the outer one.
float silX(float y){
  float lift=CUP3.y*BODY.y;
  float a=(y-BODYCY-lift)/(BODY.y+lift), b=(y-BODYCY)/(BODY.y+CUP5.x);
  return smin((BODY.x+CUP.x)*sqrt(max(0.,1.-a*a)), (BODY.x+CUP.x)*sqrt(max(0.,1.-b*b)), .06);
}
float cutSD(vec3 p){
  float yn=(p.y-BODYCY)/BODY.y;
  float t=clamp((yn-CUP.z)/(CUP.w-CUP.z),0.,1.);
  float pk=CUP4;
  float bump=t<pk ? sin(1.5708*t/pk) : cos(1.5708*(t-pk)/(1.-pk));
  bump=pow(max(bump,0.),1./CUP2.z);
  float w=CUP.y*BODY.x*bump;
  return (abs(p.x)-(silX(p.y)-w))*.7;
}
float lowSD(vec3 p){
  // wing's lower edge: along the bottom at the front, rising toward the tip at the back
  float zf=LOWE.x, zb=TIPB.z;
  float t=1.-smoothstep(zb,zf,p.z);
  float ye=mix(BODYCY-BODY.y*1.3,LOWE.y,t);
  return (p.y-ye)*.6;
}
float innerX(float y){   // x of the wing's inner (crescent) edge at height y, front view
  float yn=(y-BODYCY)/BODY.y;
  float t=clamp((yn-CUP.z)/(CUP.w-CUP.z),0.,1.);
  float pk=CUP4;
  float bump=t<pk ? sin(1.5708*t/pk) : cos(1.5708*(t-pk)/(1.-pk));
  bump=pow(max(bump,0.),1./CUP2.z);
  return silX(y)-CUP.y*BODY.x*bump;
}
float openSD(vec3 p){ return max(cutSD(p),CUP3.w-p.z); }
// Back region of each wing (q.x>=0 side): right of the shoulder->meeting-point line,
// above the meeting-point->lower-corner line. Only applies behind z=BACKY.w.
float wingBackSD(vec3 q){
  vec2 S=vec2(BACKY.x*BODY.x,BODYCY+BACKY.y*BODY.y);
  vec2 C=vec2(0.,BODYCY+BACKY.z*BODY.y);
  vec2 L=vec2(BACKZ.x*BODY.x,BODYCY+BACKZ.y*BODY.y);
  vec2 d1=C-S, d2=L-C;
  float s1=dot(q.xy-S,normalize(vec2(d1.y,-d1.x)));
  float s2=dot(q.xy-C,normalize(vec2(d2.y,-d2.x)));
  s2=min(s2,L.x-q.x);   // the tail-fan edge stops at its corner
  if(BACKL.x<.5) s2=-1e3; // no tail-fan cut: the wings meet and run on to the tail point
  float inside=max(s1,s2);
  // fade the back cut in gradually toward the front, so there is no step
  return (inside-max(0.,q.z-BACKY.w*BODY.z)*3.)*.32;   // scaled so it never overstates the distance
}
vec4 EX;   // extra parts from the last parts() call: head, body, back cover, -
vec4 parts(vec3 p){
  p=xf(p);
  vec3 pb=p-vec3(0.,0.,BODYZ);
  float body=sdEll(pb-vec3(0.,BODYCY,0.),BODY);
  // teardrop: body narrows back into the tail point
  if(TAIL.y<-.02){
    float tail=sdRoundCone(pb,vec3(0.,BODYCY+TAIL2.y,TAIL2.x),vec3(0.,TAIL.x,TAIL.y),TAIL.z,TAILT);
    body=smin(body,tail,TAIL.w);
  }
  float head=length(p-HC-HO)-HEADR;
  float bh=smin(body,head,NECK);
  float back=1e3;
  vec3 q=p; q.x=abs(q.x);
  float wing;
  if(CUP2.x>.5){
    float shell=shellSD(pb);
    // over the back half the wing never sinks flush into the body, so its edges are real cut edges
    shell=min(shell,body-EDGT.x*smoothstep(.1,-.15,pb.z));
    vec3 qb=vec3(abs(pb.x),pb.y,pb.z);
    float kr=BACKL.y;
    wing=smax(smax(shell,-openSD(pb),kr),wingBackSD(qb),kr);
    wing=smax(wing,-lowSD(pb),kr);
    // keep the two wings apart underneath, so the white belly runs between them
    float gw=GAPB.x*BODY.x*smoothstep(BODYCY-.05*BODY.y,BODYCY-.55*BODY.y,pb.y);
    wing=smax(wing,gw-abs(pb.x),kr);
    // taper the wing toward its lower edge so it hugs the body there instead of ending in a thick flat cut
    float abv=lowSD(pb)/.6;
    float thk=mix(EDGT.x,1.,smoothstep(0.,EDGT.y,abv));
    wing=max(wing,body-thk);
    // thin brown cover over the back and tail; the wings sit proud of it
    float zb=BACKY.w*BODY.z;
    float th=BACKZ.z*(1.-smoothstep(zb-.12,zb+.12,pb.z));
    back=max(max(body-th,pb.z-(zb+.12)),max((BODYCY+BELLY.x*BODY.y)-pb.y,-(lowSD(pb)-.6*EDGT.y*1.2)));   // stays tucked under the wing's lower edge
    if(GAPB.y<.5) back=1e3;   // no separate back plate
  } else {
    q-=WINGP; q.xy=rot(WINGT)*q.xy;
    wing=sdEll(q,WINGR);
  }
  vec3 b=p-HC-HO-BEAKP; b.yz=rot(BEAKA)*b.yz;
  float beak;
  if(BEAKS.y>.5){
    // sharp: a cone from a base tucked into the face to a fine point
    vec3 bb=b; bb.z*=BEAKR.x/max(BEAKR.z,1e-3);
    beak=sdRoundCone(bb,vec3(0.,BEAKR.y*.55,0.),vec3(0.,-BEAKR.y,0.),BEAKR.x*1.25,BEAKS.x)*min(1.,BEAKR.z/BEAKR.x);
  } else {
    b.x*=clamp(1.-(b.y+BEAKR.y)*(.42/BEAKR.y),.45,2.5);
    beak=sdEll(b,BEAKR);
  }
  vec3 l=p-vec3(0.,0.,LEGZ); l.x=abs(l.x);
  vec3 foot=vec3(LEG.y+.01,LEG.w,.08);
  float leg=min(sdCap(l,vec3(LEG.y,LEG.x,.05),foot,LEG.z),
            min(sdCap(l,foot,vec3(LEG.y-TOE.x,LEG.w-.035,.08+TOE.y),LEG.z*.72),sdCap(l,foot,vec3(LEG.y+TOE.x,LEG.w-.035,.08+TOE.y),LEG.z*.72)));
  // third toe: straight ahead between the other two
  leg=min(leg,sdCap(l,foot,vec3(LEG.y+.01,LEG.w-.035,.08+TOE.y*TOEM),LEG.z*.72));
  EX=vec4(head,body,back,0.);
  return vec4(bh,wing,beak,leg);
}
float map(vec3 p){vec4 d=parts(p);return min(min(min(d.x,d.y),min(d.z,d.w)),EX.z);}
vec3 nrm(vec3 p){vec2 e=vec2(.002,0);return normalize(vec3(map(p+e.xyy)-map(p-e.xyy),map(p+e.yxy)-map(p-e.yxy),map(p+e.yyx)-map(p-e.yyx)));}
// Which part a surface point belongs to: 1 head, 2 body, 3 wing, 4 back cover, 5 beak, 6 leg
float partId(vec3 p){
  vec4 d=parts(p); vec4 e=EX;
  if(d.w<.003) return 6.;
  if(d.z<.003) return 5.;
  float m=min(min(d.x,d.y),e.z);
  if(d.y<=m+.0005) return 3.;
  if(e.z<=m+.0005) return 4.;
  return 2.;   // head and body share an id: no line where they join
}
// March a neighbouring ray, starting a little before the main hit. Returns (depth, part id); id 0 = miss.
vec2 marchId(vec3 ro, float t0){
  float t=t0;
  for(int i=0;i<56;i++){
    vec3 q=ro+vec3(0.,0.,-1.)*t;
    float d=map(q);
    if(d<.001) return vec2(t,partId(q));
    t+=d*.8*min(SQ,1.); if(t>12.) break;
  }
  return vec2(t,0.);
}
void main(){
  vec2 fc=gl_FragCoord.xy;
  vec2 wob=vec2(noise(fc*.035+TS*7.1),noise(fc*.035+TS*3.7+9.))-.5;
  vec2 uv=(fc+wob*1.3*LINEW*BOIL-.5*R)/R.y*VIEW.x;
  uv.y+=VIEW.y; uv.x+=VIEWX;
  vec3 ro=vec3(uv,6.), rd=vec3(0.,0.,-1.);
  float t=0., md=1e9, tm=0.;
  bool hit=false;
  for(int i=0;i<150;i++){
    float d=map(ro+rd*t);
    if(d<md){md=d;tm=t;}
    if(d<.001){hit=true;break;}
    t+=d*.8*min(SQ,1.); if(t>12.)break;
  }
  float px=VIEW.x/R.y;
  float lw=LINEW*px;
  vec4 col=vec4(0.);
  vec2 g=(uv-vec2(0.,-1.04))/max(SHAD,vec2(1e-4));
  if(SHAD.x>0.&&SHAD.y>0.&&dot(g,g)<1.){float h=step(.5,fract((fc.x+fc.y)/6.))*HATCH;col=vec4(SHADE*mix(1.,.88,h),.55);}
  if(hit){
    vec3 p=ro+rd*t; vec3 n=nrm(p); vec4 d=parts(p); vec4 exP=EX;
    vec3 lp=xf(p);
    vec3 lpb=lp-vec3(0.,0.,BODYZ);
    vec3 base=CREAM;
    float dMin=min(min(d.x,d.y),min(d.z,exP.z));
    bool wingHit=d.y<=dMin+.0005;
    bool backHit=!wingHit && exP.z<=dMin+.0005 && d.z>.003;
    bool headHit=!wingHit && !backHit && exP.x<exP.y && d.z>.003;
    bool bodyHit=!wingHit && !backHit && !headHit && d.z>.003 && d.w>.003;
    if(wingHit||backHit) base=SHADE;
    // the back itself is brown (painted on the body, no separate plate), the underside stays white
    if(bodyHit && CUP2.x>.5 && GAPB.y<.5 && lpb.z<BACKY.w*BODY.z+.05 && lowSD(lpb)>0. && (lp.y-BODYCY)>BELLY.x*BODY.y) base=SHADE;
    if(backHit){
      // tail fan below the wings' meeting point, slightly darker
      if((lp.y-BODYCY)/BODY.y<BACKY.z) base=mix(base,INK,BACKZ.w*.6);
    }

    if(d.z<.003) base=BEAK;
    bool legHit=d.w<.003;
    vec3 hp=lp-HC-HO;
    float hr=HEADR+.02;
    vec3 hd=normalize(hp);
    float hl=length(hp);
    // --- plover markings ---
    // the cap pattern carries down through the neck fillet, so the nape stays brown and the throat white
    if((headHit || (bodyHit && hl<hr+NECK*1.3)) && hl<hr+NECK*1.3){
      // cap: high over the forehead, sweeping down to the nape
      float zt=pow(clamp(hd.z*.5+.5,0.,1.),CAPB.y);
      float cl=mix(CAPB.x,CAP.x,zt)+CAP.y*sin(hd.x*9.);
      float above=hd.y-cl;
      if(above>0.) base=SHADE;
    }
    bool face=d.x<.003&&length(hp)<hr&&hd.z>0.&&!wingHit;
    float ex=abs(hd.x);
    vec2 cheek=vec2(ex-CHEEK.x,hd.y-CHEEK.y); if(face&&dot(cheek,cheek)<CHEEK.z*CHEEK.z) base=mix(base,BLUSH,CHEEK.w);
    float dif=dot(n,normalize(vec3(-.45,.6,.75)));
    // soft (anti-aliased) light/shadow edge instead of a hard step
    float band=smoothstep(-.08-LOOK.x,-.08+LOOK.x,dif);
    float neck=(hl>hr-.01 && NECKC>0.)?1.-smoothstep(hr,hr+NECKC,hl):0.;
    band=max(band,step(.5,neck));
    float hatch=smoothstep(.55,.7,fract((fc.x-fc.y)/5.5))*(1.-band)*HATCH;
    if(bodyHit && CUP2.x>.5){ band=mix(1.,band,BELLY.y); hatch*=BELLY.y; }
    // warm shadow tone rather than plain darkening
    vec3 shadowCol=base*mix(vec3(.9),vec3(.93,.86,.82),LOOK.y);
    vec3 c=mix(shadowCol,base,band);
    c=mix(c,INK,hatch*.26);
    // light contact shadow where parts meet (wing on body, chin on chest); belly stays pure white
    if(CUP2.x>.5 && LOOK.z>0. && !bodyHit){
      float ao=0.;
      for(int k=1;k<=3;k++){ float h=.035*float(k); ao+=(h-map(p+n*h))/h/float(k); }
      c*=1.-LOOK.z*clamp(ao*.6,0.,1.);
    }
    // faint rim light on the silhouette
    float rim=pow(1.-clamp(n.z,0.,1.),3.);
    c=mix(c,c*1.06+.02,rim*LOOK.w);
    if(CUP2.x<.5 && abs(d.y-d.x)<lw*.9 && d.z>.003) c=INK;
    vec2 eye=vec2(ex-EYE.x,hd.y-EYE.y);
    if(face){
      if(BLINK<.5){ vec2 e2=eye/vec2(1.,EYE.w); float er=length(e2)-EYE.z; c=mix(c,INK,1.-smoothstep(-.012,.004,er)); }
      else if(abs(eye.y)<.012&&abs(eye.x)<EYE.z*.92) c=INK;
    }
    if(CHESTON>.5&&!wingHit&&lp.z>0.&&d.z>.003){
      float gapX=CHEST.z, nMarks=CHEST.x;
      if(CUP2.x>.5 && nMarks<.5){
        // auto: as many marks (same size and spacing as the original 4) as fit across the neck between the wings
        float span=innerX(BODYCY+CHEST.y)*CHESTS;
        nMarks=floor(2.*span/gapX)+1.;
      }
      float x0=-.5*gapX*(nMarks-1.);
      for(int k=0;k<16;k++){
        if(float(k)>=nMarks) break;
        float xi=x0+gapX*float(k);
        float cy=BODYCY+CHEST.y-.35*xi*xi;
        if(CUP2.x>.5){
          // follow the neckline: just under the head's lower outline, curving up toward the sides
          float rn=HEADR+.01;
          cy=HC.y+HO.y-sqrt(max(rn*rn-xi*xi,0.))-CHEST.y;
        }
        vec2 a=vec2(xi-.03,cy), bb=vec2(xi+.015,cy+CHEST.w);
        vec2 pa=lp.xy-a, ba=bb-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);
        c=mix(c,INK,1.-smoothstep(lw*.42-px*.5,lw*.42+px*.5,length(pa-ba*h)));
      }
    }
    if(d.z<.003){ c=mix(BEAK*vec3(.9,.82,.75),BEAK,band); }
    // outlines: compare the part (and depth) seen by four rays around this pixel.
    // Any change of part, or a jump in depth, is an edge. Same width everywhere.
    if(CUP2.x>.5){
      float myId=partId(p);
      float r=lw*.62*BACKL.z;
      float t0=max(0.,t-.6);
      bool line=false;
      for(int k=0;k<4;k++){
        vec2 off=k==0?vec2(r,0.):k==1?vec2(-r,0.):k==2?vec2(0.,r):vec2(0.,-r);
        vec2 nb=marchId(vec3(uv+off,6.),t0);
        if(nb.y<.5) continue;                       // background: the outer outline handles it
        if(abs(nb.y-myId)>.5) line=true;            // a different part next door
        if(abs(nb.x-t)>GAPK*.1) line=true;           // a jump in depth: one surface in front of another
      }
      if(line) c=INK;
    }
    if(legHit) c=INK;
    col=vec4(c,1.);
  }
  // anti-aliased outer outline
  if(!hit){ float sil=1.-smoothstep(lw-px*.6,lw+px*.4,md); col=mix(col,vec4(INK,1.),sil); }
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
  const u = {};
  ['VIEWX','PITCH','PIV','R','T','TS','YAW','BOB','BLINK','LINEW','HAPPY','HO','LEAN','HATCH','SQ','INK','BOIL','BODY','BODYCY','HEADR','NECK','HC',
   'WINGP','WINGR','WINGT','CUP','CUP2','CUP3','CUP4','CUP5','CUPE','TIPA','TIPB','TIPC','LOWE','BODYZ','LEGZ','BACKL','BACKY','BACKZ','BELLY','GAPK','EDGT','GAPB','CHESTS','BEAKS','LOOK','CHESTON','NECKC','TAIL','TAILT','TAIL2','BEAKP','BEAKR','BEAKA','LEG','TOE','TOEM','EYE','CHEEK','CAPB','CHEST','CAP','VIEW','SHAD','CREAM','SHADE','BEAK','BLUSH']
    .forEach(n => { u[n] = gl.getUniformLocation(pr, n); });
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const D = Math.PI / 180;
  let squashAt = -9;
  canvas.__poke = () => { if (performance.now() - squashAt > 900) squashAt = performance.now(); };
  let raf = 0, last = -1, t0 = performance.now(), lastKey = '';
  const fpsOf = () => (opts.fps && opts.fps()) || 30;
  const still = opts.still || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const P = (opts.params && opts.params()) || window.PLOVER || PLOVER_DEFAULTS;
    const t = (now - t0) / 1000;
    const fps = fpsOf();
    const step = Math.floor(t * fps);
    const key = P.__rev || 0;
    if (step === last && key === lastKey) return;
    last = step; lastKey = key;
    const ts = step / fps * P.speed;
    const dpr0 = window.devicePixelRatio || 1;
    // supersample on low-res screens for smoother lines (auto = 1.5x when the screen is 1x)
    // supersample only small canvases (where it matters); keep big ones under a pixel budget so the page stays responsive
    const small2 = canvas.clientHeight <= 220;
    const ss = P.supersample > 0 ? P.supersample : (dpr0 < 1.5 && small2 ? 1.5 : 1);
    const budget = 140000;
    const area = canvas.clientWidth * canvas.clientHeight;
    const dpr = Math.min(dpr0 * ss, 3, Math.sqrt(budget / Math.max(area, 1)));
    const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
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
    const G = ploverDerived(P);
    // In the peek spot only the head shows, so keep it where it was in v8 whatever the body does.
    const frameY = P.frameY + (mood === 'peek' && P.peekAnchor ? G.headY - 0.5 : 0);
    gl.uniform2f(u.R, w, h); gl.uniform1f(u.T, t); gl.uniform1f(u.TS, 0);
    const yawNow = (opts.yaw != null ? opts.yaw : P.yaw * D) + sw * P.sway * calm - look * 0.45;
    gl.uniform1f(u.YAW, yawNow);
    gl.uniform1f(u.PITCH, (P.pitch || 0) * D);
    gl.uniform1f(u.PIV, G.bodyCY);
    // keep the whole bird in frame when it turns: centre on the middle of beak-to-tail
    const zFront = P.headZ + P.headR + .1, zBack = P.bodyZ - P.tailLen;
    gl.uniform1f(u.VIEWX, P.autoCenter ? -0.5 * (zFront + zBack) * Math.sin(yawNow) : 0);
    gl.uniform1f(u.BOB, hop + duck);
    gl.uniform1f(u.LEAN, sw * P.lean * calm);
    gl.uniform3f(u.HO, swLag * 0.03 * calm - look * 0.03, brLag * 0.012 * calm + (jel - jelLag) * 0.09 + (hopLag - hop) * 0.6 + (mood === 'focus' ? -0.02 : 0), 0);
    const bl = P.blinkEvery;
    gl.uniform1f(u.BLINK, (ts % bl) > bl - 0.15 || mood === 'focus' && (ts % 9) > 6.5 ? 1 : 0);
    // line weight follows the on-screen size; supersampling only adds smoothness, not thinner lines
    const dprB = Math.min(dpr0, 2), hB = canvas.clientHeight * dprB;
    gl.uniform1f(u.LINEW, Math.max(2.2, Math.min(4.5, hB / 90)) * (dpr / dprB) * ((opts.line && opts.line()) || 1) * P.line);
    gl.uniform1f(u.BOIL, 0);
    gl.uniform1f(u.HAPPY, mood === 'done' ? 1 : 0);
    const small = canvas.clientHeight < 160;
    gl.uniform1f(u.HATCH, small || !P.hatch || (opts.hatch && !opts.hatch()) ? 0 : 1);
    gl.uniform1f(u.SQ, (1 + br * P.breathe * calm) * (1 - P.jelly * jel));
    gl.uniform3fv(u.INK, hex((opts.ink && opts.ink()) || '#3B3530'));
    // shape
    gl.uniform3f(u.BODY, P.bodyW, P.bodyH, P.bodyD);
    gl.uniform1f(u.BODYCY, G.bodyCY);
    gl.uniform1f(u.HEADR, P.headR);
    gl.uniform1f(u.NECK, P.neck);
    gl.uniform3f(u.HC, 0, G.headY, P.headZ);
    gl.uniform3f(u.WINGP, P.bodyW - P.wingInset, G.bodyCY + P.wingY, P.wingZ);
    gl.uniform3f(u.WINGR, P.wingW, P.wingH, P.wingD);
    gl.uniform1f(u.WINGT, P.wingTilt * D);
    gl.uniform4f(u.CUP, P.cupShell, P.cupW, P.cupTipB, P.cupTipT);
    gl.uniform3f(u.CUP2, P.wingStyle, P.cupDepth, P.cupBulge);
    gl.uniform1f(u.CUPE, P.cupEdge);
    gl.uniform4f(u.CUP3, 0, P.cupPeak, P.cupFront, P.cupBack);
    gl.uniform1f(u.CUP4, P.cupWPeak);
    gl.uniform2f(u.CUP5, P.cupTop, P.cupRound);
    const bz = P.bodyD * P.cupDepth + P.cupFront;
    gl.uniform4f(u.TIPA, P.tipRootX, G.bodyCY + P.tipRootY * P.bodyH, P.tipRootZ, P.tipRootR);
    const tailY = G.bodyCY + P.tailY * P.bodyH, tailZ = -P.tailLen;
    gl.uniform1f(u.BODYZ, P.bodyZ); gl.uniform1f(u.LEGZ, P.legZ);
    gl.uniform4f(u.BACKL, P.tailFan, P.edgeRound, P.backLineW, 0);
    gl.uniform4f(u.BACKY, P.backShX, P.backShY, P.backCY, P.backZ);
    gl.uniform4f(u.BACKZ, P.backLowX, P.backLowY, P.backThick, P.backTail);
    gl.uniform2f(u.BELLY, P.bellyLine, P.bellyShade);
    gl.uniform1f(u.GAPK, P.lineGap);
    gl.uniform2f(u.EDGT, P.lowEdgeThick, P.lowEdgeTaper);
    gl.uniform2f(u.GAPB, P.bellyGap, P.backPlate);
    gl.uniform1f(u.CHESTS, P.chestSpan);
    gl.uniform1f(u.CHESTON, P.chestOn);
    gl.uniform2f(u.BEAKS, P.beakTip, P.beakSharp);
    gl.uniform4f(u.LOOK, P.shadeSoft, P.shadeWarm, P.contactShadow, P.rimLight);
    gl.uniform1f(u.NECKC, P.neckClean);
    gl.uniform4f(u.TAIL, tailY, tailZ, P.tailR * Math.min(P.bodyH, P.bodyD), P.tailBlend);
    gl.uniform1f(u.TAILT, P.tailTip);
    gl.uniform2f(u.TAIL2, -P.tailRootZ, P.tailRootY * P.bodyH);
    gl.uniform4f(u.TIPB, P.tipX, tailY + P.tipY * P.bodyH, tailZ - P.tipLen, P.tipR);
    gl.uniform3f(u.TIPC, P.tipBlend, P.tailCover, 0);
    gl.uniform2f(u.LOWE, P.lowRise * bz, G.bodyCY + P.lowEndY * P.bodyH);
    gl.uniform3f(u.BEAKP, 0, P.beakY, P.headR + P.beakOut);
    gl.uniform3f(u.BEAKR, P.beakW, P.beakLen, P.beakT);
    gl.uniform1f(u.BEAKA, P.beakAng * D);
    gl.uniform4f(u.LEG, G.legTop, P.legSep, P.legThick, G.feetY);
    gl.uniform2f(u.TOE, P.toeSpread, P.toeFwd);
    gl.uniform1f(u.TOEM, P.toeMid);
    gl.uniform4f(u.EYE, P.eyeSep, P.eyeY, P.eyeR, P.eyeTall);
    gl.uniform4f(u.CHEEK, P.cheekSep, P.cheekY, P.cheekR, P.cheekAmt);
    gl.uniform4f(u.CHEST, Math.round(P.chestN), P.chestY, P.chestGap, P.chestLen);
    gl.uniform2f(u.CAP, P.capLine, P.capWave);
    gl.uniform4f(u.CAPB, P.capBack, P.capCurve, 0, 0);
    gl.uniform2f(u.VIEW, P.zoom, frameY);
    gl.uniform2f(u.SHAD, P.shadowW, P.shadowH);
    gl.uniform3fv(u.CREAM, hex(P.cream)); gl.uniform3fv(u.SHADE, hex(P.shade));
    gl.uniform3fv(u.BEAK, hex(P.beakC)); gl.uniform3fv(u.BLUSH, hex(P.blush));
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (still) cancelAnimationFrame(raf);
  }
  raf = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(raf);
}

// ---------- Live sync between the two boards ----------
(function () {
  var ch = null;
  try { ch = new BroadcastChannel('plover-bird-v8'); } catch (e) {}
  window.__ploverSet = function (patch, fromRemote) {
    Object.assign(window.PLOVER, patch);
    window.PLOVER.__rev = (window.PLOVER.__rev || 0) + 1;
    var save = Object.assign({}, window.PLOVER, { __v: 7 }); delete save.__rev;
    if (!fromRemote) {
      try { localStorage.setItem('plover.bird.v8', JSON.stringify(save)); } catch (e) {}
      if (ch) try { ch.postMessage(save); } catch (e) {}
    }
    if (window.__ploverSync) window.__ploverSync();
  };
  if (ch) ch.onmessage = function (e) { window.__ploverSet(e.data, true); };
})();

// ---------- Drag to rotate (any canvas) ----------
// Drag sideways to turn, up/down to tilt; a tap without dragging makes the bird squash.
window.ploverAttachDrag = function (cv) {
  cv.style.cursor = 'grab'; cv.style.touchAction = 'none';
  var x0 = 0, y0 = 0, yaw0 = 0, pit0 = 0, down = false, moved = false;
  cv.addEventListener('pointerdown', function (e) { down = true; moved = false; x0 = e.clientX; y0 = e.clientY; yaw0 = window.PLOVER.yaw; pit0 = window.PLOVER.pitch || 0; cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing'; });
  cv.addEventListener('pointermove', function (e) {
    if (!down) return; var dx = e.clientX - x0, dy = e.clientY - y0; if (Math.abs(dx) > 3 || Math.abs(dy) > 3) moved = true;
    if (moved) {
      // follow the cursor: drag right turns the front to the right, drag down tips the top toward you
      var y = yaw0 - dx * 1.2; y = ((y + 180) % 360 + 360) % 360 - 180;
      var pt = Math.max(-80, Math.min(80, pit0 + dy * 0.8));
      window.__ploverSet({ yaw: Math.round(y), pitch: Math.round(pt) });
    }
  });
  cv.addEventListener('pointerup', function () { down = false; cv.style.cursor = 'grab'; if (!moved && cv.__poke) cv.__poke(); });
};

// ---------- Tweak panel ----------
// Shown on the popup board, or on any page that sets window.PLOVER_PANEL = { previews: true|false } before this script.
(function () {
  if (window.PLOVER_PANEL) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount(); return; }
  if (!/Popup/i.test(document.title || '') && !/Popup/i.test((document.querySelector('title') || {}).textContent || '')) {
    // Title may not be parsed yet when this runs in <head>; check again on load.
    document.addEventListener('DOMContentLoaded', function () { if (/Popup/i.test(document.title)) mount(); });
    return;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();

  function mount() {
    if (window.__ploverPanel) return;
    var css = document.createElement('style');
    css.textContent = [
      '#pt{position:fixed;top:16px;right:16px;z-index:9999;width:330px;max-height:calc(100vh - 32px);display:flex;flex-direction:column;',
      'background:#FAF6EC;border:2.5px solid #5A4232;border-radius:18px 20px 17px 21px;box-shadow:0 10px 30px rgba(90,66,50,.25);',
      'font:600 12px Nunito,system-ui,sans-serif;color:#5A4232}',
      '#pt.min .pt-body,#pt.min .pt-prev,#pt.min .pt-foot{display:none}',
      '#pt .pt-head{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1.5px solid rgba(90,66,50,.2);cursor:move;user-select:none}',
      '#pt .pt-head b{font:600 15px Fredoka,system-ui,sans-serif;color:#2F4236;flex:1}',
      '#pt button{font:700 11px Nunito,system-ui,sans-serif;color:#5A4232;background:#E8DCC4;border:1.5px solid #5A4232;border-radius:8px;padding:5px 8px;cursor:pointer}',
      '#pt button:hover{background:#DCCFBB}',
      '#pt .pt-prev{display:flex;justify-content:center;gap:6px;padding:8px 0 0;background:#F1E8D6;border-bottom:1.5px solid rgba(90,66,50,.2)}',
      '#pt .pt-prev figure{margin:0;display:flex;flex-direction:column;align-items:center}',
      '#pt .pt-prev figcaption{font-size:10px;letter-spacing:.05em;padding:2px 0 6px;color:#7A6250}',
      '#pt .pt-body{overflow:auto;padding:4px 12px 10px}',
      '#pt details{border-bottom:1px dashed rgba(90,66,50,.25)}',
      '#pt summary{font:600 13px Fredoka,system-ui,sans-serif;color:#2F4236;padding:8px 0;cursor:pointer}',
      '#pt .row{display:grid;grid-template-columns:1fr 92px 48px;align-items:center;gap:6px;margin:0 0 5px}',
      '#pt .row label{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '#pt .row.chg label{color:#B5652B}',
      '#pt input[type=range]{width:92px;accent-color:#6F8F7A}',
      '#pt input[type=number]{width:48px;box-sizing:border-box;font:600 11px ui-monospace,monospace;color:#2F4236;border:1px solid rgba(90,66,50,.4);border-radius:5px;padding:2px 3px;background:#FFFDF7}',
      '#pt input[type=color]{width:48px;height:22px;padding:0;border:1px solid rgba(90,66,50,.4);border-radius:5px;background:none}',
      '#pt .pt-foot{display:flex;flex-wrap:wrap;gap:6px;padding:10px 12px;border-top:1.5px solid rgba(90,66,50,.2)}',
      '#pt textarea{width:100%;height:90px;font:11px ui-monospace,monospace;margin-top:6px;display:none}',
      '#pt .note{font-size:11px;color:#7A6250;padding:6px 0 2px}',
    ].join('');
    document.head.appendChild(css);

    var el = document.createElement('div'); el.id = 'pt';
    el.innerHTML =
      '<div class="pt-head"><b>Plover bird · tweak</b><button data-a="min" title="Collapse">–</button></div>' +
      '<div class="pt-prev"><figure><canvas id="pt-a" style="width:150px;height:195px"></canvas><figcaption>NOW · DRAG TO ROTATE</figcaption></figure>' +
      '<figure><canvas id="pt-b" style="width:150px;height:195px"></canvas><figcaption>ORIGINAL V8</figcaption></figure></div>' +
      '<div class="pt-body"></div>' +
      '<div class="pt-foot"><button data-a="copy">Copy values</button><button data-a="paste">Paste values</button>' +
      '<button data-a="reset">Reset to locked</button><button data-a="orig">Load original</button>' +
      '<button data-a="dl">Download JSON</button><button data-a="cmp">Hide original</button><textarea spellcheck="false"></textarea></div>';
    document.body.appendChild(el);
    window.__ploverPanel = el;

    var body = el.querySelector('.pt-body');
    var rows = {};
    PLOVER_SCHEMA.forEach(function (g, gi) {
      var det = document.createElement('details'); if (gi < 2 || /cupped/.test(g[0])) det.open = true;
      det.innerHTML = '<summary>' + g[0] + '</summary>';
      g[1].forEach(function (r) {
        var key = r[0], row = document.createElement('div'); row.className = 'row';
        row.innerHTML = '<label title="' + key + '">' + r[1] + '</label><input type="range" min="' + r[2] + '" max="' + r[3] + '" step="' + r[4] + '"><input type="number" min="' + r[2] + '" max="' + r[3] + '" step="' + r[4] + '">';
        var rg = row.children[1], nb = row.children[2];
        var on = function (v) { v = parseFloat(v); if (isNaN(v)) return; var p = {}; p[key] = v; window.__ploverSet(p); };
        rg.addEventListener('input', function () { on(rg.value); });
        nb.addEventListener('input', function () { on(nb.value); });
        rg.addEventListener('dblclick', function () { var p = {}; p[key] = PLOVER_DEFAULTS[key]; window.__ploverSet(p); });
        rows[key] = { row: row, rg: rg, nb: nb };
        det.appendChild(row);
      });
      body.appendChild(det);
    });
    var cd = document.createElement('details');
    cd.innerHTML = '<summary>Colours</summary>';
    PLOVER_COLORS.forEach(function (c) {
      var row = document.createElement('div'); row.className = 'row';
      row.innerHTML = '<label>' + c[1] + '</label><span></span><input type="color">';
      var ip = row.children[2];
      ip.addEventListener('input', function () { var p = {}; p[c[0]] = ip.value; window.__ploverSet(p); });
      rows[c[0]] = { row: row, col: ip };
      cd.appendChild(row);
    });
    body.appendChild(cd);
    var note = document.createElement('p'); note.className = 'note';
    note.textContent = 'Orange label = changed from the short default. Double-click a slider to reset it. Changes save in this browser and update both boards.';
    body.appendChild(note);

    window.__ploverSync = function () {
      var P = window.PLOVER;
      Object.keys(rows).forEach(function (k) {
        var r = rows[k];
        if (r.col) { if (document.activeElement !== r.col) r.col.value = P[k]; }
        else {
          if (document.activeElement !== r.rg) r.rg.value = P[k];
          if (document.activeElement !== r.nb) r.nb.value = +(+P[k]).toFixed(4);
        }
        r.row.classList.toggle('chg', String(P[k]) !== String(PLOVER_DEFAULTS[k]));
      });
    };
    window.__ploverSync();

    var ink = function () { return '#5A4232'; };
    var ca = el.querySelector('#pt-a'), cb = el.querySelector('#pt-b');
    startBird2(ca, { ink: ink, mood: function () { return 'idle'; } });
    startBird2(cb, { ink: ink, mood: function () { return 'idle'; }, params: function () { return Object.assign({}, PLOVER_ORIGINAL, { yaw: window.PLOVER.yaw + 6.9, pitch: window.PLOVER.pitch || 0 }); } });
    [ca, cb].forEach(window.ploverAttachDrag);
    if (window.PLOVER_PANEL && window.PLOVER_PANEL.previews === false) { el.querySelector('.pt-prev').style.display = 'none'; el.querySelector('[data-a=cmp]').style.display = 'none'; }

    var ta = el.querySelector('textarea');
    el.querySelector('.pt-foot').addEventListener('click', function (e) {
      var a = e.target.getAttribute && e.target.getAttribute('data-a'); if (!a) return;
      var P = Object.assign({}, window.PLOVER); delete P.__rev;
      if (a === 'dl') {
        var blob = new Blob([JSON.stringify(P, null, 2)], { type: 'application/json' });
        var link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = 'plover-bird-specs.json'; link.click();
        setTimeout(function () { URL.revokeObjectURL(link.href); }, 1000);
        return;
      }
      if (a === 'copy') {
        var txt = JSON.stringify(P, null, 1);
        ta.style.display = 'block'; ta.value = txt; ta.select();
        try { navigator.clipboard.writeText(txt); e.target.textContent = 'Copied ✓'; } catch (err) { e.target.textContent = 'Select & copy'; }
        setTimeout(function () { e.target.textContent = 'Copy values'; }, 1500);
      } else if (a === 'paste') {
        if (ta.style.display !== 'block' || !ta.value.trim()) { ta.style.display = 'block'; ta.value = ''; ta.placeholder = 'Paste JSON here, then press Paste values again'; ta.focus(); return; }
        try { window.__ploverSet(JSON.parse(ta.value)); ta.style.display = 'none'; } catch (err) { ta.value = 'Not valid JSON: ' + err.message; }
      } else if (a === 'reset') window.__ploverSet(Object.assign({}, PLOVER_DEFAULTS));
      else if (a === 'orig') window.__ploverSet(Object.assign({}, PLOVER_ORIGINAL));
      else if (a === 'cmp') { var f = cb.parentElement; var hid = f.style.display === 'none'; f.style.display = hid ? '' : 'none'; e.target.textContent = hid ? 'Hide original' : 'Show original'; }
    });
    el.querySelector('[data-a=min]').addEventListener('click', function (e) { el.classList.toggle('min'); e.target.textContent = el.classList.contains('min') ? '+' : '–'; });

    // drag by header
    var hd = el.querySelector('.pt-head'), dx = 0, dy = 0, drag = false;
    hd.addEventListener('pointerdown', function (e) { if (e.target.tagName === 'BUTTON') return; drag = true; var r = el.getBoundingClientRect(); dx = e.clientX - r.left; dy = e.clientY - r.top; hd.setPointerCapture(e.pointerId); });
    hd.addEventListener('pointermove', function (e) { if (!drag) return; el.style.left = (e.clientX - dx) + 'px'; el.style.top = (e.clientY - dy) + 'px'; el.style.right = 'auto'; });
    hd.addEventListener('pointerup', function () { drag = false; });

    // Keep the panel attached if the page re-renders its body.
    setInterval(function () { if (!el.isConnected) document.body.appendChild(el); }, 1000);
  }
})();
