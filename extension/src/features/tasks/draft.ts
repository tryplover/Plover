import {
  parseArray,
  parseNullable,
  parseObject,
  parseString,
} from "@/shared/parse";
import type { TaskStarter } from "@/features/tasks/starters";
import type { Task } from "@/shared/types";

export interface DraftStep {
  id: string;
  title: string;
}

/** What is in the task form. `taskId` is set while editing a saved task. */
export interface TaskDraft {
  taskId: string | null;
  title: string;
  steps: DraftStep[] | null;
}

export const EMPTY_DRAFT: TaskDraft = { taskId: null, title: "", steps: null };

export const parseTaskDraft = parseObject<TaskDraft>(
  {
    taskId: parseNullable(parseString),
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
    ...EMPTY_DRAFT,
    title: starter.title,
    steps: starter.steps.map(newStep),
  };
}

export function draftFromTask(task: Task): TaskDraft {
  return {
    taskId: task.id,
    title: task.title,
    steps: task.steps.map(({ id, title }) => ({ id, title })),
  };
}

export function isBlankDraft({ taskId, title, steps }: TaskDraft): boolean {
  return (
    taskId === null &&
    title.trim() === "" &&
    !steps?.some((step) => step.title.trim() !== "")
  );
}

export function filledSteps({ steps }: TaskDraft): DraftStep[] {
  return (steps ?? [])
    .map((step) => ({ ...step, title: step.title.trim() }))
    .filter((step) => step.title !== "");
}
