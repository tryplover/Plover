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
import type { TimerConfig, TimerState } from "@/features/timer/types";
import { registerCheckInNotificationClick } from "@/features/timer/check-in";
import {
  armJustFiveAlarm,
  beginJustFive,
  settleJustFive,
} from "@/features/timer/just-five";
import {
  applyTransition,
  clearTimerListeners,
  JUST_FIVE_ALARM,
  PHASE_ALARM,
} from "@/features/timer/transition";
import { onAlarm } from "@/worker/alarms";
import { registerHandler } from "@/worker/controller";

export { notifyCheckIn } from "@/features/timer/check-in";
export { onTimerEvent } from "@/features/timer/transition";

export async function effectiveTimerConfig(): Promise<TimerConfig> {
  const [settings, { plan }] = await Promise.all([
    getSettings(),
    getLocal("plan"),
  ]);
  return clampTimerConfig(plan, timerConfig(settings));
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

async function tickNow(now: number) {
  return tick(await getLocal("timer"), await effectiveTimerConfig(), now, {
    waitForStart: await waitForStart(),
  });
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
  if (justFive) await beginJustFive(now);
}

async function recordResumeTiming(
  timer: TimerState,
  transient: Transient,
  now: number,
): Promise<number | null> {
  if (transient.awaitingStart) {
    await setLocal({ phaseStartedAt: now, phasePausedMs: 0 });
    return null;
  }
  if (timer.pausedAt === null) return null;
  const [phasePausedMs, justFiveUntil] = await Promise.all([
    getLocal("phasePausedMs"),
    getLocal("justFiveUntil"),
  ]);
  const pausedMs = Math.max(0, now - timer.pausedAt);
  const extendedUntil =
    timer.phase === "work" && justFiveUntil !== null
      ? justFiveUntil + pausedMs
      : null;
  await setLocal({
    phasePausedMs: phasePausedMs + pausedMs,
    ...(extendedUntil !== null ? { justFiveUntil: extendedUntil } : {}),
  });
  return extendedUntil;
}

export async function resumeTimerNow(): Promise<void> {
  const now = Date.now();
  const timer = await getLocal("timer");
  const transient = await getLocal("transient");
  if (transient.extendOffer)
    await setLocal({ transient: { ...transient, extendOffer: false } });
  const justFiveUntil = await recordResumeTiming(timer, transient, now);
  const { plan } = await getLocal("plan");
  const transition = resumeTimer(timer, now);
  await applyTransition(
    { ...transition, state: clampRunningWork(plan, transition.state, now) },
    now,
  );
  if (justFiveUntil !== null) await armJustFiveAlarm(justFiveUntil);
}

async function settleOverdue(now: number): Promise<boolean> {
  const transition = await tickNow(now);
  if (transition.events.length === 0) return false;
  await applyTransition(transition, now);
  return true;
}

async function pauseNow(): Promise<void> {
  const now = Date.now();
  if (await settleOverdue(now)) return;
  await applyTransition(pauseTimer(await getLocal("timer"), now), now);
}

async function skipNow(): Promise<void> {
  const now = Date.now();
  if (await settleOverdue(now)) return;
  const config = await effectiveTimerConfig();
  await applyTransition(
    skipPhase(await getLocal("timer"), config, now),
    now,
    "skip",
  );
}

async function keepGoing(): Promise<void> {
  if (!(await getLocal("transient")).extendOffer) return;
  await resumeTimerNow();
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

function registerTimerCommands(): void {
  registerHandler("timer/start", async (cmd) => {
    await startTimerNow(cmd.endBy, undefined, cmd.justFive);
    return { ok: true };
  });
  registerHandler("timer/pause", async () => {
    await pauseNow();
    return { ok: true };
  });
  registerHandler("timer/resume", async () => {
    await resumeTimerNow();
    return { ok: true };
  });
  registerHandler("timer/skip", async () => {
    await skipNow();
    return { ok: true };
  });
  registerHandler("timer/stop", async () => {
    await stopAndPark(Date.now());
    return { ok: true };
  });
  registerHandler("timer/keepGoing", async () => {
    await keepGoing();
    return { ok: true };
  });
  registerHandler("timer/stopHere", async () => {
    await stopAndPark(Date.now());
    return { ok: true };
  });
}

function registerTimerAlarms(): void {
  onAlarm(JUST_FIVE_ALARM, () => settleJustFive(Date.now()));
  onAlarm(PHASE_ALARM, async () => {
    const now = Date.now();
    await applyTransition(await tickNow(now), now);
  });
}

export function registerTimerHandlers(): void {
  clearTimerListeners();
  registerCheckInNotificationClick();
  registerTimerCommands();
  registerTimerAlarms();
}

export async function reconcileTimer(): Promise<void> {
  const now = Date.now();
  const transition = await tickNow(now);
  await applyTransition(transition, now);
  if (transition.state.phase !== "work" || transition.state.pausedAt !== null)
    return;
  const until = await getLocal("justFiveUntil");
  if (until === null) return;
  if (until > now) await armJustFiveAlarm(until);
  else await settleJustFive(now);
}
