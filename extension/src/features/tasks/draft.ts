import {
  parseArray,
  parseBoolean,
  parseNullable,
  parseObject,
  parseString,
} from "@/shared/parse";
import type { TaskStarter } from "@/features/tasks/starters";
import type { LocalState, Task } from "@/shared/types";

export interface DraftStep {
  id: string;
  title: string;
}

/** What is in the task form. `id` is the task's own, chosen before a new task is saved. */
export interface TaskDraft {
  id: string;
  isNew: boolean;
  title: string;
  steps: DraftStep[] | null;
}

export const TASK_DRAFT_KEY = "taskDraft";

export const emptyDraft = (): TaskDraft => ({
  id: crypto.randomUUID(),
  isNew: true,
  title: "",
  steps: null,
});

export const parseTaskDraft = parseObject<TaskDraft>(
  {
    id: parseString,
    isNew: parseBoolean,
    title: parseString,
    steps: parseNullable(
      parseArray(
        parseObject<DraftStep>({ id: parseString, title: parseString }, {}),
      ),
    ),
  },
  {},
);

export const newStep = (title = ""): DraftStep => ({
  id: crypto.randomUUID(),
  title,
});

export function draftFromStarter(starter: TaskStarter): TaskDraft {
  return {
    ...emptyDraft(),
    title: starter.title,
    steps: starter.steps.map(newStep),
  };
}

export function draftFromTask(task: Task): TaskDraft {
  return {
    id: task.id,
    isNew: false,
    title: task.title,
    steps: task.steps.map(({ id, title }) => ({ id, title })),
  };
}

/** An edit is left out while its task is deleted, or finished and no longer running. */
export function openDraft(
  draft: TaskDraft | null,
  { tasks, activeTaskId }: Pick<LocalState, "tasks" | "activeTaskId">,
): TaskDraft | null {
  if (!draft || draft.isNew) return draft;
  const isOpen = tasks.some(
    (task) =>
      task.id === draft.id &&
      (task.doneAt === null || task.id === activeTaskId),
  );
  return isOpen ? draft : null;
}

/** There is one draft, so an edit may not replace another task's unsaved text. */
export const canStartEdit = (draft: TaskDraft | null): boolean =>
  !draft || isBlankDraft(draft);

export const EDIT_BLOCKED_REASON =
  "Save or close the task you're writing first.";

export function isBlankDraft({ isNew, title, steps }: TaskDraft): boolean {
  return (
    isNew &&
    title.trim() === "" &&
    !steps?.some((step) => step.title.trim() !== "")
  );
}

export function filledSteps({ steps }: TaskDraft): DraftStep[] {
  return (steps ?? [])
    .map((step) => ({ ...step, title: step.title.trim() }))
    .filter((step) => step.title !== "");
}
