// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Buddy } from "@/ui/components/Buddy";
import { startBird } from "@/ui/bird/renderer";

vi.mock("@/ui/bird/renderer", () => ({ startBird: vi.fn() }));

let root: Root;

const stillOption = () => vi.mocked(startBird).mock.lastCall?.[1].still;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.mocked(startBird).mockReturnValue({
    stop: vi.fn(),
    poke: vi.fn(),
    redraw: vi.fn(),
  });
  root = createRoot(document.createElement("div"));
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it("draws one still frame when asked to", () => {
  act(() => root.render(<Buddy state="nudging" still />));
  expect(stillOption()).toBe(true);
});

it("animates unless reduced motion says otherwise", () => {
  act(() => root.render(<Buddy state="nudging" />));
  expect(stillOption()).toBeUndefined();
});
