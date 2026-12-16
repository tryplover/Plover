export const BIRD_VERTEX =
  "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";

export const BIRD_FRAGMENT = `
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
}
`;
