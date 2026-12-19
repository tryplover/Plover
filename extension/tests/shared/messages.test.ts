import { describe, expect, it } from "vitest";
import { isCommand, parseCommandResult } from "@/shared/messages";

describe("isCommand", () => {
  it("accepts known command types", () => {
    expect(isCommand({ type: "timer/start" })).toBe(true);
    expect(isCommand({ type: "step/toggle", taskId: "a", stepId: "b" })).toBe(
      true,
    );
  });

  it("rejects everything else", () => {
    for (const value of [
      null,
      undefined,
      "timer/start",
      42,
      {},
      { type: 1 },
      { type: "nope" },
      { type: "constructor" },
    ]) {
      expect(isCommand(value)).toBe(false);
    }
  });
});

describe("isCommand usage/opened", () => {
  it("requires a known surface", () => {
    expect(isCommand({ type: "usage/opened", surface: "popup" })).toBe(true);
    expect(isCommand({ type: "usage/opened", surface: "nope" })).toBe(false);
    expect(isCommand({ type: "usage/opened" })).toBe(false);
  });
});

describe("isCommand with unknown types", () => {
  it("rejects a type that is not a command, even with a plausible shape", () => {
    expect(isCommand({ type: "timer/explode" })).toBe(false);
    expect(isCommand({ type: "__proto__" })).toBe(false);
    expect(isCommand({ type: "toString" })).toBe(false);
  });

  it("rejects arrays and other non-record values", () => {
    expect(isCommand(["timer/start"])).toBe(false);
  });
});

describe("parseCommandResult", () => {
  it("passes through ok results with and without data", () => {
    expect(parseCommandResult({ ok: true })).toEqual({ ok: true });
    expect(parseCommandResult({ ok: true, data: { n: 1 } })).toEqual({
      ok: true,
      data: { n: 1 },
    });
  });

  it("passes through failures that carry a message", () => {
    expect(parseCommandResult({ ok: false, error: "nope" })).toEqual({
      ok: false,
      error: "nope",
    });
  });

  it("turns a missing response into a failure", () => {
    expect(parseCommandResult(undefined)).toEqual({
      ok: false,
      error: "No response from background",
    });
    expect(parseCommandResult(null).ok).toBe(false);
    expect(parseCommandResult("ok").ok).toBe(false);
  });

  it("turns malformed results into failures instead of trusting them", () => {
    expect(parseCommandResult({ ok: false }).ok).toBe(false);
    expect(parseCommandResult({ ok: false, error: 3 }).ok).toBe(false);
    expect(parseCommandResult({ ok: "yes" }).ok).toBe(false);
    expect(parseCommandResult({}).ok).toBe(false);
  });
});
