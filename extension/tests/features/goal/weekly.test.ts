import { describe, expect, it } from "vitest";
import { focusedDays, goalProgress, weekStart } from "@/features/goal/weekly";
import { makeSession } from "../../support/factories";
import type { Session } from "@/shared/types";

const local = (
  year: number,
  month: number,
  day: number,
  { hour = 0, minute = 0 } = {},
) => new Date(year, month - 1, day, hour, minute).getTime();

const sess = (startedAt: number, over: Partial<Session> = {}): Session =>
  makeSession({ startedAt, ...over });

describe("weekStart", () => {
  it("returns local Monday 00:00 for a midweek time", () => {
    expect(weekStart(local(2026, 10, 28, { hour: 14, minute: 5 }))).toBe(
      local(2026, 10, 26),
    );
  });

  it("treats Sunday 23:30 as part of the week that began the previous Monday", () => {
    expect(weekStart(local(2026, 11, 1, { hour: 23, minute: 30 }))).toBe(
      local(2026, 10, 26),
    );
  });

  it("starts a new week on Monday 00:10", () => {
    expect(weekStart(local(2026, 11, 2, { hour: 0, minute: 10 }))).toBe(
      local(2026, 11, 2),
    );
  });

  it("returns Monday itself at 00:00", () => {
    expect(weekStart(local(2026, 10, 26))).toBe(local(2026, 10, 26));
  });
});

describe("focusedDays", () => {
  const now = local(2026, 10, 29, { hour: 12 });

  it("marks days with a completed work session", () => {
    const days = focusedDays(
      [
        sess(local(2026, 10, 26, { hour: 9 })),
        sess(local(2026, 10, 28, { hour: 23, minute: 59 })),
      ],
      now,
    );
    expect(days).toEqual([true, false, true, false, false, false, false]);
  });

  it("ignores breaks, incomplete sessions and other weeks", () => {
    const days = focusedDays(
      [
        sess(local(2026, 10, 27, { hour: 9 }), {
          phase: "break" as Session["phase"],
        }),
        sess(local(2026, 10, 27, { hour: 10 }), { completed: false }),
        sess(local(2026, 10, 25, { hour: 23, minute: 30 })),
        sess(local(2026, 11, 2, { hour: 0, minute: 10 })),
      ],
      now,
    );
    expect(days.every((day) => !day)).toBe(true);
  });

  it("splits Sunday 23:30 and Monday 00:10 across weeks", () => {
    const sunday = sess(local(2026, 11, 1, { hour: 23, minute: 30 }));
    const monday = sess(local(2026, 11, 2, { hour: 0, minute: 10 }));
    const thisWeek = focusedDays(
      [sunday, monday],
      local(2026, 11, 1, { hour: 23, minute: 45 }),
    );
    expect(thisWeek).toEqual([false, false, false, false, false, false, true]);
    const nextWeek = focusedDays(
      [sunday, monday],
      local(2026, 11, 2, { hour: 8 }),
    );
    expect(nextWeek).toEqual([true, false, false, false, false, false, false]);
  });

  it("uses local calendar days across the DST change", () => {
    const days = focusedDays(
      [
        sess(local(2026, 11, 1, { hour: 0, minute: 30 })),
        sess(local(2026, 11, 1, { hour: 23, minute: 30 })),
      ],
      local(2026, 11, 1, { hour: 23, minute: 50 }),
    );
    expect(days.filter(Boolean)).toHaveLength(1);
    expect(days[6]).toBe(true);
  });
});

describe("goalProgress", () => {
  const now = local(2026, 10, 29, { hour: 12 });
  const sessions = [
    sess(local(2026, 10, 26, { hour: 9 })),
    sess(local(2026, 10, 27, { hour: 9 })),
  ];

  it("is null when the goal is off", () => {
    expect(goalProgress(sessions, now, null)).toBeNull();
  });

  it("reports progress below the goal", () => {
    expect(goalProgress(sessions, now, 4)).toEqual({
      done: 2,
      goal: 4,
      met: false,
      days: [true, true, false, false, false, false, false],
    });
  });

  it("is met at or above the goal", () => {
    expect(goalProgress(sessions, now, 2)?.met).toBe(true);
    expect(goalProgress(sessions, now, 1)?.met).toBe(true);
  });
});
