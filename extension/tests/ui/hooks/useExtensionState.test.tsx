// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";
import { useExtensionState } from "@/ui/hooks/useExtensionState";
import { T0 } from "../../support/clock";

let now = 0;
let root: Root;

function Probe() {
  now = useExtensionState().now;
  return null;
}

beforeEach(async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(T0);
  fakeBrowser.reset();
  root = createRoot(document.createElement("div"));
  await act(async () => root.render(<Probe />));
});
afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const store = () =>
  act(() => fakeBrowser.storage.local.set({ dragHintSeen: true }));

it("is never older than the state it comes with", async () => {
  vi.setSystemTime(T0 + 900);
  await store();
  expect(now).toBe(T0 + 900);
});
