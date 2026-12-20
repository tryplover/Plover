import { setFocus } from "@/features/focus/worker";
import { PRO_FEATURE_NOTE, canUseStopwatch } from "@/features/plan/limits";
import { getLocal, setLocal } from "@/shared/storage";
import type { Task } from "@/shared/types";
import { registerHandler } from "@/worker/controller";

async function findOpenTask(taskId: string) {
  return (await getLocal("tasks")).find(
    (candidate) => candidate.id === taskId && candidate.doneAt === null,
  );
}

type Startable = { task: Task | null } | { error: string };

async function startableTask(taskId: string | undefined): Promise<Startable> {
  if (!canUseStopwatch((await getLocal("plan")).plan))
    return { error: PRO_FEATURE_NOTE.stopwatch };
  if ((await getLocal("timer")).phase !== "idle")
    return { error: "Stop the Pomodoro timer first." };
  if (taskId === undefined) return { task: null };
  const task = await findOpenTask(taskId);
  return task ? { task } : { error: "Select an open task." };
}

async function startStopwatch(taskId: string | undefined) {
  const startable = await startableTask(taskId);
  if ("error" in startable)
    return { ok: false, error: startable.error } as const;
  const { task } = startable;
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
  return { ok: true } as const;
}

async function pauseStopwatch() {
  const watch = await getLocal("stopwatch");
  if (watch && watch.pausedAt === null)
    await setLocal({ stopwatch: { ...watch, pausedAt: Date.now() } });
  return { ok: true } as const;
}

async function resumeStopwatch() {
  const watch = await getLocal("stopwatch");
  if (watch && watch.pausedAt !== null)
    await setLocal({
      stopwatch: {
        ...watch,
        pausedAt: null,
        pausedMs: watch.pausedMs + Math.max(0, Date.now() - watch.pausedAt),
      },
    });
  return { ok: true } as const;
}

async function recordStopwatchSession(
  watch: NonNullable<Awaited<ReturnType<typeof readStopwatch>>>,
  endedAt: number,
) {
  const { taskId, taskTitle, startedAt, pausedMs } = watch;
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

function readStopwatch() {
  return getLocal("stopwatch");
}

async function stopStopwatch() {
  const watch = await readStopwatch();
  if (!watch) return { ok: true } as const;
  const endedAt = watch.pausedAt ?? Date.now();
  await setFocus(false);
  if (endedAt - watch.startedAt - watch.pausedMs < 1000)
    await setLocal({ stopwatch: null });
  else await recordStopwatchSession(watch, endedAt);
  return { ok: true } as const;
}

export function registerStopwatchHandlers() {
  registerHandler("stopwatch/start", ({ taskId }) => startStopwatch(taskId));
  registerHandler("stopwatch/pause", pauseStopwatch);
  registerHandler("stopwatch/resume", resumeStopwatch);
  registerHandler("stopwatch/stop", stopStopwatch);
}
