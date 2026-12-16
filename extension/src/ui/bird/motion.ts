import type { BuddyAnimationState } from "@/shared/types";
import { birdGeometry, type BirdParams } from "./params";

export type BirdMood = "idle" | "focus" | "done" | "peek";
export type BirdFraming = "full" | "face";

const DEG = Math.PI / 180;
const FACE_ZOOM = 0.42;
const FACE_FRAME_DROP = -0.03;

export function moodFor(state: BuddyAnimationState): BirdMood {
  if (state === "focus") return "focus";
  if (state === "celebrating") return "done";
  return "idle";
}

export interface BirdFrameInput {
  mood: BirdMood;
  ts: number;
  sinceSquash: number;
  framing: BirdFraming;
}

export interface BirdFrame {
  yaw: number;
  pitch: number;
  pivot: number;
  viewX: number;
  bob: number;
  lean: number;
  ho: [number, number, number];
  blink: number;
  happy: number;
  sq: number;
  zoom: number;
  frameY: number;
}

export function birdFrame(P: BirdParams, input: BirdFrameInput): BirdFrame {
  const { mood, ts, sinceSquash: sq, framing } = input;
  const calm = mood === "focus" || mood === "peek" ? 0.6 : 1;
  const duck =
    mood === "peek" && sq < 0.7 ? -0.26 * Math.sin((Math.PI * sq) / 0.7) : 0;
  const js = mood === "peek" ? sq - 0.55 : sq;
  const jel =
    js > 0 && js < 1.6
      ? Math.sin(js * Math.PI * 2 * 1.7) * Math.exp(-js * 4)
      : 0;
  const jelLag =
    js > 0.07 && js < 1.7
      ? Math.sin((js - 0.07) * Math.PI * 2 * 1.7) * Math.exp(-(js - 0.07) * 3.4)
      : 0;
  const hop =
    mood === "done" ? Math.pow(Math.abs(Math.sin(ts * 3.2)), 1.6) * 0.12 : 0;
  const hopLag =
    mood === "done"
      ? Math.pow(Math.abs(Math.sin(ts * 3.2 - 0.35)), 1.6) * 0.12
      : 0;
  const br = Math.sin(ts * 1.7 * calm);
  const brLag = Math.sin(ts * 1.7 * calm - 0.9);
  const sw = Math.sin(ts * 0.5);
  const swLag = Math.sin(ts * 0.5 - 0.8);
  let look = 0;
  if (mood === "peek") {
    const c = ts % 11;
    look = c > 6 && c < 9.5 ? Math.sin((Math.PI * (c - 6)) / 3.5) : 0;
    look = look * look * (3 - 2 * look);
  }
  const G = birdGeometry(P);
  const frameY =
    framing === "face"
      ? G.headY + FACE_FRAME_DROP
      : P.frameY + (mood === "peek" && P.peekAnchor ? G.headY - 0.5 : 0);
  const yaw = P.yaw * DEG + sw * P.sway * calm - look * 0.45;
  const zFront = P.headZ + P.headR + 0.1;
  const zBack = P.bodyZ - P.tailLen;
  const bl = P.blinkEvery;
  const blink =
    ts % bl > bl - 0.15 || (mood === "focus" && ts % 9 > 6.5) ? 1 : 0;
  return {
    yaw,
    pitch: P.pitch * DEG,
    pivot: G.bodyCY,
    viewX: P.autoCenter ? -0.5 * (zFront + zBack) * Math.sin(yaw) : 0,
    bob: hop + duck,
    lean: sw * P.lean * calm,
    ho: [
      swLag * 0.03 * calm - look * 0.03,
      brLag * 0.012 * calm +
        (jel - jelLag) * 0.09 +
        (hopLag - hop) * 0.6 +
        (mood === "focus" ? -0.02 : 0),
      0,
    ],
    blink,
    happy: mood === "done" ? 1 : 0,
    sq: (1 + br * P.breathe * calm) * (1 - P.jelly * jel),
    zoom: framing === "face" ? P.zoom * FACE_ZOOM : P.zoom,
    frameY,
  };
}
