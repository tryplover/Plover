// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { PanelBird } from "@/ui/components/PanelBird";

const host = document.createElement("div");
let root: Root;
const motion = Object.assign(new EventTarget(), { matches: false });
const observers: FakeIntersectionObserver[] = [];

class FakeIntersectionObserver {
  readonly observe = vi.fn();
  readonly disconnect = vi.fn();
  constructor(
    private readonly callback: (entries: { isIntersecting: boolean }[]) => void,
  ) {
    observers.push(this);
  }
  report(isIntersecting: boolean) {
    this.callback([{ isIntersecting }]);
  }
}

function source() {
  return host.querySelector("img")?.src;
}
function reveal(isIntersecting: boolean) {
  act(() => observers.at(-1)?.report(isIntersecting));
}
function render(celebrating: boolean) {
  act(() => root.render(<PanelBird celebrating={celebrating} />));
}
function advance(milliseconds: number) {
  act(() => {
    vi.advanceTimersByTime(milliseconds);
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
  motion.matches = false;
  observers.length = 0;
  vi.stubGlobal("matchMedia", () => motion);
  vi.spyOn(Math, "random").mockReturnValue(0);
  root = createRoot(host);
  render(false);
});
afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
it("plays a different reaction each time the panel is shown, then returns to idle", () => {
  expect(source()).toContain("idle.webp");
  reveal(true);
  expect(source()).toContain("peek.webp");
  advance(6000);
  expect(source()).toContain("idle.webp");
  reveal(false);
  expect(source()).toContain("idle.webp");
  reveal(true);
  expect(source()).toContain("swoop.webp");
  advance(6000);
  expect(source()).toContain("idle.webp");
});
it("does not replay while the panel stays visible", () => {
  reveal(true);
  advance(6000);
  reveal(true);
  expect(source()).toContain("idle.webp");
});
it("swoops when a task is finished, once, even after the celebration ends", () => {
  reveal(true);
  advance(2000);
  render(true);
  expect(source()).toContain("swoop.webp");
  advance(3000);
  render(false);
  expect(source()).toContain("swoop.webp");
  advance(3000);
  expect(source()).toContain("idle.webp");
});
it("swoops when it appears during a celebration", () => {
  render(true);
  reveal(true);
  expect(source()).toContain("swoop.webp");
});
it("is not a control", () => {
  expect(host.querySelector("button")).toBeNull();
});
it("stops observing on unmount", () => {
  const observer = observers.at(-1);
  act(() => root.unmount());
  expect(observer?.disconnect).toHaveBeenCalled();
  root = createRoot(host);
});
it("replaces playback with a still when reduced motion is enabled", () => {
  motion.matches = true;
  act(() => {
    motion.dispatchEvent(new Event("change"));
  });
  expect(source()).toContain("rest.webp");
  expect(host.querySelector("button")).toBeNull();
  expect(vi.getTimerCount()).toBe(0);
});
it("gives every play its own address, so Chrome starts the clip over", () => {
  render(true);
  const first = source();
  advance(6000);
  expect(source()).toMatch(/idle\.webp$/);
  render(false);
  render(true);
  expect(source()).toContain("swoop.webp");
  expect(source()).not.toBe(first);
});
