import { useEffect, useRef } from "react";
import { newStep, type DraftStep } from "@/features/tasks/draft";
import { insertStepAfter } from "@/features/tasks/draft-steps";

function swapped(steps: DraftStep[], index: number, delta: number) {
  const next = [...steps];
  const other = index + delta;
  const first = next[index];
  const second = next[other];
  if (!first || !second) return next;
  next[index] = second;
  next[other] = first;
  return next;
}

export function useStepEditor(
  steps: DraftStep[] | null,
  onChange: (steps: DraftStep[]) => void,
) {
  const stepRefs = useRef(new Map<string, HTMLInputElement>());
  const focusId = useRef<string | null>(null);
  const current = steps ?? [];

  useEffect(() => {
    if (focusId.current === null) return;
    stepRefs.current.get(focusId.current)?.focus();
    focusId.current = null;
  }, [steps]);

  return {
    addAfter(index: number) {
      const step = newStep();
      focusId.current = step.id;
      onChange(insertStepAfter(current, index, step));
    },
    rename: (index: number, title: string) =>
      onChange(
        current.map((step, at) => (at === index ? { ...step, title } : step)),
      ),
    move: (index: number, delta: number) =>
      onChange(swapped(current, index, delta)),
    remove: (index: number) =>
      onChange(current.filter((_, at) => at !== index)),
    register(id: string, element: HTMLInputElement | null) {
      if (element) stepRefs.current.set(id, element);
      else stepRefs.current.delete(id);
    },
  };
}

export type StepEditor = ReturnType<typeof useStepEditor>;
