import { expect, it } from "vitest";
import {
  EMPTY_DRAFT,
  filledSteps,
  isBlankDraft,
  parseTaskDraft,
} from "@/features/tasks/draft";

it("reads back a stored draft and drops steps it can't read", () => {
  const steps = [{ id: "a", title: "Outline" }];
  expect(
    parseTaskDraft({ taskId: null, title: "Essay", steps: [...steps, 7] }),
  ).toEqual({ taskId: null, title: "Essay", steps });
  expect(parseTaskDraft(EMPTY_DRAFT)).toEqual(EMPTY_DRAFT);
});

it.each([undefined, "Essay", { title: 4, steps: null, taskId: null }])(
  "ignores %j",
  (raw) => expect(parseTaskDraft(raw)).toBeUndefined(),
);

it("counts a draft as blank until something is typed or a task is edited", () => {
  const spaces = { id: "a", title: "  " };
  expect(isBlankDraft({ ...EMPTY_DRAFT, title: " ", steps: [spaces] })).toBe(
    true,
  );
  expect(isBlankDraft({ ...EMPTY_DRAFT, title: "Essay" })).toBe(false);
  expect(
    isBlankDraft({ ...EMPTY_DRAFT, steps: [{ id: "a", title: "x" }] }),
  ).toBe(false);
  expect(isBlankDraft({ ...EMPTY_DRAFT, taskId: "t1" })).toBe(false);
});

it("trims steps and leaves out empty ones", () => {
  const steps = [
    { id: "a", title: " Outline " },
    { id: "b", title: " " },
  ];
  expect(filledSteps({ ...EMPTY_DRAFT, steps })).toEqual([
    { id: "a", title: "Outline" },
  ]);
});
