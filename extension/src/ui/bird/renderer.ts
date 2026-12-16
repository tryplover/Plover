import { birdFrame, type BirdFraming, type BirdMood } from "./motion";
import { BIRD_PARAMS as P, birdGeometry } from "./params";
import { BIRD_FRAGMENT, BIRD_VERTEX } from "./shader";

export interface BirdOptions {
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
  "T",
  "TS",
  "YAW",
  "BOB",
  "BLINK",
  "LINEW",
  "HAPPY",
  "HO",
  "LEAN",
  "HATCH",
  "SQ",
  "INK",
  "BOIL",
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
  "CUPE",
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
  "CHESTS",
  "BEAKS",
  "LOOK",
  "CHESTON",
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
  "CHEST",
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

const hex = (h: string): [number, number, number] => [
  parseInt(h.slice(1, 3), 16) / 255,
  parseInt(h.slice(3, 5), 16) / 255,
  parseInt(h.slice(5, 7), 16) / 255,
];

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const s = gl.createShader(type);
  if (!s) throw new Error("shader");
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
    throw new Error(gl.getShaderInfoLog(s) ?? "shader compile failed");
  return s;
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
  const u = {} as Record<
    (typeof UNIFORMS)[number],
    WebGLUniformLocation | null
  >;
  for (const n of UNIFORMS) u[n] = ctx.getUniformLocation(pr, n);

  const still =
    opts.still ??
    (typeof matchMedia === "function" &&
      matchMedia("(prefers-reduced-motion: reduce)").matches);
  const ink = hex(opts.ink ?? DEFAULT_INK);
  const G = birdGeometry(P);

  let squashAt = -9e9;
  let raf = 0;
  let last = -1;
  const t0 = performance.now();

  function draw(now: number) {
    const t = (now - t0) / 1000;
    const step = Math.floor(t * FPS);
    last = step;
    const ts = still ? 0 : (step / FPS) * P.speed;
    const dpr0 = window.devicePixelRatio || 1;
    const small2 = canvas.clientHeight <= 220;
    const ss =
      P.supersample > 0 ? P.supersample : dpr0 < 1.5 && small2 ? 1.5 : 1;
    const area = canvas.clientWidth * canvas.clientHeight;
    const dpr = Math.min(
      dpr0 * ss,
      3,
      Math.sqrt(PIXEL_BUDGET / Math.max(area, 1)),
    );
    const w = Math.round(canvas.clientWidth * dpr);
    const h = Math.round(canvas.clientHeight * dpr);
    if (w === 0 || h === 0) return;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.viewport(0, 0, w, h);
    const mood = opts.mood();
    const f = birdFrame(P, {
      mood,
      ts,
      sinceSquash: (now - squashAt) / 1000,
      framing: opts.framing,
    });
    ctx.uniform2f(u.R, w, h);
    ctx.uniform1f(u.T, t);
    ctx.uniform1f(u.TS, 0);
    ctx.uniform1f(u.YAW, f.yaw);
    ctx.uniform1f(u.PITCH, f.pitch);
    ctx.uniform1f(u.PIV, f.pivot);
    ctx.uniform1f(u.VIEWX, f.viewX);
    ctx.uniform1f(u.BOB, f.bob);
    ctx.uniform1f(u.LEAN, f.lean);
    ctx.uniform3f(u.HO, f.ho[0], f.ho[1], f.ho[2]);
    ctx.uniform1f(u.BLINK, f.blink);
    const dprB = Math.min(dpr0, 2);
    const hB = canvas.clientHeight * dprB;
    ctx.uniform1f(
      u.LINEW,
      Math.max(2.2, Math.min(4.5, hB / 90)) * (dpr / dprB) * P.line,
    );
    ctx.uniform1f(u.BOIL, 0);
    ctx.uniform1f(u.HAPPY, f.happy);
    const small = canvas.clientHeight < 160;
    ctx.uniform1f(u.HATCH, small || !P.hatch ? 0 : 1);
    ctx.uniform1f(u.SQ, f.sq);
    ctx.uniform3fv(u.INK, ink);
    ctx.uniform3f(u.BODY, P.bodyW, P.bodyH, P.bodyD);
    ctx.uniform1f(u.BODYCY, G.bodyCY);
    ctx.uniform1f(u.HEADR, P.headR);
    ctx.uniform1f(u.NECK, P.neck);
    ctx.uniform3f(u.HC, 0, G.headY, P.headZ);
    ctx.uniform3f(u.WINGP, P.bodyW - P.wingInset, G.bodyCY + P.wingY, P.wingZ);
    ctx.uniform3f(u.WINGR, P.wingW, P.wingH, P.wingD);
    ctx.uniform1f(u.WINGT, P.wingTilt * DEG);
    ctx.uniform4f(u.CUP, P.cupShell, P.cupW, P.cupTipB, P.cupTipT);
    ctx.uniform3f(u.CUP2, P.wingStyle, P.cupDepth, P.cupBulge);
    ctx.uniform1f(u.CUPE, P.cupEdge);
    ctx.uniform4f(u.CUP3, 0, P.cupPeak, P.cupFront, P.cupBack);
    ctx.uniform1f(u.CUP4, P.cupWPeak);
    ctx.uniform2f(u.CUP5, P.cupTop, P.cupRound);
    const bz = P.bodyD * P.cupDepth + P.cupFront;
    ctx.uniform4f(
      u.TIPA,
      P.tipRootX,
      G.bodyCY + P.tipRootY * P.bodyH,
      P.tipRootZ,
      P.tipRootR,
    );
    const tailY = G.bodyCY + P.tailY * P.bodyH;
    const tailZ = -P.tailLen;
    ctx.uniform1f(u.BODYZ, P.bodyZ);
    ctx.uniform1f(u.LEGZ, P.legZ);
    ctx.uniform4f(u.BACKL, P.tailFan, P.edgeRound, P.backLineW, 0);
    ctx.uniform4f(u.BACKY, P.backShX, P.backShY, P.backCY, P.backZ);
    ctx.uniform4f(u.BACKZ, P.backLowX, P.backLowY, P.backThick, P.backTail);
    ctx.uniform2f(u.BELLY, P.bellyLine, P.bellyShade);
    ctx.uniform1f(u.GAPK, P.lineGap);
    ctx.uniform2f(u.EDGT, P.lowEdgeThick, P.lowEdgeTaper);
    ctx.uniform2f(u.GAPB, P.bellyGap, P.backPlate);
    ctx.uniform1f(u.CHESTS, P.chestSpan);
    ctx.uniform1f(u.CHESTON, P.chestOn);
    ctx.uniform2f(u.BEAKS, P.beakTip, P.beakSharp);
    ctx.uniform4f(
      u.LOOK,
      P.shadeSoft,
      P.shadeWarm,
      P.contactShadow,
      P.rimLight,
    );
    ctx.uniform1f(u.NECKC, P.neckClean);
    ctx.uniform4f(
      u.TAIL,
      tailY,
      tailZ,
      P.tailR * Math.min(P.bodyH, P.bodyD),
      P.tailBlend,
    );
    ctx.uniform1f(u.TAILT, P.tailTip);
    ctx.uniform2f(u.TAIL2, -P.tailRootZ, P.tailRootY * P.bodyH);
    ctx.uniform4f(
      u.TIPB,
      P.tipX,
      tailY + P.tipY * P.bodyH,
      tailZ - P.tipLen,
      P.tipR,
    );
    ctx.uniform3f(u.TIPC, P.tipBlend, P.tailCover, 0);
    ctx.uniform2f(u.LOWE, P.lowRise * bz, G.bodyCY + P.lowEndY * P.bodyH);
    ctx.uniform3f(u.BEAKP, 0, P.beakY, P.headR + P.beakOut);
    ctx.uniform3f(u.BEAKR, P.beakW, P.beakLen, P.beakT);
    ctx.uniform1f(u.BEAKA, P.beakAng * DEG);
    ctx.uniform4f(u.LEG, G.legTop, P.legSep, P.legThick, G.feetY);
    ctx.uniform2f(u.TOE, P.toeSpread, P.toeFwd);
    ctx.uniform1f(u.TOEM, P.toeMid);
    ctx.uniform4f(u.EYE, P.eyeSep, P.eyeY, P.eyeR, P.eyeTall);
    ctx.uniform4f(u.CHEEK, P.cheekSep, P.cheekY, P.cheekR, P.cheekAmt);
    ctx.uniform4f(
      u.CHEST,
      Math.round(P.chestN),
      P.chestY,
      P.chestGap,
      P.chestLen,
    );
    ctx.uniform2f(u.CAP, P.capLine, P.capWave);
    ctx.uniform4f(u.CAPB, P.capBack, P.capCurve, 0, 0);
    ctx.uniform2f(u.VIEW, f.zoom, f.frameY);
    ctx.uniform2f(u.SHAD, P.shadowW, P.shadowH);
    ctx.uniform3fv(u.CREAM, hex(P.cream));
    ctx.uniform3fv(u.SHADE, hex(P.shade));
    ctx.uniform3fv(u.BEAK, hex(P.beakC));
    ctx.uniform3fv(u.BLUSH, hex(P.blush));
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
