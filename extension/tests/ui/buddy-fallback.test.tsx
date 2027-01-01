// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Buddy } from "@/ui/components/Buddy";
import { startBird } from "@/ui/bird/renderer";

vi.mock("@/ui/bird/renderer", () => ({ startBird: vi.fn() }));

const host = document.createElement("div");
let root: Root;

function show() {
  act(() => root.render(<Buddy state="working" />));
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.mocked(startBird).mockReturnValue({
    stop: vi.fn(),
    poke: vi.fn(),
    redraw: vi.fn(),
  });
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it("shows the still image when WebGL never starts", () => {
  vi.mocked(startBird).mockReturnValue(null);
  show();
  expect(host.querySelector("img")?.src).toContain("bird-face-still.png");
});

it("shows the still image when the context is lost", () => {
  show();
  const canvas = host.querySelector("canvas");
  expect(canvas).not.toBeNull();
  act(() => {
    canvas?.dispatchEvent(new Event("webglcontextlost"));
  });
  expect(host.querySelector("canvas")).toBeNull();
  expect(host.querySelector("img")?.src).toContain("bird-face-still.png");
});
