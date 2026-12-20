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

interface BirdFrameInput {
  mood: BirdMood;
  ts: number;
  sinceSquash: number;
  framing: BirdFraming;
}

interface BirdFrame {
  yaw: number;
  pitch: number;
  pivot: number;
  viewX: number;
  bob: number;
  lean: number;
  ho: [number, number, number];
  blink: number;
  sq: number;
  zoom: number;
  frameY: number;
}

function squashWobble(mood: BirdMood, sq: number) {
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
  return { duck, jel, jelLag };
}

function hopHeights(mood: BirdMood, ts: number) {
  if (mood !== "done") return { hop: 0, hopLag: 0 };
  return {
    hop: Math.pow(Math.abs(Math.sin(ts * 3.2)), 1.6) * 0.12,
    hopLag: Math.pow(Math.abs(Math.sin(ts * 3.2 - 0.35)), 1.6) * 0.12,
  };
}

function peekLook(mood: BirdMood, ts: number) {
  if (mood !== "peek") return 0;
  const cycle = ts % 11;
  const look =
    cycle > 6 && cycle < 9.5 ? Math.sin((Math.PI * (cycle - 6)) / 3.5) : 0;
  return look * look * (3 - 2 * look);
}

function isBlinking(mood: BirdMood, ts: number, blinkEvery: number) {
  return ts % blinkEvery > blinkEvery - 0.15 ||
    (mood === "focus" && ts % 9 > 6.5)
    ? 1
    : 0;
}

function frameCenterY(
  params: BirdParams,
  mood: BirdMood,
  framing: BirdFraming,
  headY: number,
) {
  if (framing === "face") return headY + FACE_FRAME_DROP;
  return params.frameY + (mood === "peek" ? headY - 0.5 : 0);
}

export function birdFrame(
  params: BirdParams,
  input: BirdFrameInput,
): BirdFrame {
  const { mood, ts, sinceSquash: sq, framing } = input;
  const calm = mood === "focus" || mood === "peek" ? 0.6 : 1;
  const { duck, jel, jelLag } = squashWobble(mood, sq);
  const { hop, hopLag } = hopHeights(mood, ts);
  const br = Math.sin(ts * 1.7 * calm);
  const brLag = Math.sin(ts * 1.7 * calm - 0.9);
  const sw = Math.sin(ts * 0.5);
  const swLag = Math.sin(ts * 0.5 - 0.8);
  const look = peekLook(mood, ts);
  const geometry = birdGeometry(params);
  const yaw = params.yaw * DEG + sw * params.sway * calm - look * 0.45;
  const zFront = params.headZ + params.headR + 0.1;
  const zBack = params.bodyZ - params.tailLen;
  return {
    yaw,
    pitch: params.pitch * DEG,
    pivot: geometry.bodyCY,
    viewX: -0.5 * (zFront + zBack) * Math.sin(yaw),
    bob: hop + duck,
    lean: sw * params.lean * calm,
    ho: [
      swLag * 0.03 * calm - look * 0.03,
      brLag * 0.012 * calm +
        (jel - jelLag) * 0.09 +
        (hopLag - hop) * 0.6 +
        (mood === "focus" ? -0.02 : 0),
      0,
    ],
    blink: isBlinking(mood, ts, params.blinkEvery),
    sq: (1 + br * params.breathe * calm) * (1 - params.jelly * jel),
    zoom: framing === "face" ? params.zoom * FACE_ZOOM : params.zoom,
    frameY: frameCenterY(params, mood, framing, geometry.headY),
  };
}
