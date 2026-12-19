import { birdFrame, type BirdFraming, type BirdMood } from "./motion";
import { BIRD_PARAMS as birdParams, birdGeometry } from "./params";
import { BIRD_FRAGMENT, BIRD_VERTEX } from "./shader";

interface BirdOptions {
  mood: () => BirdMood;
  framing: BirdFraming;
  ink?: string;
  still?: boolean;
}

export interface BirdHandle {
  stop(): void;
  poke(): void;
  redraw(): void;
}

const UNIFORMS = [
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
const FPS = 30;
const POKE_COOLDOWN_MS = 900;
const PIXEL_BUDGET = 140000;
const DEFAULT_INK = "#6B5545";

const hex = (color: string): [number, number, number] => [
  parseInt(color.slice(1, 3), 16) / 255,
  parseInt(color.slice(3, 5), 16) / 255,
  parseInt(color.slice(5, 7), 16) / 255,
];

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("shader");
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
    throw new Error(gl.getShaderInfoLog(shader) ?? "shader compile failed");
  return shader;
}

function webgl(canvas: HTMLCanvasElement): WebGLRenderingContext | null {
  try {
    return canvas.getContext("webgl", {
      antialias: false,
      premultipliedAlpha: true,
      alpha: true,
      failIfMajorPerformanceCaveat: true,
    });
  } catch {
    return null;
  }
}

export function startBird(
  canvas: HTMLCanvasElement,
  opts: BirdOptions,
): BirdHandle | null {
  const gl = webgl(canvas);
  if (!gl) return null;
  const ctx = gl;

  const pr = ctx.createProgram();
  ctx.attachShader(pr, compile(ctx, ctx.VERTEX_SHADER, BIRD_VERTEX));
  ctx.attachShader(pr, compile(ctx, ctx.FRAGMENT_SHADER, BIRD_FRAGMENT));
  ctx.linkProgram(pr);
  ctx.useProgram(pr);
  ctx.bindBuffer(ctx.ARRAY_BUFFER, ctx.createBuffer());
  ctx.bufferData(
    ctx.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    ctx.STATIC_DRAW,
  );
  const loc = ctx.getAttribLocation(pr, "p");
  ctx.enableVertexAttribArray(loc);
  ctx.vertexAttribPointer(loc, 2, ctx.FLOAT, false, 0, 0);
  const uniforms = {} as Record<
    (typeof UNIFORMS)[number],
    WebGLUniformLocation | null
  >;
  for (const name of UNIFORMS)
    uniforms[name] = ctx.getUniformLocation(pr, name);

  const still =
    opts.still ??
    (typeof matchMedia === "function" &&
      matchMedia("(prefers-reduced-motion: reduce)").matches);
  const ink = hex(opts.ink ?? DEFAULT_INK);
  const geometry = birdGeometry(birdParams);

  let squashAt = -9e9;
  let raf = 0;
  let last = -1;
  const t0 = performance.now();

  function draw(now: number) {
    const elapsedSeconds = (now - t0) / 1000;
    const step = Math.floor(elapsedSeconds * FPS);
    last = step;
    const ts = still ? 0 : (step / FPS) * birdParams.speed;
    const dpr0 = window.devicePixelRatio || 1;
    const small2 = canvas.clientHeight <= 220;
    const ss = dpr0 < 1.5 && small2 ? 1.5 : 1;
    const area = canvas.clientWidth * canvas.clientHeight;
    const dpr = Math.min(
      dpr0 * ss,
      3,
      Math.sqrt(PIXEL_BUDGET / Math.max(area, 1)),
    );
    const width = Math.round(canvas.clientWidth * dpr);
    const height = Math.round(canvas.clientHeight * dpr);
    if (width === 0 || height === 0) return;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    ctx.viewport(0, 0, width, height);
    const mood = opts.mood();
    const frame = birdFrame(birdParams, {
      mood,
      ts,
      sinceSquash: (now - squashAt) / 1000,
      framing: opts.framing,
    });
    ctx.uniform2f(uniforms.R, width, height);
    ctx.uniform1f(uniforms.YAW, frame.yaw);
    ctx.uniform1f(uniforms.PITCH, frame.pitch);
    ctx.uniform1f(uniforms.PIV, frame.pivot);
    ctx.uniform1f(uniforms.VIEWX, frame.viewX);
    ctx.uniform1f(uniforms.BOB, frame.bob);
    ctx.uniform1f(uniforms.LEAN, frame.lean);
    ctx.uniform3f(uniforms.HO, frame.ho[0], frame.ho[1], frame.ho[2]);
    ctx.uniform1f(uniforms.BLINK, frame.blink);
    const dprB = Math.min(dpr0, 2);
    const hB = canvas.clientHeight * dprB;
    ctx.uniform1f(
      uniforms.LINEW,
      Math.max(2.2, Math.min(4.5, hB / 90)) * (dpr / dprB) * birdParams.line,
    );
    const small = canvas.clientHeight < 160;
    ctx.uniform1f(uniforms.HATCH, small ? 0 : 1);
    ctx.uniform1f(uniforms.SQ, frame.sq);
    ctx.uniform3fv(uniforms.INK, ink);
    ctx.uniform3f(
      uniforms.BODY,
      birdParams.bodyW,
      birdParams.bodyH,
      birdParams.bodyD,
    );
    ctx.uniform1f(uniforms.BODYCY, geometry.bodyCY);
    ctx.uniform1f(uniforms.HEADR, birdParams.headR);
    ctx.uniform1f(uniforms.NECK, birdParams.neck);
    ctx.uniform3f(uniforms.HC, 0, geometry.headY, birdParams.headZ);
    ctx.uniform3f(
      uniforms.WINGP,
      birdParams.bodyW - birdParams.wingInset,
      geometry.bodyCY + birdParams.wingY,
      birdParams.wingZ,
    );
    ctx.uniform3f(
      uniforms.WINGR,
      birdParams.wingW,
      birdParams.wingH,
      birdParams.wingD,
    );
    ctx.uniform1f(uniforms.WINGT, birdParams.wingTilt * DEG);
    ctx.uniform4f(
      uniforms.CUP,
      birdParams.cupShell,
      birdParams.cupW,
      birdParams.cupTipB,
      birdParams.cupTipT,
    );
    ctx.uniform3f(
      uniforms.CUP2,
      birdParams.wingStyle,
      birdParams.cupDepth,
      birdParams.cupBulge,
    );
    ctx.uniform4f(
      uniforms.CUP3,
      0,
      birdParams.cupPeak,
      birdParams.cupFront,
      birdParams.cupBack,
    );
    ctx.uniform1f(uniforms.CUP4, birdParams.cupWPeak);
    ctx.uniform2f(uniforms.CUP5, birdParams.cupTop, birdParams.cupRound);
    const bz = birdParams.bodyD * birdParams.cupDepth + birdParams.cupFront;
    ctx.uniform4f(
      uniforms.TIPA,
      birdParams.tipRootX,
      geometry.bodyCY + birdParams.tipRootY * birdParams.bodyH,
      birdParams.tipRootZ,
      birdParams.tipRootR,
    );
    const tailY = geometry.bodyCY + birdParams.tailY * birdParams.bodyH;
    const tailZ = -birdParams.tailLen;
    ctx.uniform1f(uniforms.BODYZ, birdParams.bodyZ);
    ctx.uniform1f(uniforms.LEGZ, birdParams.legZ);
    ctx.uniform4f(
      uniforms.BACKL,
      birdParams.tailFan,
      birdParams.edgeRound,
      birdParams.backLineW,
      0,
    );
    ctx.uniform4f(
      uniforms.BACKY,
      birdParams.backShX,
      birdParams.backShY,
      birdParams.backCY,
      birdParams.backZ,
    );
    ctx.uniform4f(
      uniforms.BACKZ,
      birdParams.backLowX,
      birdParams.backLowY,
      birdParams.backThick,
      birdParams.backTail,
    );
    ctx.uniform2f(uniforms.BELLY, birdParams.bellyLine, birdParams.bellyShade);
    ctx.uniform1f(uniforms.GAPK, birdParams.lineGap);
    ctx.uniform2f(
      uniforms.EDGT,
      birdParams.lowEdgeThick,
      birdParams.lowEdgeTaper,
    );
    ctx.uniform2f(uniforms.GAPB, birdParams.bellyGap, birdParams.backPlate);
    ctx.uniform2f(uniforms.BEAKS, birdParams.beakTip, birdParams.beakSharp);
    ctx.uniform4f(
      uniforms.LOOK,
      birdParams.shadeSoft,
      birdParams.shadeWarm,
      birdParams.contactShadow,
      birdParams.rimLight,
    );
    ctx.uniform1f(uniforms.NECKC, birdParams.neckClean);
    ctx.uniform4f(
      uniforms.TAIL,
      tailY,
      tailZ,
      birdParams.tailR * Math.min(birdParams.bodyH, birdParams.bodyD),
      birdParams.tailBlend,
    );
    ctx.uniform1f(uniforms.TAILT, birdParams.tailTip);
    ctx.uniform2f(
      uniforms.TAIL2,
      -birdParams.tailRootZ,
      birdParams.tailRootY * birdParams.bodyH,
    );
    ctx.uniform4f(
      uniforms.TIPB,
      birdParams.tipX,
      tailY + birdParams.tipY * birdParams.bodyH,
      tailZ - birdParams.tipLen,
      birdParams.tipR,
    );
    ctx.uniform3f(uniforms.TIPC, birdParams.tipBlend, birdParams.tailCover, 0);
    ctx.uniform2f(
      uniforms.LOWE,
      birdParams.lowRise * bz,
      geometry.bodyCY + birdParams.lowEndY * birdParams.bodyH,
    );
    ctx.uniform3f(
      uniforms.BEAKP,
      0,
      birdParams.beakY,
      birdParams.headR + birdParams.beakOut,
    );
    ctx.uniform3f(
      uniforms.BEAKR,
      birdParams.beakW,
      birdParams.beakLen,
      birdParams.beakT,
    );
    ctx.uniform1f(uniforms.BEAKA, birdParams.beakAng * DEG);
    ctx.uniform4f(
      uniforms.LEG,
      geometry.legTop,
      birdParams.legSep,
      birdParams.legThick,
      geometry.feetY,
    );
    ctx.uniform2f(uniforms.TOE, birdParams.toeSpread, birdParams.toeFwd);
    ctx.uniform1f(uniforms.TOEM, birdParams.toeMid);
    ctx.uniform4f(
      uniforms.EYE,
      birdParams.eyeSep,
      birdParams.eyeY,
      birdParams.eyeR,
      birdParams.eyeTall,
    );
    ctx.uniform4f(
      uniforms.CHEEK,
      birdParams.cheekSep,
      birdParams.cheekY,
      birdParams.cheekR,
      birdParams.cheekAmt,
    );
    ctx.uniform2f(uniforms.CAP, birdParams.capLine, birdParams.capWave);
    ctx.uniform4f(uniforms.CAPB, birdParams.capBack, birdParams.capCurve, 0, 0);
    ctx.uniform2f(uniforms.VIEW, frame.zoom, frame.frameY);
    ctx.uniform2f(uniforms.SHAD, birdParams.shadowW, birdParams.shadowH);
    ctx.uniform3fv(uniforms.CREAM, hex(birdParams.cream));
    ctx.uniform3fv(uniforms.SHADE, hex(birdParams.shade));
    ctx.uniform3fv(uniforms.BEAK, hex(birdParams.beakC));
    ctx.uniform3fv(uniforms.BLUSH, hex(birdParams.blush));
    ctx.clearColor(0, 0, 0, 0);
    ctx.clear(ctx.COLOR_BUFFER_BIT);
    ctx.drawArrays(ctx.TRIANGLES, 0, 3);
  }

  function loop(now: number) {
    if (still) {
      draw(now);
      return;
    }
    raf = requestAnimationFrame(loop);
    if (Math.floor(((now - t0) / 1000) * FPS) === last) return;
    draw(now);
  }
  raf = requestAnimationFrame(loop);

  return {
    stop() {
      cancelAnimationFrame(raf);
      ctx.getExtension("WEBGL_lose_context")?.loseContext();
    },
    poke() {
      const now = performance.now();
      if (now - squashAt > POKE_COOLDOWN_MS) squashAt = now;
      if (still) draw(now);
    },
    redraw() {
      if (still) draw(performance.now());
    },
  };
}
