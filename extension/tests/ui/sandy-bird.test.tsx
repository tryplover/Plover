// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { SandyBird } from "@/ui/components/SandyBird";

const host = document.createElement("div");
let root: Root;
const motion = Object.assign(new EventTarget(), { matches: false });

function source() {
  return host.querySelector("img")?.src;
}
function show(reaction: "peek" | "swoop", cue: number) {
  act(() => root.render(<SandyBird reaction={reaction} cue={cue} />));
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  motion.matches = false;
  vi.stubGlobal("matchMedia", () => motion);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("idles until a reaction is cued", () => {
  show("peek", 0);
  expect(source()).toContain("idle.webp");
});

it("plays the cued reaction once, then returns to idle", () => {
  show("peek", 1);
  expect(source()).toContain("peek.webp");
  act(() => {
    vi.advanceTimersByTime(6000);
  });
  expect(source()).toContain("idle.webp");
});

it("plays again when the cue changes", () => {
  show("peek", 1);
  act(() => {
    vi.advanceTimersByTime(6000);
  });
  show("swoop", 2);
  expect(source()).toContain("swoop.webp");
});

it("shows the resting still and plays nothing under reduced motion", () => {
  motion.matches = true;
  show("peek", 1);
  expect(source()).toContain("rest.webp");
  expect(host.querySelector("img")?.alt).toBe("Plover is resting");
});

it("plays a repeated clip from a new address, so Chrome restarts it", () => {
  show("peek", 1);
  const first = source();
  show("peek", 2);
  expect(source()).toContain("peek.webp");
  expect(source()).not.toBe(first);
});
