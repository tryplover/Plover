import { describe, expect, it } from "vitest";
import type { Command, CommandResult } from "@/shared/messages";
import {
  OPEN_WINDOW_MS,
  appendToOutbox,
  eventForCommand,
  isUsageSurface,
  removeSent,
  shouldRecordOpen,
  toRow,
  type UsageEvent,
} from "@/features/usage/events";

const ok = (data?: unknown): CommandResult => ({ ok: true, data });
const task = {
  id: "t",
  title: "secret",
  steps: [],
  createdAt: 0,
  doneAt: null,
};

function ev(id: string, at = 0): UsageEvent {
  return { id, event: "x", props: {}, at, version: "1.0.0" };
}

describe("eventForCommand", () => {
  const cases: [string, Command, CommandResult, unknown][] = [
    [
      "google sign-in",
      { type: "auth/google" },
      ok(),
      { event: "signed_in", props: { method: "google" } },
    ],
    [
      "handoff",
      { type: "auth/handoff", tokenHash: "h" },
      ok(),
      { event: "signed_in", props: { method: "handoff" } },
    ],
    [
      "password sign-in",
      { type: "auth/password", mode: "signIn", email: "a", password: "b" },
      ok(),
      { event: "signed_in", props: { method: "password" } },
    ],
    [
      "sign-up needing confirmation",
      { type: "auth/password", mode: "signUp", email: "a", password: "b" },
      ok({ confirmEmail: true }),
      { event: "signed_up", props: { confirmEmail: true } },
    ],
    [
      "sign-up with session",
      { type: "auth/password", mode: "signUp", email: "a", password: "b" },
      ok(),
      { event: "signed_up", props: { confirmEmail: false } },
    ],
    [
      "breakdown",
      { type: "task/decompose", text: "private" },
      ok({ steps: [{}, {}] }),
      {
        event: "breakdown_requested",
        props: { aiFailed: false, steps: 2, limited: false },
      },
    ],
    [
      "breakdown failed and limited",
      { type: "task/decompose", text: "private" },
      ok({ steps: [], aiFailed: true, limitedFor: 30 }),
      {
        event: "breakdown_requested",
        props: { aiFailed: true, steps: 0, limited: true },
      },
    ],
    [
      "new task",
      {
        type: "task/save",
        task: { ...task, steps: [{ id: "s", title: "x", done: false }] },
      },
      ok({ created: true }),
      { event: "task_created", props: { steps: 1 } },
    ],
    [
      "mark done",
      { type: "task/markDone", taskId: "t" },
      ok(),
      { event: "task_done", props: {} },
    ],
    [
      "timer start",
      { type: "timer/start", justFive: true },
      ok(),
      {
        event: "timer_started",
        props: { via: "timer/start", justFive: true },
      },
    ],
    [
      "task resume",
      { type: "task/resume", taskId: "t" },
      ok(),
      {
        event: "timer_started",
        props: { via: "task/resume", justFive: false },
      },
    ],
    [
      "start recent",
      { type: "task/startRecent" },
      ok(),
      {
        event: "timer_started",
        props: { via: "task/startRecent", justFive: false },
      },
    ],
    [
      "check-in picked",
      { type: "checkin/answer", stepId: "s" },
      ok(),
      { event: "checkin_answered", props: { picked: true } },
    ],
    [
      "check-in none",
      { type: "checkin/answer", stepId: null },
      ok(),
      { event: "checkin_answered", props: { picked: false } },
    ],
    [
      "focus",
      { type: "focus/set", on: true },
      ok(),
      { event: "focus_set", props: { on: true } },
    ],
    [
      "blocking",
      { type: "blocking/set", on: false },
      ok(),
      { event: "blocking_set", props: { on: false, sites: 3 } },
    ],
    [
      "peek",
      { type: "blocking/peek", domain: "secret.com", minutes: 5 },
      ok(),
      { event: "peek_used", props: { minutes: 5 } },
    ],
    [
      "calendar connect",
      { type: "calendar/connect" },
      ok(),
      { event: "calendar_connected", props: {} },
    ],
    [
      "calendar disconnect",
      { type: "calendar/disconnect" },
      ok(),
      { event: "calendar_disconnected", props: {} },
    ],
  ];

  it.each(cases)("maps %s", (_name, cmd, result, expected) => {
    expect(eventForCommand(cmd, result, 3)).toEqual(expected);
  });

  it("returns null for failed results", () => {
    expect(
      eventForCommand(
        { type: "focus/set", on: true },
        { ok: false, error: "x" },
      ),
    ).toBeNull();
  });

  it("returns null for an existing task save", () => {
    expect(
      eventForCommand({ type: "task/save", task }, ok({ created: false })),
    ).toBeNull();
  });

  it("returns null for unmapped commands and usage/opened", () => {
    expect(eventForCommand({ type: "timer/pause" }, ok())).toBeNull();
    expect(
      eventForCommand({ type: "usage/opened", surface: "popup" }, ok()),
    ).toBeNull();
  });
});

describe("isUsageSurface", () => {
  it("accepts only known surfaces", () => {
    expect(isUsageSurface("popup")).toBe(true);
    expect(isUsageSurface("nope")).toBe(false);
    expect(isUsageSurface(undefined)).toBe(false);
  });
});

describe("shouldRecordOpen", () => {
  it("records the first open and after the window per surface", () => {
    expect(shouldRecordOpen({}, "popup", 1000)).toBe(true);
    expect(shouldRecordOpen({ popup: 1000 }, "popup", 1000 + 1)).toBe(false);
    expect(
      shouldRecordOpen({ popup: 1000 }, "popup", 1000 + OPEN_WINDOW_MS),
    ).toBe(true);
    expect(shouldRecordOpen({ popup: 1000 }, "options", 2000)).toBe(true);
  });
});

describe("outbox", () => {
  it("appends and keeps the newest cap", () => {
    const out = appendToOutbox([ev("a"), ev("b")], [ev("c"), ev("d")], 3);
    expect(out.map((e) => e.id)).toEqual(["b", "c", "d"]);
  });

  it("removes sent ids", () => {
    expect(
      removeSent([ev("a"), ev("b"), ev("c")], ["a", "c"]).map((e) => e.id),
    ).toEqual(["b"]);
  });
});

describe("toRow", () => {
  it("maps to the table columns", () => {
    expect(
      toRow({
        id: "u",
        event: "opened",
        props: { surface: "popup" },
        at: Date.UTC(2026, 0, 2, 3, 4, 5),
        version: "0.9.0",
      }),
    ).toEqual({
      client_id: "u",
      event: "opened",
      props: { surface: "popup" },
      ext_version: "0.9.0",
      occurred_at: "2026-01-02T03:04:05.000Z",
    });
  });
});
