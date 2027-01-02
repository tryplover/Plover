import { TASK_DRAFT_KEY, parseTaskDraft } from "@/features/tasks/draft";
import { browser } from "wxt/browser";
import { resumePlan, sortSavedTasks } from "@/features/tasks/parking";
import {
  effectiveTimerConfig,
  startTimerNow,
  stopAndPark,
} from "@/features/timer/worker";
import { getLocal, setLocal } from "@/shared/storage";
import { registerHandler, type Handler } from "@/worker/controller";
import { CHECKIN_NOTIFICATION } from "@/features/timer/transition";
import type { Task, Transient } from "@/shared/types";

const CELEBRATE_MS = 3000;

async function resumeTaskNow(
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
  const plan = resumePlan(task, await effectiveTimerConfig(), now, justFive);
  await startTimerNow(
    endBy !== undefined && endBy > now
      ? Math.min(plan.endBy, endBy)
      : plan.endBy,
    plan.blocksCompleted,
    justFive,
  );
}

async function startRecentNow(): Promise<void> {
  if ((await getLocal("timer")).phase !== "idle") return;
  const [tasks, activeTaskId] = await Promise.all([
    getLocal("tasks"),
    getLocal("activeTaskId"),
  ]);
  const recent =
    activeTaskId === null ? sortSavedTasks(tasks, null).open[0] : undefined;
  if (recent) await resumeTaskNow(recent.id);
  else await startTimerNow();
}

const OK = { ok: true } as const;
const TASK_NOT_FOUND = { ok: false, error: "Task not found" } as const;

// The worker clears the form's draft, because the popup can close before it hears that the task
// was saved and would then offer the same task again.
async function dropDraftOf(taskId: string): Promise<void> {
  const { session } = browser.storage;
  const draft = parseTaskDraft(
    (await session.get(TASK_DRAFT_KEY))[TASK_DRAFT_KEY],
  );
  if (draft?.id === taskId) await session.remove(TASK_DRAFT_KEY);
}

const saveTask: Handler<"task/save"> = async ({ task: saved }) => {
  const task = { ...saved, lastActiveAt: saved.lastActiveAt ?? Date.now() };
  const tasks = await getLocal("tasks");
  const exists = tasks.some((candidate) => candidate.id === task.id);
  await setLocal({
    tasks: exists
      ? tasks.map((candidate) => (candidate.id === task.id ? task : candidate))
      : [...tasks, task],
  });
  await dropDraftOf(task.id);
  return { ok: true, data: { created: !exists } };
};

const editTask: Handler<"task/edit"> = async ({ taskId, title, steps }) => {
  const [tasks, activeTaskId] = await Promise.all([
    getLocal("tasks"),
    getLocal("activeTaskId"),
  ]);
  const found = tasks.find((task) => task.id === taskId);
  // Ticking the last step finishes a task while its block still runs, and it can still get a step.
  if (!found || (found.doneAt !== null && taskId !== activeTaskId))
    return TASK_NOT_FOUND;
  const wasDone = new Set(
    found.steps.filter((step) => step.done).map((step) => step.id),
  );
  const editedSteps = steps.map((step) => ({
    id: step.id,
    title: step.title,
    done: wasDone.has(step.id),
  }));
  const edited = {
    ...found,
    title,
    steps: editedSteps,
    doneAt: editedSteps.every((step) => step.done) ? found.doneAt : null,
  };
  await setLocal({
    tasks: tasks.map((task) => (task.id === taskId ? edited : task)),
  });
  if (edited.steps.every((step) => step.done)) await dropCheckInFor(taskId);
  await dropDraftOf(taskId);
  return OK;
};

function toggleStepIn(
  tasks: Task[],
  taskId: string,
  stepId: string,
  now: number,
): Task[] {
  return tasks.map((task) => {
    if (task.id !== taskId) return task;
    const steps = task.steps.map((step) =>
      step.id === stepId ? { ...step, done: !step.done } : step,
    );
    const allDone = steps.length > 0 && steps.every((step) => step.done);
    return { ...task, steps, doneAt: allDone ? (task.doneAt ?? now) : null };
  });
}

function isTaskDone(tasks: Task[], taskId: string | null): boolean {
  return tasks.some((task) => task.id === taskId && task.doneAt !== null);
}

function celebrationFor(before: Task[], after: Task[], taskId: string | null) {
  const done = isTaskDone(after, taskId);
  if (done === isTaskDone(before, taskId)) return {};
  return { celebrateUntil: done ? Date.now() + CELEBRATE_MS : 0 };
}

const toggleStep: Handler<"step/toggle"> = async ({ taskId, stepId }) => {
  const [before, transient] = await Promise.all([
    getLocal("tasks"),
    getLocal("transient"),
  ]);
  const tasks = toggleStepIn(before, taskId, stepId, Date.now());
  await setLocal({
    tasks,
    transient: { ...transient, ...celebrationFor(before, tasks, taskId) },
  });
  return OK;
};

function markStepDoneIn(
  tasks: Task[],
  targetId: string | null,
  stepId: string,
  now: number,
): Task[] {
  return tasks.map((task) => {
    if (task.id !== targetId) return task;
    const steps = task.steps.map((step) =>
      step.id === stepId ? { ...step, done: true } : step,
    );
    const allDone = steps.every((step) => step.done);
    return { ...task, steps, doneAt: task.doneAt ?? (allDone ? now : null) };
  });
}

const answerCheckIn: Handler<"checkin/answer"> = async ({ stepId }) => {
  const [before, activeTaskId, transient] = await Promise.all([
    getLocal("tasks"),
    getLocal("activeTaskId"),
    getLocal("transient"),
  ]);
  const targetId = transient.checkInTaskId ?? activeTaskId;
  const tasks =
    stepId === null
      ? before
      : markStepDoneIn(before, targetId, stepId, Date.now());
  await setLocal({
    tasks,
    transient: {
      ...transient,
      checkInPending: false,
      checkInTaskId: null,
      ...celebrationFor(before, tasks, targetId),
    },
  });
  await browser.notifications.clear(CHECKIN_NOTIFICATION);
  return OK;
};

const resumeTask: Handler<"task/resume"> = async ({
  taskId,
  endBy,
  justFive,
}) => {
  const found = (await getLocal("tasks")).find((task) => task.id === taskId);
  if (!found || found.doneAt !== null) return TASK_NOT_FOUND;
  await resumeTaskNow(taskId, endBy, justFive);
  return OK;
};

function withoutCheckIn(transient: Transient): Transient {
  return { ...transient, checkInPending: false, checkInTaskId: null };
}

async function dropCheckInFor(taskId: string): Promise<void> {
  const transient = await getLocal("transient");
  if (transient.checkInTaskId !== taskId) return;
  await setLocal({ transient: withoutCheckIn(transient) });
  await browser.notifications.clear(CHECKIN_NOTIFICATION);
}

const markTaskDone: Handler<"task/markDone"> = async ({ taskId }) => {
  const now = Date.now();
  const [before, transient] = await Promise.all([
    getLocal("tasks"),
    getLocal("transient"),
  ]);
  const tasks = before.map((task) =>
    task.id === taskId ? { ...task, doneAt: task.doneAt ?? now } : task,
  );
  await setLocal({
    tasks,
    transient: { ...transient, celebrateUntil: now + CELEBRATE_MS },
  });
  if ((await getLocal("activeTaskId")) === taskId) await stopAndPark(now);
  await dropCheckInFor(taskId);
  return OK;
};

const reopenTask: Handler<"task/reopen"> = async ({ taskId }) => {
  const now = Date.now();
  const [before, transient] = await Promise.all([
    getLocal("tasks"),
    getLocal("transient"),
  ]);
  const tasks = before.map((task) =>
    task.id === taskId ? { ...task, doneAt: null, lastActiveAt: now } : task,
  );
  await setLocal({
    tasks,
    transient: { ...transient, ...celebrationFor(before, tasks, taskId) },
  });
  return OK;
};

const deleteTask: Handler<"task/delete"> = async ({ taskId }) => {
  if ((await getLocal("activeTaskId")) === taskId) {
    await stopAndPark(Date.now());
  }
  await dropCheckInFor(taskId);
  await setLocal({
    tasks: (await getLocal("tasks")).filter((task) => task.id !== taskId),
  });
  return OK;
};

const clearDoneTasks: Handler<"task/clearDone"> = async () => {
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
    ...(checkInGone && { transient: withoutCheckIn(transient) }),
  });
  return OK;
};

export function registerTaskHandlers(): void {
  registerHandler("task/save", saveTask);
  registerHandler("task/edit", editTask);
  registerHandler("task/setActive", async ({ taskId }) => {
    await setLocal({ activeTaskId: taskId });
    return OK;
  });
  registerHandler("step/toggle", toggleStep);
  registerHandler("checkin/answer", answerCheckIn);
  registerHandler("task/park", async () => {
    await stopAndPark(Date.now());
    return OK;
  });
  registerHandler("task/resume", resumeTask);
  registerHandler("task/startRecent", async () => {
    await startRecentNow();
    return OK;
  });
  registerHandler("task/markDone", markTaskDone);
  registerHandler("task/reopen", reopenTask);
  registerHandler("task/delete", deleteTask);
  registerHandler("task/clearDone", clearDoneTasks);
  registerHandler("stats/clear", async () => {
    await setLocal({ sessions: [] });
    return OK;
  });
}
