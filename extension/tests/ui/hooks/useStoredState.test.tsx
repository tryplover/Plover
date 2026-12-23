// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";
import { useStoredState } from "@/ui/hooks/useStoredState";

let state: ReturnType<typeof useStoredState>;
let root: Root;

function Probe() {
  state = useStoredState();
  return null;
}

const mount = () => act(async () => root.render(<Probe />));
const store = (items: Record<string, unknown>) =>
  act(() => fakeBrowser.storage.local.set(items));

beforeEach(() => {
  Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  fakeBrowser.reset();
  root = createRoot(document.createElement("div"));
});

afterEach(() => {
  act(() => root.unmount());
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("reads what is stored, with defaults for the rest", async () => {
  await store({ dragHintSeen: true });
  await mount();
  expect(state).toMatchObject({
    ready: true,
    local: { dragHintSeen: true, tasks: [] },
    settings: { workMinutes: 25 },
  });
});

it("follows a change without reading storage again or touching other keys", async () => {
  await mount();
  const { sessions } = state.local;
  const read = vi.spyOn(fakeBrowser.storage.local, "get");
  await store({ dragHintSeen: true });
  expect(state.local.dragHintSeen).toBe(true);
  expect(state.local.sessions).toBe(sessions);
  expect(read).not.toHaveBeenCalled();
});

it("falls back to the default when a key is removed or unreadable", async () => {
  await store({ dragHintSeen: true, needsSignIn: false });
  await mount();
  await act(() => fakeBrowser.storage.local.remove("dragHintSeen"));
  await store({ needsSignIn: "yes" });
  expect(state.local.dragHintSeen).toBe(false);
  expect(state.local.needsSignIn).toBe(true);
});

it("follows settings changes", async () => {
  await mount();
  await act(() =>
    fakeBrowser.storage.sync.set({ settings: { workMinutes: 15 } }),
  );
  expect(state.settings).toMatchObject({
    workMinutes: 15,
    shortBreakMinutes: 5,
  });
});

it("keeps a change that lands while the first read is in flight", async () => {
  const before = await fakeBrowser.storage.local.get(null);
  let finishFirstRead: (stored: Record<string, unknown>) => void = () =>
    undefined;
  vi.spyOn(fakeBrowser.storage.local, "get").mockImplementationOnce(
    () => new Promise((resolve) => (finishFirstRead = resolve)),
  );
  await mount();
  expect(state.ready).toBe(false);
  await store({ dragHintSeen: true });
  await act(async () => finishFirstRead(before));
  expect(state.ready).toBe(true);
  expect(state.local.dragHintSeen).toBe(true);
});
