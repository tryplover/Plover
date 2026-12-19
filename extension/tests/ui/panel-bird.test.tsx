// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { PanelBird } from "@/ui/components/PanelBird";

const host = document.createElement("div");
let root: Root;
const motion = Object.assign(new EventTarget(), { matches: false });
function source() {
  return host.querySelector("img")?.src;
}
function activate() {
  act(() => host.querySelector("button")?.click());
}
function advance(milliseconds: number) {
  act(() => {
    vi.advanceTimersByTime(milliseconds);
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  motion.matches = false;
  vi.stubGlobal("matchMedia", () => motion);
  root = createRoot(host);
  act(() => root.render(<PanelBird />));
});
afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
it("plays one reaction at a time and resets the six second timeout", () => {
  expect(source()).toContain("idle.webp");
  activate();
  expect(source()).toContain("peek.webp");
  advance(3000);
  activate();
  advance(3000);
  expect(source()).toContain("swoop.webp");
  advance(3000);
  expect(source()).toContain("idle.webp");
  activate();
  expect(source()).toContain("sneeze.webp");
  advance(6000);
  activate();
  expect(source()).toContain("peek.webp");
});
it("replaces playback with a still when reduced motion is enabled", () => {
  activate();
  motion.matches = true;
  act(() => {
    motion.dispatchEvent(new Event("change"));
  });
  expect(source()).toContain("rest.webp");
  expect(host.querySelector("button")).toBeNull();
  expect(vi.getTimerCount()).toBe(0);
});
