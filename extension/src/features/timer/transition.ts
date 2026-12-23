import { browser } from "wxt/browser";
import {
  bookkeep,
  type Bookkeeping,
  type BookkeepingInput,
} from "@/features/timer/bookkeeping";
import { updateBadge } from "@/features/timer/badge";
import type { TimerEvent, TimerTransition } from "@/features/timer/types";
import { getLocal, setLocal } from "@/shared/storage";
import type { Transient } from "@/shared/types";
import { runStep } from "@/worker/run-step";

export const PHASE_ALARM = "timer-phase";
export const JUST_FIVE_ALARM = "just-five";
export const CHECKIN_NOTIFICATION = "checkin";

const listeners: ((event: TimerEvent) => Promise<void>)[] = [];

export function onTimerEvent(fn: (event: TimerEvent) => Promise<void>): void {
  listeners.push(fn);
}

export function clearTimerListeners(): void {
  listeners.length = 0;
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

async function readStoredState() {
  const [
    prev,
    phaseStartedAt,
    activeTaskId,
    tasks,
    cycleId,
    phasePausedMs,
    transient,
  ] = await Promise.all([
    getLocal("timer"),
    getLocal("phaseStartedAt"),
    getLocal("activeTaskId"),
    getLocal("tasks"),
    getLocal("cycleId"),
    getLocal("phasePausedMs"),
    getLocal("transient"),
  ]);
  const activeTask = tasks.find((task) => task.id === activeTaskId);
  const stored: BookkeepingInput = {
    phaseStartedAt,
    activeTaskId,
    activeTaskTitle: activeTask?.title ?? null,
    hasOpenStep: activeTask?.steps.some((step) => !step.done) ?? false,
    cycleId,
    phasePausedMs,
    transient,
  };
  return { prev, stored };
}

async function loadBookkeeping(
  transition: TimerTransition,
  nowMs: number,
  reason?: "skip",
): Promise<Bookkeeping> {
  const { prev, stored } = await readStoredState();
  return bookkeep(prev, transition, stored, {
    nowMs,
    newId: () => crypto.randomUUID(),
    reason,
  });
}

async function persistTransition(
  transition: TimerTransition,
  book: Bookkeeping,
  awaitingStart: boolean,
): Promise<void> {
  const { endedSession } = book;
  const leftWork = transition.state.phase !== "work";
  await setLocal({
    timer: transition.state,
    phaseStartedAt: book.phaseStartedAt,
    cycleId: book.cycleId,
    phasePausedMs: book.phasePausedMs,
    transient: {
      ...book.transient,
      awaitingStart,
      ...(leftWork && { extendOffer: false }),
    },
    ...(leftWork ? { justFiveUntil: null } : {}),
    ...(endedSession && {
      sessions: [...(await getLocal("sessions")), endedSession],
    }),
  });
}

async function syncAlarms(transition: TimerTransition): Promise<void> {
  const { state, events } = transition;
  if (state.phase !== "work" || state.pausedAt !== null)
    await browser.alarms.clear(JUST_FIVE_ALARM);
  if (events.some((event) => event.type === "stopped"))
    await browser.notifications.clear(CHECKIN_NOTIFICATION);
  if (state.phase === "idle" || state.pausedAt !== null) {
    await browser.alarms.clear(PHASE_ALARM);
  } else {
    await browser.alarms.create(PHASE_ALARM, { when: state.phaseEndsAt });
  }
}

async function emitTimerEvents(events: TimerEvent[]): Promise<void> {
  for (const event of events) {
    for (const listener of listeners)
      await runStep(`timer event ${event.type} listener`, () =>
        listener(event),
      );
  }
}

export async function applyTransition(
  transition: TimerTransition,
  nowMs: number,
  reason?: "skip",
): Promise<void> {
  const book = await loadBookkeeping(transition, nowMs, reason);
  const awaitingStart = awaitingAfter(transition, book.transient);
  await persistTransition(transition, book, awaitingStart);
  await syncAlarms(transition);
  await updateBadge(transition.state, nowMs, awaitingStart);
  await emitTimerEvents(transition.events);
}
