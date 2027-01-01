import { useEffect, useRef, useState } from "react";
import { insertStepAfter } from "@/features/tasks/draft-steps";

export interface DraftStep {
  key: string;
  title: string;
}

export const newKey = () => crypto.randomUUID();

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

function draftFrom(titles?: readonly string[]): DraftStep[] | null {
  return titles?.map((title) => ({ key: newKey(), title })) ?? null;
}

export function useDraftSteps(initialTitles?: readonly string[]) {
  const [steps, setSteps] = useState(() => draftFrom(initialTitles));
  const stepRefs = useRef(new Map<string, HTMLInputElement>());
  const focusKey = useRef<string | null>(null);

  useEffect(() => {
    if (focusKey.current === null) return;
    stepRefs.current.get(focusKey.current)?.focus();
    focusKey.current = null;
  }, [steps]);

  return {
    steps,
    open() {
      const blank = { key: newKey(), title: "" };
      focusKey.current = blank.key;
      setSteps([blank]);
    },
    clear: () => setSteps(null),
    addAfter(index: number) {
      const step = { key: newKey(), title: "" };
      focusKey.current = step.key;
      setSteps((current) => insertStepAfter(current ?? [], index, step));
    },
    update(index: number, patch: Partial<DraftStep>) {
      setSteps((current) =>
        (current ?? []).map((step, at) =>
          at === index ? { ...step, ...patch } : step,
        ),
      );
    },
    move: (index: number, delta: number) =>
      setSteps((current) => swapped(current ?? [], index, delta)),
    remove: (index: number) =>
      setSteps((current) => (current ?? []).filter((_, at) => at !== index)),
    register(key: string, element: HTMLInputElement | null) {
      if (element) stepRefs.current.set(key, element);
      else stepRefs.current.delete(key);
    },
  };
}

export type DraftSteps = ReturnType<typeof useDraftSteps>;
