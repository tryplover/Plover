import { useRef, useState } from "react";
import type { Command } from "@/shared/messages";
import { canStartEdit, type TaskDraft } from "@/features/tasks/draft";
import type { Task } from "@/shared/types";
import type { TaskDraftState } from "@/ui/hooks/useTaskDraft";
import type { PanelView } from "@/ui/components/NavBar";
import type { PanelSurface } from "@/ui/components/panel-layout";
import type { PanelAnnouncer } from "@/ui/components/usePanelAnnouncer";

interface UndoAction {
  kind: "done" | "deleted";
  task: Task;
  edit: TaskDraft | null;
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
  taskDraft: TaskDraftState;
}

function undoCommand({ kind, task }: UndoAction): Command {
  return kind === "done"
    ? { type: "task/reopen", taskId: task.id }
    : { type: "task/save", task };
}

const editOf = (task: Task, { draft }: TaskDraftState) =>
  draft?.id === task.id ? draft : null;

function focusView({ activeView, announcer, idle }: ToastDeps) {
  if (activeView === "now")
    announcer.requestFocus(idle ? "start-timer" : "timer");
  else document.getElementById(`plover-tab-${activeView}`)?.focus();
}

export function usePanelToast(deps: ToastDeps) {
  const { surface, idle, run, announcer, setView, taskDraft } = deps;
  const [toast, setToast] = useState<ToastState | null>(null);
  const sequence = useRef(0);

  function show(message: string, undo: UndoAction) {
    setToast({ id: ++sequence.current, message, undo });
    announcer.say(message);
  }

  function dismiss(hadFocus: boolean) {
    setToast(null);
    if (!hadFocus) return;
    focusView(deps);
  }

  async function undo(action: UndoAction) {
    if (!(await run(undoCommand(action)))) return;
    setToast(null);
    if (action.edit && canStartEdit(taskDraft.draft))
      taskDraft.change(action.edit);
    const message = `Restored “${action.task.title}”.`;
    if (surface === "popup") {
      setView("tasks");
      announcer.announce(message, `resume-${action.task.id}`);
    } else {
      announcer.announce(message, idle ? "start-timer" : "timer");
    }
  }

  async function markDone(task: Task) {
    const edit = editOf(task, taskDraft);
    if (!(await run({ type: "task/markDone", taskId: task.id }))) return;
    show(`Done: “${task.title}”`, { kind: "done", task, edit });
    window.scrollTo(0, 0);
  }

  async function deleteTask(task: Task) {
    const edit = editOf(task, taskDraft);
    if (!(await run({ type: "task/delete", taskId: task.id }))) return;
    show(`Deleted “${task.title}”`, { kind: "deleted", task, edit });
  }

  return { toast, dismiss, undo, markDone, deleteTask };
}
