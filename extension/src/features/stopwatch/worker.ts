import { setFocus } from "@/features/focus/worker";
import { getLocal, setLocal } from "@/shared/storage";
import { proPreview } from "@/shared/preview";
import { registerHandler } from "@/worker/controller";

export function registerStopwatchHandlers() {
  registerHandler("stopwatch/start", async ({ taskId }) => {
    if (!proPreview) return { ok: false, error: "Preview disabled." };
    if ((await getLocal("timer")).phase !== "idle")
      return { ok: false, error: "Stop the Pomodoro timer first." };
    const task =
      taskId === undefined
        ? null
        : (await getLocal("tasks")).find(
            (candidate) => candidate.id === taskId && candidate.doneAt === null,
          );
    if (taskId !== undefined && !task)
      return { ok: false, error: "Select an open task." };
    if (!(await getLocal("stopwatch")))
      await setLocal({
        stopwatch: {
          taskId: task?.id ?? null,
          taskTitle: task?.title ?? null,
          startedAt: Date.now(),
          pausedAt: null,
          pausedMs: 0,
        },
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
    const endedAt = watch.pausedAt ?? Date.now();
    const { taskId, taskTitle, startedAt, pausedMs } = watch;
    await setFocus(false);
    if (endedAt - startedAt - pausedMs < 1000)
      await setLocal({ stopwatch: null });
    else {
      const sessions = await getLocal("sessions");
      await setLocal({
        stopwatch: null,
        sessions: [
          ...sessions,
          {
            id: crypto.randomUUID(),
            taskId,
            taskTitle,
            startedAt,
            endedAt,
            pausedMs,
            phase: "work",
            mode: "stopwatch",
            completed: true,
          },
        ],
      });
    }
    return { ok: true };
  });
}
