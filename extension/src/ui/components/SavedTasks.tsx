import { EDIT_BLOCKED_REASON } from "@/features/tasks/draft";
import { useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { conflictDuring } from "@/features/calendar/events";
import { formatClock } from "@/features/timer/clock";
import { resumeMs, sortSavedTasks } from "@/features/tasks/parking";
import type { CalendarEvent, Task } from "@/shared/types";
import { ConflictOffer } from "@/ui/components/CalendarNext";
import { Icon } from "@/ui/components/Icon";
import { useCommand } from "@/ui/hooks/useCommand";
import { useScrollEdges } from "@/ui/hooks/useScrollEdges";

interface PendingConflict {
  task: Task;
  event: CalendarEvent;
  justFive: boolean;
}

const RING_R = 15;
const RING_C = 2 * Math.PI * RING_R;

function StepRing({ done, total }: { done: number; total: number }) {
  return (
    <svg
      className="plover-saved-ring"
      viewBox="0 0 38 38"
      role="img"
      aria-label={`${done} of ${total} steps done`}
    >
      <circle className="track" cx="19" cy="19" r={RING_R} />
      {done > 0 && (
        <circle
          className="fill"
          cx="19"
          cy="19"
          r={RING_R}
          strokeDasharray={`${(done / total) * RING_C} ${RING_C}`}
          transform="rotate(-90 19 19)"
        />
      )}
      <text x="19" y="23" textAnchor="middle" aria-hidden="true">
        {done}/{total}
      </text>
    </svg>
  );
}

function SavedTaskText({ task }: { task: Task }) {
  const next = task.steps.find((step) => !step.done);
  const stepsDone = task.steps.filter((step) => step.done).length;
  return (
    <div className="plover-saved-text">
      {task.steps.length > 0 && (
        <StepRing done={stepsDone} total={task.steps.length} />
      )}
      <div className="plover-saved-words">
        <p className="plover-saved-title" title={task.title}>
          {task.title}
        </p>
        {task.steps.length > 0 && (
          <p className="plover-saved-next">
            {next ? (
              <>
                <span>Next:</span> {next.title}
              </>
            ) : (
              "All steps done"
            )}
          </p>
        )}
      </div>
    </div>
  );
}

function blockLabel(task: Task, workMinutes: number): string {
  if (!task.parked) return `${workMinutes} min block`;
  return `${formatClock(Math.ceil(task.parked.remainingMs / 1000))} left`;
}

function MenuTrigger({
  task,
  menuOpen,
  triggerRefs,
  onClick,
}: {
  task: Task;
  menuOpen: boolean;
  triggerRefs: { current: Map<string, HTMLButtonElement> };
  onClick: () => void;
}) {
  return (
    <button
      ref={(el) => {
        if (el) triggerRefs.current.set(task.id, el);
        else triggerRefs.current.delete(task.id);
      }}
      type="button"
      className="plover-btn-icon"
      aria-label={`More actions for ${task.title}`}
      aria-expanded={menuOpen}
      aria-controls={`plover-saved-menu-${task.id}`}
      onClick={onClick}
    >
      <Icon name="more" />
    </button>
  );
}

function StartButton({ task, onClick }: { task: Task; onClick: () => void }) {
  const action = task.parked ? "Resume" : "Start";
  return (
    <button
      type="button"
      className="plover-btn-compact"
      aria-label={`${action} ${task.title}`}
      data-focus-target={`resume-${task.id}`}
      onClick={onClick}
    >
      {action}
    </button>
  );
}

function SavedTaskSide({
  task,
  workMinutes,
  menuOpen,
  triggerRefs,
  onStart,
  onToggleMenu,
}: {
  task: Task;
  workMinutes: number;
  menuOpen: boolean;
  triggerRefs: { current: Map<string, HTMLButtonElement> };
  onStart: () => void;
  onToggleMenu: () => void;
}) {
  return (
    <div className="plover-saved-side">
      <p className="plover-saved-time">{blockLabel(task, workMinutes)}</p>
      <div className="plover-row">
        <StartButton task={task} onClick={onStart} />
        <MenuTrigger
          task={task}
          menuOpen={menuOpen}
          triggerRefs={triggerRefs}
          onClick={onToggleMenu}
        />
      </div>
    </div>
  );
}

interface MenuItem {
  label: string;
  className?: string;
  disabledReason?: string;
  onSelect: () => void;
}

function SavedTaskMenu({
  taskId,
  onClose,
  items,
}: {
  taskId: string;
  onClose: () => void;
  items: MenuItem[];
}) {
  return (
    <div
      id={`plover-saved-menu-${taskId}`}
      className="plover-row plover-saved-menu"
    >
      {items.map((item) => (
        <button
          key={item.label}
          type="button"
          className={item.className}
          disabled={item.disabledReason !== undefined}
          title={item.disabledReason}
          onClick={() => {
            onClose();
            item.onSelect();
          }}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

function TaskConflict({
  conflict,
  now,
  resume,
}: {
  conflict: PendingConflict;
  now: number;
  resume: (task: Task, endBy?: number, justFive?: boolean) => void;
}) {
  const { task, event, justFive } = conflict;
  return (
    <ConflictOffer
      event={event}
      now={now}
      onShorten={(endBy) => resume(task, endBy, justFive)}
      onAnyway={() => resume(task, undefined, justFive)}
    />
  );
}

interface SavedTaskRowProps {
  task: Task;
  workMinutes: number;
  now: number;
  menuOpen: boolean;
  conflict: PendingConflict | null;
  triggerRefs: { current: Map<string, HTMLButtonElement> };
  setMenuId: (id: string | null) => void;
  tryResume: (task: Task, justFive?: boolean) => void;
  resume: (task: Task, endBy?: number, justFive?: boolean) => void;
  canEdit: boolean;
  onEdit: (task: Task) => void;
  onMarkDone: (task: Task) => void;
  onDelete: (task: Task) => void;
}

function menuItems(task: Task, props: SavedTaskRowProps): MenuItem[] {
  return [
    {
      label: "Edit",
      disabledReason: props.canEdit ? undefined : EDIT_BLOCKED_REASON,
      onSelect: () => props.onEdit(task),
    },
    { label: "Just 5 min", onSelect: () => props.tryResume(task, true) },
    { label: "Mark done", onSelect: () => props.onMarkDone(task) },
    {
      label: "Delete",
      className: "plover-btn-danger",
      onSelect: () => props.onDelete(task),
    },
  ];
}

function SavedTaskRow(props: SavedTaskRowProps) {
  const { task, menuOpen, conflict, setMenuId, tryResume } = props;
  const closeOnEscape = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Escape" || !menuOpen) return;
    event.stopPropagation();
    setMenuId(null);
    props.triggerRefs.current.get(task.id)?.focus();
  };
  return (
    <div className="plover-saved-task" onKeyDown={closeOnEscape}>
      <div className="plover-saved-row">
        <SavedTaskText task={task} />
        <SavedTaskSide
          task={task}
          workMinutes={props.workMinutes}
          menuOpen={menuOpen}
          triggerRefs={props.triggerRefs}
          onStart={() => tryResume(task)}
          onToggleMenu={() => setMenuId(menuOpen ? null : task.id)}
        />
      </div>
      {menuOpen && (
        <SavedTaskMenu
          taskId={task.id}
          onClose={() => setMenuId(null)}
          items={menuItems(task, props)}
        />
      )}
      {conflict?.task.id === task.id && (
        <TaskConflict
          conflict={conflict}
          now={props.now}
          resume={props.resume}
        />
      )}
    </div>
  );
}

interface SavedTasksProps {
  tasks: Task[];
  activeTaskId: string | null;
  events: CalendarEvent[];
  workMinutes: number;
  now: number;
  canEdit: boolean;
  onEdit: (task: Task) => void;
  onMarkDone: (task: Task) => void;
  onDelete: (task: Task) => void;
  onResumed: () => void;
}

function useResume(props: SavedTasksProps) {
  const { events, workMinutes, now, onResumed } = props;
  const [conflict, setConflict] = useState<PendingConflict | null>(null);
  const { run, error } = useCommand();
  async function resume(task: Task, endBy?: number, justFive?: boolean) {
    setConflict(null);
    const resumed = await run({
      type: "task/resume",
      taskId: task.id,
      endBy,
      justFive,
    });
    if (resumed) onResumed();
  }
  function tryResume(task: Task, justFive = false) {
    const remaining = resumeMs(task, workMinutes, justFive);
    const event = conflictDuring(events, now, now + remaining);
    if (event) setConflict({ task, event, justFive });
    else void resume(task, undefined, justFive);
  }
  return { conflict, error, tryResume, resume };
}

interface SavedTaskListProps {
  open: Task[];
  props: SavedTasksProps;
  conflict: PendingConflict | null;
  tryResume: (task: Task, justFive?: boolean) => void;
  resume: (task: Task, endBy?: number, justFive?: boolean) => Promise<void>;
}

function SavedTaskList({
  open,
  props,
  conflict,
  tryResume,
  resume,
}: SavedTaskListProps) {
  const [menuId, setMenuId] = useState<string | null>(null);
  const triggerRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const { ref: listRef, className: edgeClass } = useScrollEdges<HTMLDivElement>(
    open.length,
  );
  return (
    <div
      ref={listRef}
      className={"plover-saved-list plover-scroll" + edgeClass}
    >
      {open.map((task) => (
        <SavedTaskRow
          key={task.id}
          task={task}
          workMinutes={props.workMinutes}
          now={props.now}
          menuOpen={menuId === task.id}
          conflict={conflict}
          triggerRefs={triggerRefs}
          setMenuId={setMenuId}
          tryResume={tryResume}
          resume={(...args) => void resume(...args)}
          canEdit={props.canEdit}
          onEdit={props.onEdit}
          onMarkDone={props.onMarkDone}
          onDelete={props.onDelete}
        />
      ))}
    </div>
  );
}

export function SavedTasks(props: SavedTasksProps) {
  const { conflict, error, tryResume, resume } = useResume(props);
  const { open } = sortSavedTasks(props.tasks, props.activeTaskId);
  return (
    <div className="plover-saved plover-card plover-card-fill">
      <h2 className="plover-card-title">
        Your tasks{open.length > 0 && ` · ${open.length}`}
      </h2>
      {error && (
        <p className="plover-saved-meta" role="alert">
          {error}
        </p>
      )}
      <SavedTaskList
        open={open}
        props={props}
        conflict={conflict}
        tryResume={tryResume}
        resume={resume}
      />
    </div>
  );
}
