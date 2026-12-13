import { isPaid } from "@/features/plan/limits";
import { getLocal, setLocal } from "@/shared/storage";
import { registerHandler } from "@/worker/controller";

export function registerStopwatchHandlers(): void {
  registerHandler("stopwatch/start", async () => {
    if (!isPaid((await getLocal("plan")).plan))
      return { ok: false, error: "Stopwatch requires Plover Pro." };
    const current = await getLocal("stopwatch");
    if (current?.stoppedAt !== null) {
      await setLocal({ stopwatch: { startedAt: Date.now(), stoppedAt: null } });
    }
    return { ok: true };
  });

  registerHandler("stopwatch/stop", async () => {
    const current = await getLocal("stopwatch");
    if (current?.stoppedAt === null) {
      await setLocal({
        stopwatch: {
          ...current,
          stoppedAt: Math.max(current.startedAt, Date.now()),
        },
      });
    }
    return { ok: true };
  });
}
