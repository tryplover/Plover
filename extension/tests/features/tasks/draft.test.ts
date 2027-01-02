import { expect, it } from "vitest";
import {
  draftFromTask,
  emptyDraft,
  filledSteps,
  isBlankDraft,
  openDraft,
  parseTaskDraft,
} from "@/features/tasks/draft";

const EMPTY = emptyDraft();

it("reads back a stored draft and drops steps it can't read", () => {
  const steps = [{ id: "a", title: "Outline" }];
  expect(
    parseTaskDraft({
      id: "t",
      isNew: true,
      title: "Essay",
      steps: [...steps, 7],
    }),
  ).toEqual({ id: "t", isNew: true, title: "Essay", steps });
  expect(parseTaskDraft(EMPTY)).toEqual(EMPTY);
});

it.each([undefined, "Essay", { ...EMPTY, title: 4 }])("ignores %j", (raw) =>
  expect(parseTaskDraft(raw)).toBeUndefined(),
);

it("counts a draft as blank until something is typed or a task is edited", () => {
  const spaces = { id: "a", title: "  " };
  expect(isBlankDraft({ ...EMPTY, title: " ", steps: [spaces] })).toBe(true);
  expect(isBlankDraft({ ...EMPTY, title: "Essay" })).toBe(false);
  expect(isBlankDraft({ ...EMPTY, steps: [{ id: "a", title: "x" }] })).toBe(
    false,
  );
  expect(isBlankDraft({ ...EMPTY, isNew: false })).toBe(false);
});

it("trims steps and leaves out empty ones", () => {
  const steps = [
    { id: "a", title: " Outline " },
    { id: "b", title: " " },
  ];
  expect(filledSteps({ ...EMPTY, steps })).toEqual([
    { id: "a", title: "Outline" },
  ]);
});

it("leaves out an edit only while its task is deleted, or finished and not running", () => {
  const essay = {
    id: "t1",
    title: "Essay",
    steps: [],
    createdAt: 1,
    doneAt: null,
  };
  const edit = draftFromTask(essay);
  expect(openDraft(edit, { tasks: [essay], activeTaskId: null })).toBe(edit);
  const tasks = [{ ...essay, doneAt: 1 }];
  expect(openDraft(edit, { tasks, activeTaskId: null })).toBeNull();
  expect(openDraft(edit, { tasks, activeTaskId: "t1" })).toBe(edit);
  expect(openDraft(edit, { tasks: [], activeTaskId: "t1" })).toBeNull();
  expect(openDraft(EMPTY, { tasks: [], activeTaskId: null })).toBe(EMPTY);
});
