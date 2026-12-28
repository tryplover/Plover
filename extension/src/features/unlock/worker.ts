import { isHostBlocked, peek } from "@/features/blocking/worker";
import { setFocus } from "@/features/focus/worker";
import {
  liveUnlock,
  needsUnlock,
  parseUnlockGoal,
  waitEndsAt,
} from "@/features/unlock/wait";
import type { Command, CommandResult } from "@/shared/messages";
import { getLocal, setLocal } from "@/shared/storage";
import type { Unlock, UnlockGoal } from "@/shared/types";
import { registerHandler } from "@/worker/controller";

type PeekGoal = Extract<UnlockGoal, { kind: "peek" }>;

const INVALID: CommandResult = { ok: false, error: "invalid unlock" };
const NOT_BLOCKED: CommandResult = { ok: false, error: "site is not blocked" };
const TOO_EARLY: CommandResult = {
  ok: false,
  error: "The wait isn't over yet.",
};
const TIMED_OUT: CommandResult = {
  ok: false,
  error: "This wait timed out. Start again.",
};

export function registerUnlockHandlers(): void {
  registerHandler("unlock/start", startWait);
  registerHandler("unlock/finish", finishWait);
  registerHandler("unlock/cancel", cancelWait);
}

async function startWait(
  cmd: Extract<Command, { type: "unlock/start" }>,
): Promise<CommandResult> {
  const goal = parseUnlockGoal(cmd.goal);
  if (!goal) return INVALID;
  const focus = await getLocal("focus");
  if (!focus.on) return { ok: false, error: "Focus mode is off." };
  if (goal.kind === "peek" && !(await isHostBlocked(goal.domain)))
    return NOT_BLOCKED;
  const now = Date.now();
  if (goal.kind === "endFocus" && !needsUnlock(focus, now))
    return complete(goal);
  await storeUnlock({ goal, startedAt: now });
  return { ok: true };
}

async function finishWait(): Promise<CommandResult> {
  const focus = await getLocal("focus");
  const now = Date.now();
  const unlock = liveUnlock(focus, now);
  if (!unlock) {
    if (focus.unlock) await storeUnlock(null);
    return TIMED_OUT;
  }
  return now < waitEndsAt(unlock) ? TOO_EARLY : complete(unlock.goal);
}

async function cancelWait(): Promise<CommandResult> {
  if ((await getLocal("focus")).unlock) await storeUnlock(null);
  return { ok: true };
}

async function complete(goal: UnlockGoal): Promise<CommandResult> {
  if (goal.kind === "endFocus") await setFocus(false);
  else if (!(await openPeek(goal))) return NOT_BLOCKED;
  return { ok: true, data: { unlocked: goal } };
}

async function openPeek({ domain, minutes }: PeekGoal): Promise<boolean> {
  const isOpened = await peek(domain, minutes);
  if (!isOpened) await storeUnlock(null);
  return isOpened;
}

async function storeUnlock(unlock: Unlock | null): Promise<void> {
  const focus = await getLocal("focus");
  await setLocal({ focus: { ...focus, unlock } });
}
