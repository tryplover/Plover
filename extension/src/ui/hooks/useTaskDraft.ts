import { useEffect, useState } from "react";
import { browser } from "wxt/browser";
import {
  isBlankDraft,
  parseTaskDraft,
  type TaskDraft,
} from "@/features/tasks/draft";
import type { StorageChanges } from "@/shared/storage";

const DRAFT_KEY = "taskDraft";

async function saveDraft(draft: TaskDraft | null): Promise<void> {
  const { session } = browser.storage;
  if (draft && !isBlankDraft(draft)) await session.set({ [DRAFT_KEY]: draft });
  else await session.remove(DRAFT_KEY);
}

function followStoredDraft(
  update: (next: (current: TaskDraft | null) => TaskDraft | null) => void,
): () => void {
  const { session } = browser.storage;
  const read = (raw: unknown) => parseTaskDraft(raw) ?? null;
  // The focused page is the one being typed in, so an echo of its own older write must not win.
  const onChanged = (changes: StorageChanges) => {
    const change = changes[DRAFT_KEY];
    if (change && !document.hasFocus()) update(() => read(change.newValue));
  };
  void session
    .get(DRAFT_KEY)
    .then((stored) => update((current) => current ?? read(stored[DRAFT_KEY])))
    .catch((error: unknown) =>
      console.error("Plover could not read the task draft", error),
    );
  session.onChanged.addListener(onChanged);
  return () => session.onChanged.removeListener(onChanged);
}

/** The task form's text, kept until it is saved or closed. Null while the form is closed. */
export function useTaskDraft(busy: boolean) {
  const [draft, setDraft] = useState<TaskDraft | null>(null);
  const [wasBusy, setWasBusy] = useState(busy);
  useEffect(() => followStoredDraft(setDraft), []);
  if (wasBusy !== busy) {
    setWasBusy(busy);
    if (busy && draft && isBlankDraft(draft)) setDraft(null);
  }
  function change(next: TaskDraft | null) {
    setDraft(next);
    void saveDraft(next).catch((error: unknown) =>
      console.error("Plover could not keep the task draft", error),
    );
  }
  return { draft, change };
}

export type TaskDraftState = ReturnType<typeof useTaskDraft>;
