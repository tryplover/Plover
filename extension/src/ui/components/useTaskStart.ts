import { useState } from "react";
import { conflictDuring } from "@/features/calendar/events";
import type { Command } from "@/shared/messages";
import type { CalendarEvent, Task } from "@/shared/types";
import { newKey, type DraftStep } from "@/ui/components/useDraftSteps";
import { useCommandNotice } from "@/ui/components/useCommandNotice";

export interface StartOptions {
  endBy?: number;
  checked?: boolean;
  justFive?: boolean;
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
  options: StartOptions,
) {
  if (!(await run({ type: "task/save", task }))) return;
  if (!(await run({ type: "task/setActive", taskId: task.id }))) return;
  await run({
    type: "timer/start",
    endBy: options.endBy,
    justFive: options.justFive || undefined,
  });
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
  const { run, error, clearError } = useCommandNotice();
  const [busy, setBusy] = useState(false);
  const [conflict, setConflict] = useState<CalendarEvent | null>(null);

  async function addToList(): Promise<boolean> {
    const text = title.trim();
    if (!text || !steps) return false;
    setConflict(null);
    setBusy(true);
    const saved = await run({
      type: "task/save",
      task: buildTask(text, steps),
    });
    setBusy(false);
    return saved;
  }

  async function start(options: StartOptions = {}) {
    const text = title.trim();
    if (!text) return;
    if (!options.checked) {
      const clash = conflictDuring(events, now, now + workMinutes * 60_000);
      if (clash) {
        setConflict(clash);
        return;
      }
    }
    setConflict(null);
    setBusy(true);
    await saveAndStart(run, buildTask(text, steps ?? []), options);
    setBusy(false);
  }

  return { busy, error, clearError, conflict, addToList, start };
}
