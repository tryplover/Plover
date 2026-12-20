import { useState } from "react";
import { conflictDuring } from "@/features/calendar/events";
import type { Command } from "@/shared/messages";
import type { CalendarEvent, Task } from "@/shared/types";
import { newKey, type DraftStep } from "@/ui/components/useDraftSteps";
import { useCommand } from "@/ui/hooks/useCommand";

export interface StartOptions {
  endBy?: number;
  checked?: boolean;
}

function buildTask(text: string, draft: DraftStep[]): Task {
  return {
    id: newKey(),
    title: text,
    steps: draft
      .map((step) => step.title.trim())
      .filter((title) => title.length > 0)
      .map((title) => ({ id: newKey(), title, done: false })),
    createdAt: Date.now(),
    doneAt: null,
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
  title: string;
  steps: DraftStep[] | null;
}

export function useTaskStart({
  events,
  workMinutes,
  now,
  title,
  steps,
}: TaskStartArgs) {
  const { run, error, clearError } = useCommand();
  const { busy, whileBusy } = useBusy();
  const [conflict, setConflict] = useState<CalendarEvent | null>(null);

  async function addToList(): Promise<boolean> {
    const text = title.trim();
    if (!text || !steps) return false;
    setConflict(null);
    return whileBusy(() =>
      run({ type: "task/save", task: buildTask(text, steps) }),
    );
  }

  function blockedByConflict({ checked }: StartOptions): boolean {
    const clash = checked
      ? null
      : conflictDuring(events, now, now + workMinutes * 60_000);
    setConflict(clash);
    return clash !== null;
  }

  async function start(options: StartOptions = {}): Promise<boolean> {
    const text = title.trim();
    if (!text || blockedByConflict(options)) return false;
    const task = buildTask(text, steps ?? []);
    return whileBusy(() => saveAndStart(run, task, options.endBy));
  }

  return { busy, error, clearError, conflict, addToList, start };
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
