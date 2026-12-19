import { birdFrame } from "./motion";
import { BIRD_PARAMS as birdParams, birdGeometry } from "./params";

export const UNIFORMS = [
  "VIEWX",
  "PITCH",
  "PIV",
  "R",
  "YAW",
  "BOB",
  "BLINK",
  "LINEW",
  "HO",
  "LEAN",
  "HATCH",
  "SQ",
  "INK",
  "BODY",
  "BODYCY",
  "HEADR",
  "NECK",
  "HC",
  "WINGP",
  "WINGR",
  "WINGT",
  "CUP",
  "CUP2",
  "CUP3",
  "CUP4",
  "CUP5",
  "TIPA",
  "TIPB",
  "TIPC",
  "LOWE",
  "BODYZ",
  "LEGZ",
  "BACKL",
  "BACKY",
  "BACKZ",
  "BELLY",
  "GAPK",
  "EDGT",
  "GAPB",
  "BEAKS",
  "LOOK",
  "NECKC",
  "TAIL",
  "TAILT",
  "TAIL2",
  "BEAKP",
  "BEAKR",
  "BEAKA",
  "LEG",
  "TOE",
  "TOEM",
  "EYE",
  "CHEEK",
  "CAPB",
  "CAP",
  "VIEW",
  "SHAD",
  "CREAM",
  "SHADE",
  "BEAK",
  "BLUSH",
] as const;

const DEG = Math.PI / 180;

export const hex = (color: string): [number, number, number] => [
  parseInt(color.slice(1, 3), 16) / 255,
  parseInt(color.slice(3, 5), 16) / 255,
  parseInt(color.slice(5, 7), 16) / 255,
];

export type Gl = WebGLRenderingContext;
export type Uniforms = Record<
  (typeof UNIFORMS)[number],
  WebGLUniformLocation | null
>;
type Geometry = ReturnType<typeof birdGeometry>;

export function setFrameUniforms(
  gl: Gl,
  uniforms: Uniforms,
  frame: ReturnType<typeof birdFrame>,
) {
  gl.uniform1f(uniforms.YAW, frame.yaw);
  gl.uniform1f(uniforms.PITCH, frame.pitch);
  gl.uniform1f(uniforms.PIV, frame.pivot);
  gl.uniform1f(uniforms.VIEWX, frame.viewX);
  gl.uniform1f(uniforms.BOB, frame.bob);
  gl.uniform1f(uniforms.LEAN, frame.lean);
  gl.uniform3f(uniforms.HO, frame.ho[0], frame.ho[1], frame.ho[2]);
  gl.uniform1f(uniforms.BLINK, frame.blink);
  gl.uniform1f(uniforms.SQ, frame.sq);
  gl.uniform2f(uniforms.VIEW, frame.zoom, frame.frameY);
}

function setBodyUniforms(gl: Gl, uniforms: Uniforms, geometry: Geometry) {
  gl.uniform3f(
    uniforms.BODY,
    birdParams.bodyW,
    birdParams.bodyH,
    birdParams.bodyD,
  );
  gl.uniform1f(uniforms.BODYCY, geometry.bodyCY);
  gl.uniform1f(uniforms.HEADR, birdParams.headR);
  gl.uniform1f(uniforms.NECK, birdParams.neck);
  gl.uniform3f(uniforms.HC, 0, geometry.headY, birdParams.headZ);
  gl.uniform1f(uniforms.BODYZ, birdParams.bodyZ);
  gl.uniform1f(uniforms.LEGZ, birdParams.legZ);
  gl.uniform1f(uniforms.NECKC, birdParams.neckClean);
}

function setWingUniforms(gl: Gl, uniforms: Uniforms, geometry: Geometry) {
  gl.uniform3f(
    uniforms.WINGP,
    birdParams.bodyW - birdParams.wingInset,
    geometry.bodyCY + birdParams.wingY,
    birdParams.wingZ,
  );
  gl.uniform3f(
    uniforms.WINGR,
    birdParams.wingW,
    birdParams.wingH,
    birdParams.wingD,
  );
  gl.uniform1f(uniforms.WINGT, birdParams.wingTilt * DEG);
  setCupUniforms(gl, uniforms);
  gl.uniform4f(
    uniforms.TIPA,
    birdParams.tipRootX,
    geometry.bodyCY + birdParams.tipRootY * birdParams.bodyH,
    birdParams.tipRootZ,
    birdParams.tipRootR,
  );
}

function setCupUniforms(gl: Gl, uniforms: Uniforms) {
  gl.uniform4f(
    uniforms.CUP,
    birdParams.cupShell,
    birdParams.cupW,
    birdParams.cupTipB,
    birdParams.cupTipT,
  );
  gl.uniform3f(
    uniforms.CUP2,
    birdParams.wingStyle,
    birdParams.cupDepth,
    birdParams.cupBulge,
  );
  gl.uniform4f(
    uniforms.CUP3,
    0,
    birdParams.cupPeak,
    birdParams.cupFront,
    birdParams.cupBack,
  );
  gl.uniform1f(uniforms.CUP4, birdParams.cupWPeak);
  gl.uniform2f(uniforms.CUP5, birdParams.cupTop, birdParams.cupRound);
}

function setTailUniforms(gl: Gl, uniforms: Uniforms, geometry: Geometry) {
  const tailY = geometry.bodyCY + birdParams.tailY * birdParams.bodyH;
  const tailZ = -birdParams.tailLen;
  gl.uniform4f(
    uniforms.TAIL,
    tailY,
    tailZ,
    birdParams.tailR * Math.min(birdParams.bodyH, birdParams.bodyD),
    birdParams.tailBlend,
  );
  gl.uniform1f(uniforms.TAILT, birdParams.tailTip);
  gl.uniform2f(
    uniforms.TAIL2,
    -birdParams.tailRootZ,
    birdParams.tailRootY * birdParams.bodyH,
  );
  gl.uniform4f(
    uniforms.TIPB,
    birdParams.tipX,
    tailY + birdParams.tipY * birdParams.bodyH,
    tailZ - birdParams.tipLen,
    birdParams.tipR,
  );
  gl.uniform3f(uniforms.TIPC, birdParams.tipBlend, birdParams.tailCover, 0);
}

function setBackAndBellyUniforms(
  gl: Gl,
  uniforms: Uniforms,
  geometry: Geometry,
) {
  const cupZ = birdParams.bodyD * birdParams.cupDepth + birdParams.cupFront;
  gl.uniform4f(
    uniforms.BACKL,
    birdParams.tailFan,
    birdParams.edgeRound,
    birdParams.backLineW,
    0,
  );
  gl.uniform4f(
    uniforms.BACKY,
    birdParams.backShX,
    birdParams.backShY,
    birdParams.backCY,
    birdParams.backZ,
  );
  gl.uniform4f(
    uniforms.BACKZ,
    birdParams.backLowX,
    birdParams.backLowY,
    birdParams.backThick,
    birdParams.backTail,
  );
  gl.uniform2f(uniforms.BELLY, birdParams.bellyLine, birdParams.bellyShade);
  gl.uniform1f(uniforms.GAPK, birdParams.lineGap);
  gl.uniform2f(uniforms.EDGT, birdParams.lowEdgeThick, birdParams.lowEdgeTaper);
  gl.uniform2f(uniforms.GAPB, birdParams.bellyGap, birdParams.backPlate);
  gl.uniform2f(
    uniforms.LOWE,
    birdParams.lowRise * cupZ,
    geometry.bodyCY + birdParams.lowEndY * birdParams.bodyH,
  );
}

function setBeakAndLegUniforms(gl: Gl, uniforms: Uniforms, geometry: Geometry) {
  gl.uniform2f(uniforms.BEAKS, birdParams.beakTip, birdParams.beakSharp);
  gl.uniform3f(
    uniforms.BEAKP,
    0,
    birdParams.beakY,
    birdParams.headR + birdParams.beakOut,
  );
  gl.uniform3f(
    uniforms.BEAKR,
    birdParams.beakW,
    birdParams.beakLen,
    birdParams.beakT,
  );
  gl.uniform1f(uniforms.BEAKA, birdParams.beakAng * DEG);
  gl.uniform4f(
    uniforms.LEG,
    geometry.legTop,
    birdParams.legSep,
    birdParams.legThick,
    geometry.feetY,
  );
  gl.uniform2f(uniforms.TOE, birdParams.toeSpread, birdParams.toeFwd);
  gl.uniform1f(uniforms.TOEM, birdParams.toeMid);
}

function setFaceAndShadingUniforms(gl: Gl, uniforms: Uniforms) {
  gl.uniform4f(
    uniforms.LOOK,
    birdParams.shadeSoft,
    birdParams.shadeWarm,
    birdParams.contactShadow,
    birdParams.rimLight,
  );
  gl.uniform4f(
    uniforms.EYE,
    birdParams.eyeSep,
    birdParams.eyeY,
    birdParams.eyeR,
    birdParams.eyeTall,
  );
  gl.uniform4f(
    uniforms.CHEEK,
    birdParams.cheekSep,
    birdParams.cheekY,
    birdParams.cheekR,
    birdParams.cheekAmt,
  );
  gl.uniform2f(uniforms.CAP, birdParams.capLine, birdParams.capWave);
  gl.uniform4f(uniforms.CAPB, birdParams.capBack, birdParams.capCurve, 0, 0);
  gl.uniform2f(uniforms.SHAD, birdParams.shadowW, birdParams.shadowH);
  gl.uniform3fv(uniforms.CREAM, hex(birdParams.cream));
  gl.uniform3fv(uniforms.SHADE, hex(birdParams.shade));
  gl.uniform3fv(uniforms.BEAK, hex(birdParams.beakC));
  gl.uniform3fv(uniforms.BLUSH, hex(birdParams.blush));
}

export function setBirdShapeUniforms(
  gl: Gl,
  uniforms: Uniforms,
  geometry: Geometry,
) {
  setBodyUniforms(gl, uniforms, geometry);
  setWingUniforms(gl, uniforms, geometry);
  setTailUniforms(gl, uniforms, geometry);
  setBackAndBellyUniforms(gl, uniforms, geometry);
  setBeakAndLegUniforms(gl, uniforms, geometry);
  setFaceAndShadingUniforms(gl, uniforms);
}
