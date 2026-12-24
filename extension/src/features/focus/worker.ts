import { browser } from "wxt/browser";
import { showNudge } from "@/features/buddy/worker";
import { findActiveTask, firstOpenStep } from "@/features/tasks/active-step";
import { isFocusNudgeDue } from "@/features/focus/nudge";
import {
  getLocal,
  getSettings,
  isSettingsChange,
  setLocal,
} from "@/shared/storage";
import { onAlarm } from "@/worker/alarms";
import { scheduleHeadsUp } from "@/features/calendar/worker";
import {
  isBlockingOn,
  reapplyBlocking,
  setBlocking,
} from "@/features/blocking/worker";
import { needsUnlock } from "@/features/unlock/steps";
import { DEFAULT_FOCUS } from "@/shared/local-parsers";
import { registerHandler } from "@/worker/controller";
import { enqueue } from "@/worker/queue";

const NUDGE_ALARM = "focus-nudge";
const UNLOCK_FIRST = "Finish the unlock steps to turn off focus mode.";

async function scheduleFocusNudge(restart: boolean): Promise<void> {
  const { focusNudgeMinutes } = await getSettings();
  const alarm = await browser.alarms.get(NUDGE_ALARM);
  if (!restart && alarm?.periodInMinutes === focusNudgeMinutes) return;
  await browser.alarms.create(NUDGE_ALARM, {
    periodInMinutes: focusNudgeMinutes,
  });
}

export async function setFocus(on: boolean): Promise<void> {
  const isAlreadySet = (await getLocal("focus")).on === on;
  if (isAlreadySet && on) return;
  const heldSites = await setBlocking(on);
  if (isAlreadySet) return;
  await setLocal({
    focus: on
      ? { ...DEFAULT_FOCUS, on, startedAt: Date.now(), heldSites }
      : DEFAULT_FOCUS,
  });
  if (on) await scheduleFocusNudge(true);
  else await browser.alarms.clear(NUDGE_ALARM);
  await scheduleHeadsUp();
}

export async function reconcileFocus(): Promise<void> {
  if (!(await getLocal("focus")).on) return;
  await scheduleFocusNudge(false);
  await scheduleHeadsUp();
}

async function nudgeIfWorking(): Promise<void> {
  const [timer, stopwatch] = await Promise.all([
    getLocal("timer"),
    getLocal("stopwatch"),
  ]);
  if (!isFocusNudgeDue(timer, stopwatch)) return;
  const [tasks, activeTaskId] = await Promise.all([
    getLocal("tasks"),
    getLocal("activeTaskId"),
  ]);
  const step = firstOpenStep(findActiveTask(tasks, activeTaskId));
  await showNudge(step ? `Still on "${step.title}"?` : "Still on it?");
}

export function registerFocusHandlers(): void {
  registerHandler("focus/set", async ({ on }) => {
    if (typeof on !== "boolean") return { ok: false, error: "invalid focus" };
    if (!on && needsUnlock(await getLocal("focus"), Date.now()))
      return { ok: false, error: UNLOCK_FIRST };
    await setFocus(on);
    return { ok: true };
  });

  onAlarm(NUDGE_ALARM, nudgeIfWorking);

  browser.storage.onChanged.addListener((changes, area) => {
    if (!isSettingsChange(changes, area)) return;
    void enqueue(async () => {
      if (await isBlockingOn()) await reapplyBlocking();
      if ((await getLocal("focus")).on) await scheduleFocusNudge(false);
    });
  });
}
