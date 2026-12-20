import { birdFrame, type BirdFraming, type BirdMood } from "./motion";
import { BIRD_PARAMS as birdParams, birdGeometry } from "./params";
import {
  hex,
  setBirdShapeUniforms,
  setFrameUniforms,
  UNIFORMS,
  type Gl,
  type Uniforms,
} from "./uniforms";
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

const FPS = 30;
const POKE_COOLDOWN_MS = 900;
const PIXEL_BUDGET = 140000;
const DEFAULT_INK = "#6B5545";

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

function linkProgram(gl: Gl) {
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, BIRD_VERTEX));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, BIRD_FRAGMENT));
  gl.linkProgram(program);
  gl.useProgram(program);
  return program;
}

function bindFullScreenTriangle(gl: Gl, program: WebGLProgram) {
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  );
  const loc = gl.getAttribLocation(program, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
}

function lookUpUniforms(gl: Gl, program: WebGLProgram) {
  const uniforms = {} as Uniforms;
  for (const name of UNIFORMS)
    uniforms[name] = gl.getUniformLocation(program, name);
  return uniforms;
}

function setUpProgram(gl: Gl) {
  const program = linkProgram(gl);
  bindFullScreenTriangle(gl, program);
  return lookUpUniforms(gl, program);
}

function backingStoreSize(canvas: HTMLCanvasElement, deviceRatio: number) {
  const supersample = deviceRatio < 1.5 && canvas.clientHeight <= 220 ? 1.5 : 1;
  const area = canvas.clientWidth * canvas.clientHeight;
  const dpr = Math.min(
    deviceRatio * supersample,
    3,
    Math.sqrt(PIXEL_BUDGET / Math.max(area, 1)),
  );
  return {
    dpr,
    width: Math.round(canvas.clientWidth * dpr),
    height: Math.round(canvas.clientHeight * dpr),
  };
}

function setCanvasUniforms(
  gl: Gl,
  uniforms: Uniforms,
  canvas: HTMLCanvasElement,
  size: ReturnType<typeof backingStoreSize> & { deviceRatio: number },
) {
  const baseRatio = Math.min(size.deviceRatio, 2);
  const baseHeight = canvas.clientHeight * baseRatio;
  gl.uniform2f(uniforms.R, size.width, size.height);
  gl.uniform1f(
    uniforms.LINEW,
    Math.max(2.2, Math.min(4.5, baseHeight / 90)) *
      (size.dpr / baseRatio) *
      birdParams.line,
  );
  gl.uniform1f(uniforms.HATCH, canvas.clientHeight < 160 ? 0 : 1);
}

function fitCanvas(canvas: HTMLCanvasElement) {
  const deviceRatio = window.devicePixelRatio || 1;
  const size = backingStoreSize(canvas, deviceRatio);
  if (size.width === 0 || size.height === 0) return null;
  if (canvas.width !== size.width || canvas.height !== size.height) {
    canvas.width = size.width;
    canvas.height = size.height;
  }
  return { ...size, deviceRatio };
}

function prefersStill(opts: BirdOptions) {
  return (
    opts.still ??
    (typeof matchMedia === "function" &&
      matchMedia("(prefers-reduced-motion: reduce)").matches)
  );
}

interface BirdScene {
  gl: Gl;
  uniforms: Uniforms;
  canvas: HTMLCanvasElement;
  ink: [number, number, number];
  geometry: ReturnType<typeof birdGeometry>;
}

function paintBird(
  scene: BirdScene,
  size: NonNullable<ReturnType<typeof fitCanvas>>,
  frame: ReturnType<typeof birdFrame>,
) {
  const { gl, uniforms, canvas, ink, geometry } = scene;
  gl.viewport(0, 0, size.width, size.height);
  setCanvasUniforms(gl, uniforms, canvas, size);
  setFrameUniforms(gl, uniforms, frame);
  gl.uniform3fv(uniforms.INK, ink);
  setBirdShapeUniforms(gl, uniforms, geometry);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

function createScene(
  gl: Gl,
  canvas: HTMLCanvasElement,
  opts: BirdOptions,
): BirdScene {
  return {
    gl,
    uniforms: setUpProgram(gl),
    canvas,
    ink: hex(opts.ink ?? DEFAULT_INK),
    geometry: birdGeometry(birdParams),
  };
}

function createDrawer(scene: BirdScene, opts: BirdOptions, still: boolean) {
  const t0 = performance.now();
  let squashAt = -9e9;
  let lastStep = -1;
  const stepAt = (now: number) => Math.floor(((now - t0) / 1000) * FPS);
  return {
    isNewStep: (now: number) => stepAt(now) !== lastStep,
    squash(now: number) {
      if (now - squashAt > POKE_COOLDOWN_MS) squashAt = now;
    },
    draw(now: number) {
      const step = stepAt(now);
      lastStep = step;
      const size = fitCanvas(scene.canvas);
      if (!size) return;
      paintBird(
        scene,
        size,
        birdFrame(birdParams, {
          mood: opts.mood(),
          ts: still ? 0 : (step / FPS) * birdParams.speed,
          sinceSquash: (now - squashAt) / 1000,
          framing: opts.framing,
        }),
      );
    },
  };
}

export function startBird(
  canvas: HTMLCanvasElement,
  opts: BirdOptions,
): BirdHandle | null {
  const gl = webgl(canvas);
  if (!gl) return null;
  const still = prefersStill(opts);
  const drawer = createDrawer(createScene(gl, canvas, opts), opts, still);
  let raf = 0;

  function loop(now: number) {
    if (still) {
      drawer.draw(now);
      return;
    }
    raf = requestAnimationFrame(loop);
    if (drawer.isNewStep(now)) drawer.draw(now);
  }
  raf = requestAnimationFrame(loop);

  return {
    stop() {
      cancelAnimationFrame(raf);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
    poke() {
      const now = performance.now();
      drawer.squash(now);
      if (still) drawer.draw(now);
    },
    redraw() {
      if (still) drawer.draw(performance.now());
    },
  };
}
