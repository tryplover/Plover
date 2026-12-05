import { getLocal, setLocal } from "@/shared/storage";
import { registerHandler } from "@/worker/controller";

export const NUDGE_VISIBLE_MS = 60_000;

// Read-modify-write of `transient`: call only from inside the command queue.
export async function showNudge(text: string, now = Date.now()): Promise<void> {
  const transient = await getLocal("transient");
  await setLocal({
    transient: {
      ...transient,
      nudgeText: text,
      nudgeUntil: now + NUDGE_VISIBLE_MS,
    },
  });
}

export function registerBuddyHandlers(): void {
  registerHandler("buddy/dragHintSeen", async () => {
    await setLocal({ dragHintSeen: true });
    return { ok: true };
  });
}
