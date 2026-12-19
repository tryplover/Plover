import { describe, expect, it } from "vitest";
import { bookkeep, type BookkeepingInput } from "@/features/timer/bookkeeping";
import type { TimerState, TimerTransition } from "@/features/timer/types";
import type { Session, Transient } from "@/shared/types";

const NOW = 1_700_000_000_000;
const TRANSIENT: Transient = {
  checkInPending: false,
  checkInTaskId: null,
  nudgeText: "hi",
  nudgeUntil: 42,
  celebrateUntil: 7,
  extendOffer: false,
  awaitingStart: false,
};
const SESSION: Session = {
  id: "old",
  taskId: "t0",
  phase: "work",
  startedAt: 1,
  endedAt: 2,
  completed: true,
};
const newId = () => "new-id";

function stored(overrides: Partial<BookkeepingInput> = {}) {
  return {
    phaseStartedAt: NOW - 1_000,
    activeTaskId: "task-1",
    activeTaskTitle: "Write report",
    cycleId: "cycle-1" as string | null,
    phasePausedMs: 0,
    hasOpenStep: true,
    sessions: [SESSION],
    transient: TRANSIENT,
    ...overrides,
  };
}

const workRunning: TimerState = {
  phase: "work",
  phaseEndsAt: NOW + 60_000,
  blocksCompleted: 0,
  pausedAt: null,
};

describe("bookkeep", () => {
  it("drops a zero-length phase that was cut short, e.g. Stop right after a block ended", () => {
    const breakJustStarted: TimerState = {
      phase: "shortBreak",
      phaseEndsAt: NOW + 300_000,
      blocksCompleted: 1,
      pausedAt: null,
    };
    const transition: TimerTransition = {
      state: {
        phase: "idle",
        phaseEndsAt: 0,
        blocksCompleted: 1,
        pausedAt: null,
      },
      events: [{ type: "stopped", blocksCompleted: 1 }],
    };

    const out = bookkeep(
      breakJustStarted,
      transition,
      stored({ phaseStartedAt: NOW }),
      { nowMs: NOW, newId },
    );

    expect(out.sessions).toEqual([SESSION]);
  });
  it("records a completed work session and sets check-in pending on block completion", () => {
    const prev: TimerState = { ...workRunning, phaseEndsAt: NOW - 500 };
    const transition: TimerTransition = {
      state: {
        phase: "shortBreak",
        phaseEndsAt: NOW + 300_000,
        blocksCompleted: 1,
        pausedAt: null,
      },
      events: [
        { type: "work-block-completed", blocksCompleted: 1 },
        {
          type: "phase-started",
          phase: "shortBreak",
          plannedSeconds: 300,
          blocksCompleted: 1,
        },
      ],
    };

    const out = bookkeep(prev, transition, stored(), { nowMs: NOW, newId });

    expect(out.sessions).toEqual([
      SESSION,
      {
        id: "new-id",
        taskId: "task-1",
        phase: "work",
        startedAt: NOW - 1_000,
        endedAt: NOW - 500,
        completed: true,
        cycleId: "cycle-1",
        pausedMs: 0,
        taskTitle: "Write report",
      },
    ]);
    expect(out.transient).toEqual({
      ...TRANSIENT,
      checkInPending: true,
      checkInTaskId: "task-1",
    });
    expect(out.phaseStartedAt).toBe(NOW);
  });

  it.each([
    ["no task", { activeTaskId: null, hasOpenStep: false }],
    ["a task with every step done", { hasOpenStep: false }],
  ])("sets no check-in for %s", (_, overrides) => {
    const prev: TimerState = { ...workRunning, phaseEndsAt: NOW - 500 };
    const transition: TimerTransition = {
      state: {
        phase: "shortBreak",
        phaseEndsAt: NOW + 300_000,
        blocksCompleted: 1,
        pausedAt: null,
      },
      events: [{ type: "work-block-completed", blocksCompleted: 1 }],
    };
    const out = bookkeep(prev, transition, stored(overrides), {
      nowMs: NOW,
      newId,
    });
    expect(out.transient.checkInPending).toBe(false);
    expect(out.sessions.at(-1)?.completed).toBe(true);
  });

  it("records an early stop while paused at pausedAt and clears check-in", () => {
    const prev: TimerState = { ...workRunning, pausedAt: NOW - 2_000 };
    const transition: TimerTransition = {
      state: {
        phase: "idle",
        phaseEndsAt: 0,
        blocksCompleted: 0,
        pausedAt: null,
      },
      events: [{ type: "stopped", blocksCompleted: 0 }],
    };

    const out = bookkeep(
      prev,
      transition,
      stored({
        phaseStartedAt: NOW - 60_000,
        transient: { ...TRANSIENT, checkInPending: true },
      }),
      { nowMs: NOW, newId },
    );

    expect(out.sessions.at(-1)).toEqual({
      id: "new-id",
      taskId: "task-1",
      phase: "work",
      startedAt: NOW - 60_000,
      endedAt: NOW - 2_000,
      completed: false,
      cycleId: "cycle-1",
      pausedMs: 0,
      taskTitle: "Write report",
    });
    expect(out.transient.checkInPending).toBe(false);
    expect(out.phaseStartedAt).toBeNull();
  });

  it("ends an unpaused early stop at nowMs", () => {
    const transition: TimerTransition = {
      state: {
        phase: "idle",
        phaseEndsAt: 0,
        blocksCompleted: 0,
        pausedAt: null,
      },
      events: [{ type: "stopped", blocksCompleted: 0 }],
    };

    const out = bookkeep(workRunning, transition, stored(), {
      nowMs: NOW,
      newId,
    });

    expect(out.sessions.at(-1)?.endedAt).toBe(NOW);
    expect(out.sessions.at(-1)?.completed).toBe(false);
  });

  it("starts the work startedAt at nowMs when no phase start was stored", () => {
    const transition: TimerTransition = {
      state: {
        phase: "idle",
        phaseEndsAt: 0,
        blocksCompleted: 0,
        pausedAt: null,
      },
      events: [{ type: "stopped", blocksCompleted: 0 }],
    };

    const out = bookkeep(
      workRunning,
      transition,
      stored({ phaseStartedAt: null }),
      { nowMs: NOW, newId },
    );

    expect(out.sessions.at(-1)?.startedAt).toBe(NOW);
  });

  it("sets phaseStartedAt to nowMs on a phase-started event", () => {
    const prev: TimerState = {
      phase: "shortBreak",
      phaseEndsAt: NOW,
      blocksCompleted: 1,
      pausedAt: null,
    };
    const transition: TimerTransition = {
      state: workRunning,
      events: [
        {
          type: "phase-started",
          phase: "work",
          plannedSeconds: 1500,
          blocksCompleted: 1,
        },
      ],
    };

    const out = bookkeep(prev, transition, stored(), { nowMs: NOW, newId });

    expect(out.phaseStartedAt).toBe(NOW);
    expect(out.sessions).toEqual([
      SESSION,
      {
        id: "new-id",
        taskId: "task-1",
        phase: "shortBreak",
        startedAt: NOW - 1_000,
        endedAt: NOW,
        completed: true,
        cycleId: "cycle-1",
        pausedMs: 0,
        taskTitle: "Write report",
      },
    ]);
    expect(out.transient).toBe(TRANSIENT);
  });

  it("keeps phaseStartedAt when no phase-started event fires", () => {
    const transition: TimerTransition = {
      state: { ...workRunning, pausedAt: NOW },
      events: [],
    };

    const out = bookkeep(workRunning, transition, stored(), {
      nowMs: NOW,
      newId,
    });

    expect(out.phaseStartedAt).toBe(NOW - 1_000);
    expect(out.sessions).toEqual([SESSION]);
  });

  it("clears phaseStartedAt when going idle", () => {
    const transition: TimerTransition = {
      state: {
        phase: "idle",
        phaseEndsAt: 0,
        blocksCompleted: 0,
        pausedAt: null,
      },
      events: [],
    };

    const out = bookkeep(
      {
        phase: "shortBreak",
        phaseEndsAt: NOW,
        blocksCompleted: 1,
        pausedAt: null,
      },
      transition,
      stored(),
      { nowMs: NOW, newId },
    );

    expect(out.phaseStartedAt).toBeNull();
    expect(out.sessions.at(-1)?.phase).toBe("shortBreak");
    expect(out.sessions.at(-1)?.completed).toBe(false);
  });

  it("does not record a session while work continues", () => {
    const transition: TimerTransition = { state: workRunning, events: [] };

    const out = bookkeep(workRunning, transition, stored(), {
      nowMs: NOW,
      newId,
    });

    expect(out.sessions).toEqual([SESSION]);
    expect(out.transient).toBe(TRANSIENT);
  });

  it("does not mutate the stored sessions array", () => {
    const sessions = [SESSION];
    const transition: TimerTransition = {
      state: {
        phase: "idle",
        phaseEndsAt: 0,
        blocksCompleted: 0,
        pausedAt: null,
      },
      events: [{ type: "stopped", blocksCompleted: 0 }],
    };

    bookkeep(workRunning, transition, stored({ sessions }), {
      nowMs: NOW,
      newId,
    });

    expect(sessions).toEqual([SESSION]);
  });

  const idle: TimerState = {
    phase: "idle",
    phaseEndsAt: 0,
    blocksCompleted: 0,
    pausedAt: null,
  };
  const startedWork: TimerTransition = {
    state: workRunning,
    events: [
      {
        type: "phase-started",
        phase: "work",
        plannedSeconds: 1500,
        blocksCompleted: 0,
      },
    ],
  };

  it("records a stopped break as not completed", () => {
    const prev: TimerState = {
      phase: "shortBreak",
      phaseEndsAt: NOW + 60_000,
      blocksCompleted: 1,
      pausedAt: null,
    };
    const transition: TimerTransition = {
      state: idle,
      events: [{ type: "stopped", blocksCompleted: 1 }],
    };

    const out = bookkeep(prev, transition, stored(), { nowMs: NOW, newId });

    expect(out.sessions.at(-1)).toMatchObject({
      phase: "shortBreak",
      endedAt: NOW,
      completed: false,
    });
    expect(out.sessions.at(-1)?.skipped).toBeUndefined();
  });

  it("marks a skipped work phase and break as skipped", () => {
    const toBreak: TimerTransition = {
      state: {
        phase: "shortBreak",
        phaseEndsAt: NOW + 300_000,
        blocksCompleted: 0,
        pausedAt: null,
      },
      events: [
        {
          type: "phase-started",
          phase: "shortBreak",
          plannedSeconds: 300,
          blocksCompleted: 0,
        },
      ],
    };
    const skippedWork = bookkeep(workRunning, toBreak, stored(), {
      nowMs: NOW,
      newId,
      reason: "skip",
    });
    expect(skippedWork.sessions.at(-1)).toMatchObject({
      phase: "work",
      completed: false,
      skipped: true,
      endedAt: NOW,
    });
    expect(skippedWork.transient.checkInPending).toBe(false);

    const skippedBreak = bookkeep(toBreak.state, startedWork, stored(), {
      nowMs: NOW,
      newId,
      reason: "skip",
    });
    expect(skippedBreak.sessions.at(-1)).toMatchObject({
      phase: "shortBreak",
      completed: false,
      skipped: true,
    });
  });

  it("starts a cycle when leaving idle and ends it on idle", () => {
    const started = bookkeep(idle, startedWork, stored({ cycleId: null }), {
      nowMs: NOW,
      newId,
    });
    expect(started.cycleId).toBe("new-id");
    expect(started.sessions).toEqual([SESSION]);

    const stop: TimerTransition = {
      state: idle,
      events: [{ type: "stopped", blocksCompleted: 0 }],
    };
    expect(
      bookkeep(workRunning, stop, stored(), { nowMs: NOW, newId }).cycleId,
    ).toBeNull();

    const next: TimerTransition = {
      state: { ...workRunning, phase: "shortBreak" },
      events: [
        { type: "work-block-completed", blocksCompleted: 1 },
        {
          type: "phase-started",
          phase: "shortBreak",
          plannedSeconds: 300,
          blocksCompleted: 1,
        },
      ],
    };
    expect(
      bookkeep(workRunning, next, stored(), { nowMs: NOW, newId }).cycleId,
    ).toBe("cycle-1");
  });

  it("starts a new cycle when a long break ends and work follows", () => {
    const longBreakRunning: TimerState = {
      phase: "longBreak",
      phaseEndsAt: NOW + 60_000,
      blocksCompleted: 4,
      pausedAt: null,
    };
    const next: TimerTransition = {
      state: { ...workRunning, blocksCompleted: 0 },
      events: [
        {
          type: "phase-started",
          phase: "work",
          plannedSeconds: 1500,
          blocksCompleted: 0,
        },
      ],
    };
    const result = bookkeep(longBreakRunning, next, stored(), {
      nowMs: NOW,
      newId,
    });
    expect(result.cycleId).toBe("new-id");
    expect(result.sessions.at(-1)?.cycleId).toBe("cycle-1");
  });

  it("keeps the cycle while a long break is paused or resumed", () => {
    const longBreakRunning: TimerState = {
      phase: "longBreak",
      phaseEndsAt: NOW + 60_000,
      blocksCompleted: 4,
      pausedAt: null,
    };
    const paused: TimerTransition = {
      state: { ...longBreakRunning, pausedAt: NOW },
      events: [],
    };
    expect(
      bookkeep(longBreakRunning, paused, stored(), { nowMs: NOW, newId })
        .cycleId,
    ).toBe("cycle-1");
  });

  it("records pausedMs and resets it for the next phase and idle", () => {
    const next: TimerTransition = {
      state: { ...workRunning, phase: "shortBreak" },
      events: [
        { type: "work-block-completed", blocksCompleted: 1 },
        {
          type: "phase-started",
          phase: "shortBreak",
          plannedSeconds: 300,
          blocksCompleted: 1,
        },
      ],
    };
    const out = bookkeep(workRunning, next, stored({ phasePausedMs: 90_000 }), {
      nowMs: NOW,
      newId,
    });
    expect(out.sessions.at(-1)?.pausedMs).toBe(90_000);
    expect(out.phasePausedMs).toBe(0);

    const same: TimerTransition = { state: workRunning, events: [] };
    expect(
      bookkeep(workRunning, same, stored({ phasePausedMs: 5 }), {
        nowMs: NOW,
        newId,
      }).phasePausedMs,
    ).toBe(5);
  });

  it("records the break as completed when the next block starts waiting, and the waiting block starts its clock at the break end", () => {
    const prev: TimerState = {
      phase: "shortBreak",
      phaseEndsAt: NOW - 500,
      blocksCompleted: 1,
      pausedAt: null,
    };
    const transition: TimerTransition = {
      state: {
        phase: "work",
        phaseEndsAt: NOW + 25 * 60_000,
        blocksCompleted: 1,
        pausedAt: NOW,
      },
      events: [
        {
          type: "phase-started",
          phase: "work",
          plannedSeconds: 1500,
          blocksCompleted: 1,
        },
      ],
    };
    const out = bookkeep(
      prev,
      transition,
      stored({ phaseStartedAt: NOW - 300_000 }),
      { nowMs: NOW, newId },
    );
    expect(out.sessions.at(-1)).toMatchObject({
      phase: "shortBreak",
      completed: true,
      startedAt: NOW - 300_000,
      endedAt: NOW - 500,
    });
    expect(out.phaseStartedAt).toBe(NOW);
    expect(out.phasePausedMs).toBe(0);
  });

  it("records nothing when a waiting block is stopped or skipped", () => {
    const waiting: TimerState = {
      phase: "work",
      phaseEndsAt: NOW + 25 * 60_000,
      blocksCompleted: 1,
      pausedAt: NOW - 7_200_000,
    };
    const stop: TimerTransition = {
      state: {
        phase: "idle",
        phaseEndsAt: 0,
        blocksCompleted: 0,
        pausedAt: null,
      },
      events: [{ type: "stopped", blocksCompleted: 1 }],
    };
    const skip: TimerTransition = {
      state: {
        phase: "shortBreak",
        phaseEndsAt: NOW + 300_000,
        blocksCompleted: 1,
        pausedAt: null,
      },
      events: [
        {
          type: "phase-started",
          phase: "shortBreak",
          plannedSeconds: 300,
          blocksCompleted: 1,
        },
      ],
    };
    const base = stored({ phaseStartedAt: NOW - 7_200_000 });
    expect(
      bookkeep(waiting, stop, base, { nowMs: NOW, newId }).sessions,
    ).toEqual([SESSION]);
    expect(
      bookkeep(waiting, skip, base, { nowMs: NOW, newId, reason: "skip" })
        .sessions,
    ).toEqual([SESSION]);
  });
});
