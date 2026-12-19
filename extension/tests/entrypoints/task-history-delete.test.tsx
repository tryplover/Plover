// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Task } from "@/shared/types";

const replies: ((result: { ok: true }) => void)[] = [];
vi.mock("@/shared/messages", () => ({
  sendCommand: vi.fn(() => new Promise((resolve) => replies.push(resolve))),
}));
import { TasksTab } from "@/entrypoints/task-history/tasks-tab";

const EMPTY = "Tasks you finish show up here.";
const NOW = 1_700_000_000_000;
let host: HTMLDivElement;
let root: Root;

function doneTask(id: string, title: string): Task {
  return {
    id,
    title,
    steps: [],
    createdAt: 1,
    doneAt: NOW,
    lastActiveAt: 1,
  } as Task;
}

async function show(tasks: Task[]) {
  await act(async () =>
    root.render(<TasksTab tasks={tasks} sessions={[]} now={NOW} />),
  );
}

async function click(label: string) {
  const button = host.querySelector<HTMLButtonElement>(
    `button[aria-label="${label}"]`,
  );
  await act(async () => button?.click());
}

async function reply() {
  await act(async () => replies.shift()?.({ ok: true }));
}

beforeEach(() => {
  Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

describe("deleting finished tasks", () => {
  it("does not flash the empty card while the delete is in flight", async () => {
    await show([doneTask("a", "Alpha")]);
    await click("Delete Alpha");
    await show([]);
    expect(host.textContent).not.toContain(EMPTY);
    await reply();
    expect(host.textContent).toContain("Deleted “Alpha”");
  });

  it("keeps the last delete's notice for the full undo window", async () => {
    vi.useFakeTimers();
    await show([doneTask("a", "Alpha"), doneTask("b", "Beta")]);
    await click("Delete Alpha");
    await click("Delete Beta");
    await reply();
    await act(() => vi.advanceTimersByTimeAsync(3000));
    await reply();
    await act(() => vi.advanceTimersByTimeAsync(2500));
    expect(host.textContent).toContain("Deleted “Beta”");
  });
});
