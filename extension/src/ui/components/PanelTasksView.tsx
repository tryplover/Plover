import {
  draftFromStarter,
  draftFromTask,
  EMPTY_DRAFT,
  isBlankDraft,
  type TaskDraft,
} from "@/features/tasks/draft";
import { sortSavedTasks } from "@/features/tasks/parking";
import type { Task } from "@/shared/types";
import { AddTaskButton } from "@/ui/components/AddTaskButton";
import { NoSavedTasks } from "@/ui/components/NoSavedTasks";
import type { PanelContext } from "@/ui/components/panel-layout";
import { SavedTasks } from "@/ui/components/SavedTasks";
import { TaskBreakdown } from "@/ui/components/TaskBreakdown";
import { useTaskForm } from "@/ui/components/useTaskForm";

interface TasksViewProps {
  ctx: PanelContext;
  markDone: (task: Task) => void;
  deleteTask: (task: Task) => void;
  onStarted: () => void;
}

export function TasksView(props: TasksViewProps) {
  const { ctx, onStarted } = props;
  const { draft } = ctx.taskDraft;
  const form = useTaskForm(ctx);
  function finishEdit({ taskId, title }: TaskDraft) {
    form.end();
    ctx.announcer.announce(`Saved “${title.trim()}”.`, `resume-${taskId}`);
  }
  return (
    <>
      {draft && (
        <TaskBreakdown
          {...form.props}
          key={draft.taskId}
          draft={draft}
          onStarted={() => {
            form.end();
            onStarted();
          }}
          onEdited={finishEdit}
        />
      )}
      <TaskList {...props} openForm={form.open} />
    </>
  );
}

function TaskList({
  ctx,
  markDone,
  deleteTask,
  onStarted,
  openForm,
}: TasksViewProps & { openForm: (draft: TaskDraft) => void }) {
  const { local, now, workMinutes } = ctx;
  const { draft } = ctx.taskDraft;
  if (sortSavedTasks(local.tasks, local.activeTaskId).open.length === 0)
    return draft ? null : (
      <NoSavedTasks
        hasFinished={local.tasks.some((task) => task.doneAt !== null)}
        onAdd={(starter) =>
          openForm(starter ? draftFromStarter(starter) : EMPTY_DRAFT)
        }
      />
    );
  return (
    <>
      {!draft && <AddTaskButton onClick={() => openForm(EMPTY_DRAFT)} />}
      <SavedTasks
        tasks={local.tasks}
        activeTaskId={local.activeTaskId}
        events={local.calendar.events}
        workMinutes={workMinutes}
        now={now}
        canEdit={!draft || isBlankDraft(draft)}
        onEdit={(task) => openForm(draftFromTask(task))}
        onMarkDone={markDone}
        onDelete={deleteTask}
        onResumed={onStarted}
      />
    </>
  );
}
