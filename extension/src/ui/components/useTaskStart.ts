import { useState } from "react";
import { conflictDuring } from "@/features/calendar/events";
import { filledSteps, type TaskDraft } from "@/features/tasks/draft";
import type { Command } from "@/shared/messages";
import type { CalendarEvent, Task } from "@/shared/types";
import { useCommand } from "@/ui/hooks/useCommand";

export interface StartOptions {
  endBy?: number;
  checked?: boolean;
}

function buildTask(draft: TaskDraft): Task {
  return {
    id: crypto.randomUUID(),
    title: draft.title.trim(),
    steps: filledSteps(draft).map((step) => ({ ...step, done: false })),
    createdAt: Date.now(),
    doneAt: null,
  };
}

function saveCommand(draft: TaskDraft): Command {
  if (draft.taskId === null)
    return { type: "task/save", task: buildTask(draft) };
  return {
    type: "task/edit",
    taskId: draft.taskId,
    title: draft.title.trim(),
    steps: filledSteps(draft),
  };
}

type RunCommand = (command: Command) => Promise<boolean>;

async function saveAndStart(
  run: RunCommand,
  task: Task,
  endBy: number | undefined,
): Promise<boolean> {
  if (!(await run({ type: "task/save", task }))) return false;
  if (!(await run({ type: "task/setActive", taskId: task.id }))) return false;
  return run({ type: "timer/start", endBy });
}

interface TaskStartArgs {
  events: CalendarEvent[];
  workMinutes: number;
  now: number;
  draft: TaskDraft;
}

export function useTaskStart({
  events,
  workMinutes,
  now,
  draft,
}: TaskStartArgs) {
  const { run, error, clearError } = useCommand();
  const { busy, whileBusy } = useBusy();
  const [conflict, setConflict] = useState<CalendarEvent | null>(null);

  function save(): Promise<boolean> {
    setConflict(null);
    return whileBusy(() => run(saveCommand(draft)));
  }

  function blockedByConflict({ checked }: StartOptions): boolean {
    const clash = checked
      ? null
      : conflictDuring(events, now, now + workMinutes * 60_000);
    setConflict(clash);
    return clash !== null;
  }

  async function start(options: StartOptions = {}): Promise<boolean> {
    if (blockedByConflict(options)) return false;
    return whileBusy(() => saveAndStart(run, buildTask(draft), options.endBy));
  }

  return { busy, error, clearError, conflict, save, start };
}

function useBusy() {
  const [busy, setBusy] = useState(false);
  async function whileBusy<T>(work: () => Promise<T>): Promise<T> {
    setBusy(true);
    try {
      return await work();
    } finally {
      setBusy(false);
    }
  }
  return { busy, whileBusy };
}
