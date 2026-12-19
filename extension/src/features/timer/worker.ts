import { browser } from "wxt/browser";
import { isBuddyVisible } from "@/features/buddy/visibility";
import {
  clampEndBy,
  clampRunningWork,
  clampTimerConfig,
} from "@/features/plan/limits";
import { parkedFrom } from "@/features/tasks/parking";
import { getLocal, getSettings, setLocal, timerConfig } from "@/shared/storage";
import type { Transient } from "@/shared/types";
import {
  pauseTimer,
  resumeTimer,
  skipPhase,
  startTimer,
  stopTimer,
  tick,
} from "@/features/timer/machine";
import type {
  TimerConfig,
  TimerEvent,
  TimerTransition,
} from "@/features/timer/types";
import { bookkeep } from "@/features/timer/bookkeeping";
import { onAlarm } from "@/worker/alarms";
import { updateBadge } from "@/features/timer/badge";
import { registerHandler } from "@/worker/controller";
import { runStep } from "@/worker/run-step";

const PHASE_ALARM = "timer-phase";
const JUST_FIVE_ALARM = "just-five";
const JUST_FIVE_MS = 5 * 60_000;
const CHECKIN_NOTIFICATION = "checkin";

export async function notifyCheckIn(): Promise<void> {
  if (!(await getLocal("transient")).checkInPending) return;
  const [tab] = await browser.tabs.query({
    active: true,
    lastFocusedWindow: true,
  });
  if (isBuddyVisible(tab?.url, await getSettings())) return;
  await browser.notifications.create(CHECKIN_NOTIFICATION, {
    type: "basic",
    iconUrl: browser.runtime.getURL("/icon/128.png"),
    title: "Which step did you finish?",
    message: "Open Plover to check in.",
  });
}

export async function effectiveTimerConfig(): Promise<TimerConfig> {
  const [settings, { plan }] = await Promise.all([
    getSettings(),
    getLocal("plan"),
  ]);
  return clampTimerConfig(plan, timerConfig(settings));
}

const listeners: ((event: TimerEvent) => Promise<void>)[] = [];

export function onTimerEvent(fn: (event: TimerEvent) => Promise<void>): void {
  listeners.push(fn);
}

async function waitForStart(): Promise<boolean> {
  const [settings, transient, timer] = await Promise.all([
    getSettings(),
    getLocal("transient"),
    getLocal("timer"),
  ]);
  return (
    !settings.autoStartWork ||
    transient.checkInPending ||
    timer.phase === "longBreak"
  );
}

function startsWaiting(transition: TimerTransition): boolean {
  return (
    transition.state.phase === "work" &&
    transition.state.pausedAt !== null &&
    transition.events.some((event) => event.type === "phase-started")
  );
}

function awaitingAfter(
  transition: TimerTransition,
  before: Transient,
): boolean {
  if (startsWaiting(transition)) return true;
  return (
    before.awaitingStart &&
    transition.state.phase === "work" &&
    transition.state.pausedAt !== null
  );
}

async function applyTransition(
  transition: TimerTransition,
  nowMs: number,
  reason?: "skip",
): Promise<void> {
  const [
    prev,
    phaseStartedAt,
    activeTaskId,
    tasks,
    cycleId,
    phasePausedMs,
    sessions,
    transient,
  ] = await Promise.all([
    getLocal("timer"),
    getLocal("phaseStartedAt"),
    getLocal("activeTaskId"),
    getLocal("tasks"),
    getLocal("cycleId"),
    getLocal("phasePausedMs"),
    getLocal("sessions"),
    getLocal("transient"),
  ]);
  const activeTask = tasks.find((task) => task.id === activeTaskId);
  const activeTaskTitle = activeTask?.title ?? null;
  const hasOpenStep = activeTask?.steps.some((step) => !step.done) ?? false;

  const book = bookkeep(
    prev,
    transition,
    {
      phaseStartedAt,
      activeTaskId,
      activeTaskTitle,
      hasOpenStep,
      cycleId,
      phasePausedMs,
      sessions,
      transient,
    },
    nowMs,
    () => crypto.randomUUID(),
    reason,
  );

  const leftWork = transition.state.phase !== "work";
  const awaitingStart = awaitingAfter(transition, book.transient);
  await setLocal({
    timer: transition.state,
    phaseStartedAt: book.phaseStartedAt,
    cycleId: book.cycleId,
    phasePausedMs: book.phasePausedMs,
    sessions: book.sessions,
    transient: {
      ...book.transient,
      awaitingStart,
      ...(leftWork && { extendOffer: false }),
    },
    ...(leftWork ? { justFiveUntil: null } : {}),
  });
  if (leftWork || transition.state.pausedAt !== null)
    await browser.alarms.clear(JUST_FIVE_ALARM);
  if (transition.events.some((event) => event.type === "stopped"))
    await browser.notifications.clear(CHECKIN_NOTIFICATION);

  if (transition.state.phase === "idle" || transition.state.pausedAt !== null) {
    await browser.alarms.clear(PHASE_ALARM);
  } else {
    await browser.alarms.create(PHASE_ALARM, {
      when: transition.state.phaseEndsAt,
    });
  }
  await updateBadge(transition.state, nowMs, awaitingStart);

  for (const event of transition.events) {
    for (const fn of listeners)
      await runStep(`timer event ${event.type} listener`, () => fn(event));
  }
}

export async function startTimerNow(
  endBy?: number,
  blocksCompleted?: number,
  justFive?: boolean,
): Promise<void> {
  const timer = await getLocal("timer");
  if (timer.phase !== "idle") return;
  const now = Date.now();
  const { plan } = await getLocal("plan");
  const transition = startTimer(await effectiveTimerConfig(), now, {
    endBy: endBy === undefined ? undefined : clampEndBy(plan, endBy, now),
    blocksCompleted,
  });
  await applyTransition(transition, now);
  if (justFive) {
    const until = now + JUST_FIVE_MS;
    await setLocal({ justFiveUntil: until });
    await browser.alarms.create(JUST_FIVE_ALARM, { when: until });
  }
}

async function settleJustFive(now: number): Promise<void> {
  const [timer, until] = await Promise.all([
    getLocal("timer"),
    getLocal("justFiveUntil"),
  ]);
  if (until === null) return;
  if (timer.phase !== "work") {
    await setLocal({ justFiveUntil: null });
    return;
  }
  if (timer.pausedAt !== null) return;
  if (now < until - 1000) {
    await browser.alarms.create(JUST_FIVE_ALARM, { when: until });
    return;
  }
  await setLocal({ justFiveUntil: null });
  await applyTransition(pauseTimer(timer, now), now);
  await setLocal({
    transient: { ...(await getLocal("transient")), extendOffer: true },
  });
}

export async function resumeTimerNow(): Promise<void> {
  const now = Date.now();
  const timer = await getLocal("timer");
  const transient = await getLocal("transient");
  if (transient.extendOffer)
    await setLocal({ transient: { ...transient, extendOffer: false } });
  let nextJustFiveUntil: number | null = null;
  if (transient.awaitingStart) {
    await setLocal({ phaseStartedAt: now, phasePausedMs: 0 });
  } else if (timer.pausedAt !== null) {
    const [phasePausedMs, justFiveUntil] = await Promise.all([
      getLocal("phasePausedMs"),
      getLocal("justFiveUntil"),
    ]);
    const pausedMs = Math.max(0, now - timer.pausedAt);
    if (timer.phase === "work" && justFiveUntil !== null) {
      nextJustFiveUntil = justFiveUntil + pausedMs;
    }
    await setLocal({
      phasePausedMs: phasePausedMs + pausedMs,
      ...(nextJustFiveUntil !== null
        ? { justFiveUntil: nextJustFiveUntil }
        : {}),
    });
  }
  const { plan } = await getLocal("plan");
  const transition = resumeTimer(timer, now);
  await applyTransition(
    { ...transition, state: clampRunningWork(plan, transition.state, now) },
    now,
  );
  if (nextJustFiveUntil !== null) {
    await browser.alarms.create(JUST_FIVE_ALARM, { when: nextJustFiveUntil });
  }
}

async function openCheckIn(): Promise<void> {
  try {
    await browser.action.openPopup();
  } catch {
    await browser.runtime.openOptionsPage();
  }
}

export function registerTimerHandlers(): void {
  listeners.length = 0;

  browser.notifications.onClicked.addListener((id) => {
    if (id !== CHECKIN_NOTIFICATION) return;
    void browser.notifications.clear(CHECKIN_NOTIFICATION);
    void openCheckIn();
  });

  registerHandler("timer/start", async (cmd) => {
    await startTimerNow(cmd.endBy, undefined, cmd.justFive);
    return { ok: true };
  });

  registerHandler("timer/pause", async () => {
    const now = Date.now();
    if (await settleOverdue(now)) return { ok: true };
    await applyTransition(pauseTimer(await getLocal("timer"), now), now);
    return { ok: true };
  });

  registerHandler("timer/resume", async () => {
    await resumeTimerNow();
    return { ok: true };
  });

  registerHandler("timer/skip", async () => {
    const now = Date.now();
    if (await settleOverdue(now)) return { ok: true };
    const config = await effectiveTimerConfig();
    await applyTransition(
      skipPhase(await getLocal("timer"), config, now),
      now,
      "skip",
    );
    return { ok: true };
  });

  registerHandler("timer/stop", async () => {
    const now = Date.now();
    await stopAndPark(now);
    return { ok: true };
  });

  registerHandler("timer/keepGoing", async () => {
    if (!(await getLocal("transient")).extendOffer) return { ok: true };
    await resumeTimerNow();
    return { ok: true };
  });

  registerHandler("timer/stopHere", async () => {
    await stopAndPark(Date.now());
    return { ok: true };
  });

  onAlarm(JUST_FIVE_ALARM, () => settleJustFive(Date.now()));

  onAlarm(PHASE_ALARM, async () => {
    const now = Date.now();
    const config = await effectiveTimerConfig();
    const wait = await waitForStart();
    await applyTransition(
      tick(await getLocal("timer"), config, now, { waitForStart: wait }),
      now,
    );
  });
}

async function settleOverdue(now: number): Promise<boolean> {
  const config = await effectiveTimerConfig();
  const transition = tick(await getLocal("timer"), config, now, {
    waitForStart: await waitForStart(),
  });
  if (transition.events.length === 0) return false;
  await applyTransition(transition, now);
  return true;
}

export async function stopAndPark(now: number): Promise<void> {
  await settleOverdue(now);
  const config = await effectiveTimerConfig();
  const [timer, activeTaskId, tasks, before] = await Promise.all([
    getLocal("timer"),
    getLocal("activeTaskId"),
    getLocal("tasks"),
    getLocal("transient"),
  ]);
  await applyTransition(stopTimer(timer), now);
  const checkInTaskId = before.checkInTaskId ?? activeTaskId;
  if (before.checkInPending && checkInTaskId) {
    await setLocal({
      transient: {
        ...(await getLocal("transient")),
        checkInPending: true,
        checkInTaskId,
      },
    });
  }
  await setLocal({
    activeTaskId: null,
    tasks: tasks.map((task) =>
      task.id !== activeTaskId
        ? task
        : {
            ...task,
            parked:
              task.doneAt === null ? parkedFrom(timer, config, now) : null,
            lastActiveAt: now,
          },
    ),
  });
}

export async function reconcileTimer(): Promise<void> {
  const now = Date.now();
  const config = await effectiveTimerConfig();
  const transition = tick(await getLocal("timer"), config, now, {
    waitForStart: await waitForStart(),
  });
  await applyTransition(transition, now);
  if (transition.state.phase !== "work" || transition.state.pausedAt !== null)
    return;
  const until = await getLocal("justFiveUntil");
  if (until === null) return;
  if (until > now) {
    await browser.alarms.create(JUST_FIVE_ALARM, { when: until });
  } else {
    await settleJustFive(now);
  }
}
