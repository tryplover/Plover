// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Reply = { ok: true } | { ok: false; error: string };
const replies: ((result: Reply) => void)[] = [];
vi.mock("@/shared/messages", () => ({
  sendCommand: vi.fn(() => new Promise((resolve) => replies.push(resolve))),
}));
import type { Command } from "@/shared/messages";
import { useCommand } from "@/ui/hooks/useCommand";

type Handle = ReturnType<typeof useCommand>;
let handle: Handle;
let host: HTMLDivElement;
let root: Root;

function Probe() {
  handle = useCommand();
  return null;
}

const START: Command = { type: "focus/set", on: true };

async function startRun() {
  let pending: Promise<boolean> = Promise.resolve(false);
  await act(async () => {
    pending = handle.run(START);
  });
  return { done: pending };
}

async function reply(result: Reply) {
  await act(async () => replies.shift()?.(result));
}

beforeEach(() => {
  Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => root.render(<Probe />));
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe("useCommand", () => {
  it("holds the error of a failed run", async () => {
    const pending = await startRun();
    await reply({ ok: false, error: "nope" });
    expect(await pending.done).toBe(false);
    expect(handle.error).toBe("nope");
  });

  it("clears the old error as soon as a retry starts", async () => {
    const first = await startRun();
    await reply({ ok: false, error: "nope" });
    await first.done;
    const retry = await startRun();
    expect(handle.error).toBe("");
    await reply({ ok: true });
    expect(await retry.done).toBe(true);
    expect(handle.error).toBe("");
  });

  it("clearError drops the error", async () => {
    const pending = await startRun();
    await reply({ ok: false, error: "nope" });
    await pending.done;
    await act(async () => handle.clearError());
    expect(handle.error).toBe("");
  });
});
