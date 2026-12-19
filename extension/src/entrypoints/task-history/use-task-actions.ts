import { useEffect, useRef, useState } from "react";
import type { Task } from "@/shared/types";
import { useCommand } from "@/ui/hooks/useCommand";

const UNDO_MS = 5000;

function useUndoTimer() {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function clear() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }

  function start(onExpire: () => void) {
    clear();
    timer.current = setTimeout(() => {
      timer.current = null;
      onExpire();
    }, UNDO_MS);
  }

  useEffect(() => clear, []);
  return { clear, start };
}

export function useTaskActions() {
  const { run, error } = useCommand();
  const [deleted, setDeleted] = useState<Task | null>(null);
  const [pendingDeletes, setPendingDeletes] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const undoTimer = useUndoTimer();

  async function startDelete(task: Task) {
    undoTimer.clear();
    setNotice(null);
    setDeleted(null);
    setPendingDeletes((count) => count + 1);
    const ok = await run({ type: "task/delete", taskId: task.id });
    setPendingDeletes((count) => count - 1);
    if (!ok) return;
    setDeleted(task);
    undoTimer.start(() => setDeleted(null));
  }

  async function undoDelete() {
    undoTimer.clear();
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

  const deleteInView = deleted !== null || pendingDeletes > 0;
  return {
    deleted,
    deleteInView,
    notice,
    error,
    startDelete,
    undoDelete,
    reopen,
  };
}
