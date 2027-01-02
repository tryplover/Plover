import { browser } from "wxt/browser";
import { JUST_FIVE_MS } from "@/features/tasks/parking";
import { pauseTimer } from "@/features/timer/machine";
import { applyTransition, JUST_FIVE_ALARM } from "@/features/timer/transition";
import { getLocal, setLocal } from "@/shared/storage";

const EARLY_SETTLE_MS = 1000;

export async function armJustFiveAlarm(until: number): Promise<void> {
  await browser.alarms.create(JUST_FIVE_ALARM, { when: until });
}

export async function beginJustFive(now: number): Promise<void> {
  const until = now + JUST_FIVE_MS;
  await setLocal({ justFiveUntil: until });
  await armJustFiveAlarm(until);
}

export async function settleJustFive(now: number): Promise<void> {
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
  if (now < until - EARLY_SETTLE_MS) {
    await armJustFiveAlarm(until);
    return;
  }
  await setLocal({ justFiveUntil: null });
  await applyTransition(pauseTimer(timer, now), now);
  await setLocal({
    transient: { ...(await getLocal("transient")), extendOffer: true },
  });
}
