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
import { registerHandler } from "@/worker/controller";
import { enqueue } from "@/worker/queue";

const NUDGE_ALARM = "focus-nudge";

async function scheduleFocusNudge(restart: boolean): Promise<void> {
  const { focusNudgeMinutes } = await getSettings();
  const alarm = await browser.alarms.get(NUDGE_ALARM);
  if (!restart && alarm?.periodInMinutes === focusNudgeMinutes) return;
  await browser.alarms.create(NUDGE_ALARM, {
    periodInMinutes: focusNudgeMinutes,
  });
}

async function setFocus(on: boolean): Promise<void> {
  const isAlreadySet = (await getLocal("focus")).on === on;
  if (isAlreadySet && on) return;
  await setBlocking(on);
  if (isAlreadySet) return;
  await setLocal({ focus: { on, startedAt: on ? Date.now() : null } });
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
