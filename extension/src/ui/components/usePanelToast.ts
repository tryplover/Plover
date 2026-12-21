import { useRef, useState } from "react";
import type { Command } from "@/shared/messages";
import type { Task } from "@/shared/types";
import type { PanelView } from "@/ui/components/NavBar";
import type { PanelSurface } from "@/ui/components/panel-layout";
import type { PanelAnnouncer } from "@/ui/components/usePanelAnnouncer";

interface UndoAction {
  kind: "done" | "deleted";
  task: Task;
}

interface ToastState {
  id: number;
  message: string;
  undo: UndoAction;
}

interface ToastDeps {
  surface: PanelSurface;
  idle: boolean;
  activeView: PanelView;
  run: (command: Command) => Promise<boolean>;
  announcer: PanelAnnouncer;
  setView: (view: PanelView) => void;
}

function undoCommand({ kind, task }: UndoAction): Command {
  return kind === "done"
    ? { type: "task/reopen", taskId: task.id }
    : { type: "task/save", task };
}

export function usePanelToast(deps: ToastDeps) {
  const { surface, idle, activeView, run, announcer, setView } = deps;
  const [toast, setToast] = useState<ToastState | null>(null);
  const sequence = useRef(0);

  function show(message: string, undo: UndoAction) {
    setToast({ id: ++sequence.current, message, undo });
    announcer.say(message);
  }

  function dismiss(hadFocus: boolean) {
    setToast(null);
    if (!hadFocus) return;
    if (activeView === "now")
      announcer.requestFocus(idle ? "start-timer" : "timer");
    else document.getElementById(`plover-tab-${activeView}`)?.focus();
  }

  async function undo(action: UndoAction) {
    if (!(await run(undoCommand(action)))) return;
    setToast(null);
    const message = `Restored “${action.task.title}”.`;
    if (surface === "popup") {
      setView("tasks");
      announcer.announce(message, `resume-${action.task.id}`);
    } else {
      announcer.announce(message, idle ? "start-timer" : "timer");
    }
  }

  async function markDone(task: Task) {
    if (!(await run({ type: "task/markDone", taskId: task.id }))) return;
    show(`Done: “${task.title}”`, { kind: "done", task });
    window.scrollTo(0, 0);
  }

  async function deleteTask(task: Task) {
    if (!(await run({ type: "task/delete", taskId: task.id }))) return;
    show(`Deleted “${task.title}”`, { kind: "deleted", task });
  }

  return { toast, dismiss, undo, markDone, deleteTask };
}
