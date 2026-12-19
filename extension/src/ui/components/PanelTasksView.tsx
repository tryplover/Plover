import { sortSavedTasks } from "@/features/tasks/parking";
import type { Task } from "@/shared/types";
import { Buddy } from "@/ui/components/Buddy";
import { EmptyState } from "@/ui/components/EmptyState";
import type { PanelContext } from "@/ui/components/panel-layout";
import { SavedTasks } from "@/ui/components/SavedTasks";

interface TasksViewProps {
  ctx: PanelContext;
  markDone: (task: Task) => void;
  deleteTask: (task: Task) => void;
  onAddTask: () => void;
  onResumed: () => void;
}

function NoSavedTasks({
  idle,
  onAddTask,
}: {
  idle: boolean;
  onAddTask: () => void;
}) {
  return (
    <div className="plover-card">
      <EmptyState
        buddy={
          <div className="plover-buddy-small">
            <Buddy state="idle" />
          </div>
        }
        message="No saved tasks yet."
        action={
          idle ? (
            <button
              type="button"
              className="plover-btn-secondary"
              onClick={onAddTask}
            >
              Add a task
            </button>
          ) : undefined
        }
      />
    </div>
  );
}

export function TasksView(props: TasksViewProps) {
  const { ctx, markDone, deleteTask, onAddTask, onResumed } = props;
  const { local, now, workMinutes, facts } = ctx;
  const { open } = sortSavedTasks(local.tasks, local.activeTaskId);
  if (open.length === 0)
    return <NoSavedTasks idle={facts.idle} onAddTask={onAddTask} />;
  return (
    <SavedTasks
      tasks={local.tasks}
      activeTaskId={local.activeTaskId}
      events={local.calendar.events}
      workMinutes={workMinutes}
      now={now}
      onMarkDone={markDone}
      onDelete={deleteTask}
      onResumed={onResumed}
    />
  );
}
