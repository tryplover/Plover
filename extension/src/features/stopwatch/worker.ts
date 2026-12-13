import { setFocus } from "@/features/focus/worker";
import { getLocal, setLocal } from "@/shared/storage";
import { proPreview } from "@/shared/preview";
import { registerHandler } from "@/worker/controller";

export function registerStopwatchHandlers() {
  registerHandler("stopwatch/start", async () => {
    if (!proPreview) return { ok: false, error: "Preview disabled." };
    if ((await getLocal("timer")).phase !== "idle")
      return { ok: false, error: "Stop the Pomodoro timer first." };
    if (!(await getLocal("stopwatch")))
      await setLocal({
        stopwatch: { startedAt: Date.now(), pausedAt: null, pausedMs: 0 },
      });
    return { ok: true };
  });
  registerHandler("stopwatch/pause", async () => {
    const watch = await getLocal("stopwatch");
    if (watch && watch.pausedAt === null)
      await setLocal({ stopwatch: { ...watch, pausedAt: Date.now() } });
    return { ok: true };
  });
  registerHandler("stopwatch/resume", async () => {
    const watch = await getLocal("stopwatch");
    if (watch && watch.pausedAt !== null)
      await setLocal({
        stopwatch: {
          ...watch,
          pausedAt: null,
          pausedMs: watch.pausedMs + Math.max(0, Date.now() - watch.pausedAt),
        },
      });
    return { ok: true };
  });
  registerHandler("stopwatch/stop", async () => {
    const watch = await getLocal("stopwatch");
    if (!watch) return { ok: true };
    await setFocus(false);
    await setLocal({ stopwatch: null });
    return { ok: true };
  });
}
