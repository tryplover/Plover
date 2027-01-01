import { expect, it } from "vitest";
import {
  emptyDraft,
  filledSteps,
  isBlankDraft,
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
