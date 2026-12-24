import { isHostBlocked, peek } from "@/features/blocking/worker";
import { setFocus } from "@/features/focus/worker";
import {
  answerStep,
  liveUnlock,
  needsUnlock,
  parseUnlockGoal,
  startUnlock,
} from "@/features/unlock/steps";
import type { Command, CommandResult } from "@/shared/messages";
import { getLocal, setLocal } from "@/shared/storage";
import type { Unlock, UnlockGoal } from "@/shared/types";
import { registerHandler } from "@/worker/controller";

type PeekGoal = Extract<UnlockGoal, { kind: "peek" }>;

const INVALID: CommandResult = { ok: false, error: "invalid unlock" };
const NOT_BLOCKED: CommandResult = { ok: false, error: "site is not blocked" };
const TIMED_OUT: CommandResult = {
  ok: false,
  error: "These steps timed out. Start again.",
};

export function registerUnlockHandlers(): void {
  registerHandler("unlock/start", startSteps);
  registerHandler("unlock/answer", answerSteps);
  registerHandler("unlock/cancel", cancelSteps);
}

async function startSteps(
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
  await storeUnlock(startUnlock(goal, focus.unlocksUsed, now, Math.random));
  return { ok: true };
}

async function answerSteps({
  text,
}: Extract<Command, { type: "unlock/answer" }>): Promise<CommandResult> {
  if (typeof text !== "string") return INVALID;
  const focus = await getLocal("focus");
  const now = Date.now();
  const unlock = liveUnlock(focus, now);
  if (!unlock) {
    if (focus.unlock) await storeUnlock(null);
    return TIMED_OUT;
  }
  const answer = answerStep(unlock, text, now, Math.random);
  if (answer.kind === "done") return complete(unlock.goal);
  await storeUnlock(answer.unlock);
  return answer.kind === "retry"
    ? { ok: false, error: answer.error }
    : { ok: true };
}

async function cancelSteps(): Promise<CommandResult> {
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
