import { browser } from "wxt/browser";
import { showNudge } from "@/features/buddy/worker";
import {
  CalendarAuthError,
  fetchUpcoming,
  clearToken,
  getCalendarToken,
  requestToken,
  storeToken,
} from "@/features/calendar/client";
import {
  breakRunsInto,
  nextHeadsUpEvent,
  nextUpcoming,
} from "@/features/calendar/events";
import {
  notifyCheckIn,
  onTimerEvent,
  stopAndPark,
} from "@/features/timer/worker";
import type { TimerEvent } from "@/features/timer/types";
import type { CommandResult } from "@/shared/messages";
import type { CalendarEvent } from "@/shared/types";
import {
  DEFAULT_LOCAL,
  getLocal,
  getSettings,
  isSettingsChange,
  setLocal,
} from "@/shared/storage";
import { onAlarm } from "@/worker/alarms";
import { registerHandler } from "@/worker/controller";
import { enqueue } from "@/worker/queue";

const CALENDAR_HEADSUP_ALARM = "calendar-headsup";
const REFRESH_ALARM = "calendar-refresh";
const REFRESH_MINUTES = 15;
const STALE_CALENDAR_MS = 24 * 60 * 60_000;

async function clearConnection(): Promise<void> {
  await browser.alarms.clear(REFRESH_ALARM);
  await browser.alarms.clear(CALENDAR_HEADSUP_ALARM);
  await clearToken();
  await setLocal({
    calendar: DEFAULT_LOCAL.calendar,
    calendarConnected: false,
  });
}

async function headsUpWanted(): Promise<boolean> {
  const [focus, connected, timer] = await Promise.all([
    getLocal("focus"),
    getLocal("calendarConnected"),
    getLocal("timer"),
  ]);
  return (
    connected &&
    (focus.on || (timer.phase === "work" && timer.pausedAt === null))
  );
}

export async function scheduleHeadsUp(): Promise<void> {
  await browser.alarms.clear(CALENDAR_HEADSUP_ALARM);
  if (!(await headsUpWanted())) return;
  const { headsUpMinutes } = await getSettings();
  if (headsUpMinutes <= 0) return;
  const calendar = await getLocal("calendar");
  const now = Date.now();
  const headsUpMs = headsUpMinutes * 60_000;
  const next = nextHeadsUpEvent(calendar.events, now, headsUpMs);
  if (!next) return;
  await browser.alarms.create(CALENDAR_HEADSUP_ALARM, {
    when: next.start - headsUpMs,
  });
}

type FetchOutcome = CalendarEvent[] | "disconnect" | "skip" | "tokenFailed";

let connectGeneration = 0;

async function fetchEvents(gen: number): Promise<FetchOutcome> {
  let token = await getCalendarToken(false);
  if (!token) return "tokenFailed";
  try {
    try {
      return await fetchUpcoming(token, Date.now());
    } catch (error) {
      if (!(error instanceof CalendarAuthError)) throw error;
      if (gen !== connectGeneration) return "skip";
      await clearToken();
      token = await getCalendarToken(false);
      if (!token) return "disconnect";
      return await fetchUpcoming(token, Date.now());
    }
  } catch (error) {
    return error instanceof CalendarAuthError ? "disconnect" : "skip";
  }
}

async function disconnectIfStale(): Promise<void> {
  const { fetchedAt } = await getLocal("calendar");
  if (Date.now() - fetchedAt > STALE_CALENDAR_MS) await clearConnection();
}

async function refreshCalendar(): Promise<void> {
  if (!(await getLocal("calendarConnected"))) return;
  const gen = connectGeneration;
  const outcome = await fetchEvents(gen);
  await enqueue(async () => {
    if (gen !== connectGeneration) return;
    if (!(await getLocal("calendarConnected"))) return clearToken();
    if (outcome === "disconnect") return clearConnection();
    if (outcome === "tokenFailed") return disconnectIfStale();
    if (outcome === "skip") return;
    await setLocal({ calendar: { events: outcome, fetchedAt: Date.now() } });
    await scheduleHeadsUp();
  });
}

export async function reconcileCalendar(): Promise<void> {
  if (!(await getLocal("calendarConnected"))) return;
  await browser.alarms.create(REFRESH_ALARM, {
    periodInMinutes: REFRESH_MINUTES,
  });
  await refreshCalendar();
}

async function connectCalendar(): Promise<CommandResult> {
  const result = await requestToken(true);
  if (result.kind === "failed")
    return { ok: false, error: "Calendar sign-in was cancelled" };
  const { token } = result;
  await enqueue(async () => {
    connectGeneration++;
    await storeToken(token);
    const { events } = await getLocal("calendar");
    await setLocal({
      calendarConnected: true,
      calendar: { events, fetchedAt: Date.now() },
    });
    await browser.alarms.create(REFRESH_ALARM, {
      periodInMinutes: REFRESH_MINUTES,
    });
  });
  await refreshCalendar();
  return { ok: true };
}

async function nudgeBeforeMeeting(): Promise<void> {
  const { headsUpMinutes } = await getSettings();
  if (headsUpMinutes <= 0) return;
  const calendar = await getLocal("calendar");
  const now = Date.now();
  const next = nextUpcoming(calendar.events, now);
  if (!next || next.start - now > (headsUpMinutes + 1) * 60_000) return;
  const minutes = Math.ceil((next.start - now) / 60_000);
  await showNudge(`${next.title} starts in ${minutes} min`, now);
}

async function onHeadsUpAlarm(): Promise<void> {
  if (!(await headsUpWanted())) return;
  await nudgeBeforeMeeting();
  await scheduleHeadsUp();
}

async function parkBeforeMeeting(): Promise<void> {
  if (!(await getLocal("calendarConnected"))) return;
  const [timer, calendar] = await Promise.all([
    getLocal("timer"),
    getLocal("calendar"),
  ]);
  if (timer.phase === "idle") return;
  const now = Date.now();
  const meeting = breakRunsInto(calendar.events, now, timer.phaseEndsAt);
  if (!meeting) return;
  await stopAndPark(now);
  if ((await getLocal("transient")).checkInPending) await notifyCheckIn();
  await showNudge(`${meeting.title} is next. Saved for later.`, now);
}

async function onCalendarTimerEvent(event: TimerEvent): Promise<void> {
  if (event.type === "stopped" || event.type === "resumed")
    return scheduleHeadsUp();
  if (event.type !== "phase-started") return;
  await scheduleHeadsUp();
  if (event.phase !== "work") await parkBeforeMeeting();
}

export function registerCalendarHandlers(): void {
  registerHandler("calendar/connect", connectCalendar);
  registerHandler("calendar/disconnect", async () => {
    await clearConnection();
    return { ok: true };
  });
  registerHandler("calendar/dismissHint", async () => {
    await setLocal({ calendarHintDismissed: true });
    return { ok: true };
  });
  onAlarm(REFRESH_ALARM, refreshCalendar, { queued: false });
  onAlarm(CALENDAR_HEADSUP_ALARM, onHeadsUpAlarm);
  browser.storage.onChanged.addListener((changes, area) => {
    if (isSettingsChange(changes, area)) void enqueue(scheduleHeadsUp);
  });
  onTimerEvent(onCalendarTimerEvent);
}
