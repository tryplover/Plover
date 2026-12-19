import { describe, expect, it } from "vitest";
import { isPomodoro, startedWithin } from "@/features/stats/session";
import type { Session } from "@/shared/types";

const base: Session = {
  id: "a",
  taskId: null,
  phase: "work",
  startedAt: 100,
  endedAt: 200,
  completed: true,
};

describe("isPomodoro", () => {
  it("is true only for completed countdown work", () => {
    expect(isPomodoro(base)).toBe(true);
    expect(isPomodoro({ ...base, completed: false })).toBe(false);
    expect(isPomodoro({ ...base, mode: "stopwatch" })).toBe(false);
    expect(isPomodoro({ ...base, phase: "shortBreak" })).toBe(false);
  });
});

describe("startedWithin", () => {
  it("includes the start and excludes the end", () => {
    expect(startedWithin(base, 100, 101)).toBe(true);
    expect(startedWithin(base, 101, 200)).toBe(false);
    expect(startedWithin(base, 0, 100)).toBe(false);
  });
});
