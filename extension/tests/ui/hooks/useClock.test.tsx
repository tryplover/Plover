// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useClock } from "@/ui/hooks/useClock";

const START = 1_000_000;
let shown: number[] = [];
let root: Root;
let frames: Map<number, FrameRequestCallback>;

function Probe({ read }: { read?: () => number }) {
  shown.push(useClock(read));
  return null;
}

function runFrames() {
  const due = [...frames.values()];
  frames.clear();
  for (const frame of due) frame(0);
}

const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

beforeEach(() => {
  Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
  vi.setSystemTime(START);
  shown = [];
  frames = new Map();
  let nextId = 1;
  vi.stubGlobal("requestAnimationFrame", (frame: FrameRequestCallback) => {
    frames.set(nextId, frame);
    return nextId++;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
  root = createRoot(document.createElement("div"));
});

afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("ticks once a second while the page paints", () => {
  act(() => root.render(<Probe />));
  advance(1000);
  act(runFrames);
  advance(1000);
  act(runFrames);
  expect(shown).toEqual([START, START + 1000, START + 2000]);
});

it("does not render while no frame is painted, then catches up once", () => {
  act(() => root.render(<Probe />));
  advance(60_000);
  expect(shown).toEqual([START]);
  act(runFrames);
  expect(shown).toEqual([START, START + 60_000]);
});

it("shows the current time in the first frame painted after being hidden", () => {
  act(() => root.render(<Probe />));
  advance(60_000);
  Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", false);
  runFrames();
  expect(shown.at(-1)).toBe(START + 60_000);
});

it("renders only when a coarser reading changes", () => {
  const readTenSeconds = () => Math.floor(Date.now() / 10_000);
  act(() => root.render(<Probe read={readTenSeconds} />));
  for (let second = 0; second < 9; second++) {
    advance(1000);
    act(runFrames);
  }
  expect(new Set(shown)).toEqual(new Set([START / 10_000]));
  advance(1000);
  act(runFrames);
  expect(shown.at(-1)).toBe(START / 10_000 + 1);
});

it("stops when it unmounts", () => {
  act(() => root.render(<Probe />));
  advance(1000);
  act(() => root.unmount());
  expect(frames.size).toBe(0);
  expect(vi.getTimerCount()).toBe(0);
  root = createRoot(document.createElement("div"));
});
