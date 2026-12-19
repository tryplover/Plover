import { useEffect, useRef, useState } from "react";
import type { Task } from "@/shared/types";
import { useCommand } from "@/ui/hooks/useCommand";

const UNDO_MS = 5000;

export function useTaskActions() {
  const { run, error } = useCommand();
  const [deleted, setDeleted] = useState<Task | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function clearUndoTimer() {
    if (undoTimer.current) clearTimeout(undoTimer.current);
    undoTimer.current = null;
  }

  useEffect(() => clearUndoTimer, []);

  async function startDelete(task: Task) {
    clearUndoTimer();
    setNotice(null);
    setDeleted(null);
    if (!(await run({ type: "task/delete", taskId: task.id }))) return;
    setDeleted(task);
    undoTimer.current = setTimeout(() => {
      undoTimer.current = null;
      setDeleted(null);
    }, UNDO_MS);
  }

  async function undoDelete() {
    clearUndoTimer();
    const restored = deleted;
    setDeleted(null);
    if (restored) await run({ type: "task/save", task: restored });
  }

  async function reopen(task: Task) {
    setDeleted(null);
    if (await run({ type: "task/reopen", taskId: task.id })) {
      setNotice("Moved back to Your tasks.");
    }
  }

  return { deleted, notice, error, startDelete, undoDelete, reopen };
}
