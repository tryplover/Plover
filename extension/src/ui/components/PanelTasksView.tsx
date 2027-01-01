import { useState } from "react";
import { sortSavedTasks } from "@/features/tasks/parking";
import type { TaskStarter } from "@/features/tasks/starters";
import type { Task } from "@/shared/types";
import { AddTaskButton } from "@/ui/components/AddTaskButton";
import { NoSavedTasks } from "@/ui/components/NoSavedTasks";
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
  const [starter, setStarter] = useState<TaskStarter>();
  const { open } = sortSavedTasks(local.tasks, local.activeTaskId);
  const canAdd = ctx.facts.idle && !local.stopwatch;
  const formOpen = canAdd && adding;
  if (!canAdd && adding) setAdding(false);
  function close() {
    setAdding(false);
    ctx.announcer.requestFocus("add-task");
  }
  const openForm = canAdd
    ? (picked?: TaskStarter) => {
        setStarter(picked);
        setAdding(true);
      }
    : undefined;
  return (
    <>
      {formOpen && (
        <TaskBreakdown
          starter={starter}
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
  onAddTask?: (starter?: TaskStarter) => void;
}) {
  const { local, now, workMinutes } = ctx;
  if (!hasTasks)
    return formOpen ? null : (
      <NoSavedTasks
        hasFinished={local.tasks.some((task) => task.doneAt !== null)}
        onAdd={onAddTask}
      />
    );
  return (
    <>
      {onAddTask && !formOpen && <AddTaskButton onClick={() => onAddTask()} />}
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
