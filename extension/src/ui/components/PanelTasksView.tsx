import { useState } from "react";
import { sortSavedTasks } from "@/features/tasks/parking";
import type { Task } from "@/shared/types";
import { AddTaskButton } from "@/ui/components/AddTaskButton";
import { Buddy } from "@/ui/components/Buddy";
import { EmptyState } from "@/ui/components/EmptyState";
import type { PanelContext } from "@/ui/components/panel-layout";
import { SavedTasks } from "@/ui/components/SavedTasks";
import { TaskBreakdown } from "@/ui/components/TaskBreakdown";

interface TasksViewProps {
  ctx: PanelContext;
  markDone: (task: Task) => void;
  deleteTask: (task: Task) => void;
  onStarted: () => void;
}

export function TasksView(props: TasksViewProps) {
  const { ctx, onStarted } = props;
  const { local, now, workMinutes } = ctx;
  const [adding, setAdding] = useState(false);
  const { open } = sortSavedTasks(local.tasks, local.activeTaskId);
  const canAdd = ctx.facts.idle && !local.stopwatch;
  const formOpen = canAdd && adding;
  if (!canAdd && adding) setAdding(false);
  function close() {
    setAdding(false);
    ctx.announcer.requestFocus("add-task");
  }
  const openForm = canAdd ? () => setAdding(true) : undefined;
  return (
    <>
      {formOpen && (
        <TaskBreakdown
          events={local.calendar.events}
          workMinutes={workMinutes}
          now={now}
          onStarted={onStarted}
          onClose={close}
        />
      )}
      <TaskList
        {...props}
        hasTasks={open.length > 0}
        formOpen={formOpen}
        onAddTask={openForm}
      />
    </>
  );
}

function TaskList({
  ctx,
  markDone,
  deleteTask,
  onStarted,
  hasTasks,
  formOpen,
  onAddTask,
}: TasksViewProps & {
  hasTasks: boolean;
  formOpen: boolean;
  onAddTask?: () => void;
}) {
  const { local, now, workMinutes } = ctx;
  if (!hasTasks)
    return formOpen ? null : <NoSavedTasks onAddTask={onAddTask} />;
  return (
    <>
      {onAddTask && !formOpen && <AddTaskButton onClick={onAddTask} />}
      <SavedTasks
        tasks={local.tasks}
        activeTaskId={local.activeTaskId}
        events={local.calendar.events}
        workMinutes={workMinutes}
        now={now}
        onMarkDone={markDone}
        onDelete={deleteTask}
        onResumed={onStarted}
      />
    </>
  );
}

function NoSavedTasks({ onAddTask }: { onAddTask?: () => void }) {
  return (
    <div className="plover-card plover-card-fill plover-empty-fill">
      <EmptyState
        buddy={
          <div className="plover-buddy-small">
            <Buddy state="idle" />
          </div>
        }
        message="Tasks you add or pause wait here."
        action={
          onAddTask && (
            <button
              type="button"
              className="plover-btn-brand"
              data-focus-target="add-task"
              onClick={onAddTask}
            >
              Add a task
            </button>
          )
        }
      />
    </div>
  );
}
