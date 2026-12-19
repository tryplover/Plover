import { browser } from "wxt/browser";
import { resumePlan, sortSavedTasks } from "@/features/tasks/parking";
import {
  effectiveTimerConfig,
  startTimerNow,
  stopAndPark,
} from "@/features/timer/worker";
import { getLocal, setLocal } from "@/shared/storage";
import { registerHandler } from "@/worker/controller";

const CELEBRATE_MS = 3000;

export async function resumeTaskNow(
  taskId: string,
  endBy?: number,
  justFive?: boolean,
): Promise<void> {
  const now = Date.now();
  if ((await getLocal("timer")).phase !== "idle") await stopAndPark(now);
  const tasks = await getLocal("tasks");
  const task = tasks.find((candidate) => candidate.id === taskId);
  if (!task) return;
  await setLocal({
    activeTaskId: taskId,
    tasks: tasks.map((candidate) =>
      candidate.id === taskId
        ? { ...candidate, parked: null, lastActiveAt: now }
        : candidate,
    ),
  });
  const plan = resumePlan(task, await effectiveTimerConfig(), now);
  await startTimerNow(
    endBy !== undefined && endBy > now
      ? Math.min(plan.endBy, endBy)
      : plan.endBy,
    plan.blocksCompleted,
    justFive,
  );
}

export async function startRecentNow(endBy?: number): Promise<void> {
  if ((await getLocal("timer")).phase !== "idle") return;
  const [tasks, activeTaskId] = await Promise.all([
    getLocal("tasks"),
    getLocal("activeTaskId"),
  ]);
  const recent =
    activeTaskId === null ? sortSavedTasks(tasks, null).open[0] : undefined;
  if (recent) await resumeTaskNow(recent.id, endBy);
  else await startTimerNow(endBy);
}

export function registerTaskHandlers(): void {
  registerHandler("task/save", async ({ task: saved }) => {
    const task = { ...saved, lastActiveAt: saved.lastActiveAt ?? Date.now() };
    const tasks = await getLocal("tasks");
    const exists = tasks.some((candidate) => candidate.id === task.id);
    await setLocal({
      tasks: exists
        ? tasks.map((candidate) =>
            candidate.id === task.id ? task : candidate,
          )
        : [...tasks, task],
    });
    return { ok: true, data: { created: !exists } };
  });

  registerHandler("task/setActive", async ({ taskId }) => {
    await setLocal({ activeTaskId: taskId });
    return { ok: true };
  });

  registerHandler("step/toggle", async ({ taskId, stepId }) => {
    const tasks = await getLocal("tasks");
    let becameDone = false;
    const now = Date.now();
    const next = tasks.map((task) => {
      if (task.id !== taskId) return task;
      const steps = task.steps.map((step) => {
        if (step.id !== stepId) return step;
        becameDone = !step.done;
        return { ...step, done: !step.done };
      });
      const allDone = steps.length > 0 && steps.every((step) => step.done);
      return { ...task, steps, doneAt: allDone ? (task.doneAt ?? now) : null };
    });
    const patch: Parameters<typeof setLocal>[0] = { tasks: next };
    if (becameDone) {
      patch.transient = {
        ...(await getLocal("transient")),
        celebrateUntil: Date.now() + CELEBRATE_MS,
      };
    }
    await setLocal(patch);
    return { ok: true };
  });

  registerHandler("checkin/answer", async ({ stepId }) => {
    const [tasks, activeTaskId, transient] = await Promise.all([
      getLocal("tasks"),
      getLocal("activeTaskId"),
      getLocal("transient"),
    ]);
    const targetId = transient.checkInTaskId ?? activeTaskId;
    const now = Date.now();
    const next =
      stepId === null
        ? tasks
        : tasks.map((task) => {
            if (task.id !== targetId) return task;
            const steps = task.steps.map((step) =>
              step.id === stepId ? { ...step, done: true } : step,
            );
            const allDone = steps.every((step) => step.done);
            return {
              ...task,
              steps,
              doneAt: allDone ? (task.doneAt ?? now) : null,
            };
          });
    await setLocal({
      tasks: next,
      transient: { ...transient, checkInPending: false, checkInTaskId: null },
    });
    await browser.notifications.clear("checkin");
    return { ok: true };
  });

  registerHandler("task/park", async () => {
    await stopAndPark(Date.now());
    return { ok: true };
  });

  registerHandler("task/resume", async ({ taskId, endBy, justFive }) => {
    const found = (await getLocal("tasks")).find((task) => task.id === taskId);
    if (!found || found.doneAt !== null) {
      return { ok: false, error: "Task not found" };
    }
    await resumeTaskNow(taskId, endBy, justFive);
    return { ok: true };
  });

  registerHandler("task/startRecent", async () => {
    await startRecentNow();
    return { ok: true };
  });

  registerHandler("task/markDone", async ({ taskId }) => {
    const now = Date.now();
    await setLocal({
      tasks: (await getLocal("tasks")).map((task) =>
        task.id === taskId
          ? { ...task, doneAt: task.doneAt ?? now, parked: null }
          : task,
      ),
    });
    if ((await getLocal("activeTaskId")) === taskId) await stopAndPark(now);
    await setLocal({
      transient: {
        ...(await getLocal("transient")),
        celebrateUntil: Date.now() + CELEBRATE_MS,
      },
    });
    return { ok: true };
  });

  registerHandler("task/reopen", async ({ taskId }) => {
    const now = Date.now();
    await setLocal({
      tasks: (await getLocal("tasks")).map((task) =>
        task.id === taskId
          ? { ...task, doneAt: null, lastActiveAt: now }
          : task,
      ),
    });
    return { ok: true };
  });

  registerHandler("task/delete", async ({ taskId }) => {
    if ((await getLocal("activeTaskId")) === taskId) {
      await stopAndPark(Date.now());
    }
    const transient = await getLocal("transient");
    await setLocal({
      tasks: (await getLocal("tasks")).filter((task) => task.id !== taskId),
      ...(transient.checkInTaskId === taskId && {
        transient: { ...transient, checkInPending: false, checkInTaskId: null },
      }),
    });
    return { ok: true };
  });

  registerHandler("task/clearDone", async () => {
    const [tasks, transient] = await Promise.all([
      getLocal("tasks"),
      getLocal("transient"),
    ]);
    const kept = tasks.filter((task) => task.doneAt === null);
    const checkInGone =
      transient.checkInTaskId !== null &&
      !kept.some((task) => task.id === transient.checkInTaskId);
    await setLocal({
      tasks: kept,
      ...(checkInGone && {
        transient: { ...transient, checkInPending: false, checkInTaskId: null },
      }),
    });
    return { ok: true };
  });

  registerHandler("stats/clear", async () => {
    await setLocal({ sessions: [] });
    return { ok: true };
  });
}
