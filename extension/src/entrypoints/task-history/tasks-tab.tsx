import { useEffect, useRef, useState } from "react";
import {
  formatDuration,
  groupDoneByDay,
  lastWorkedLabel,
  taskStats,
} from "@/features/tasks/history";
import { plural } from "@/features/tasks/parking";
import { inProgressTasks, vaultSearch } from "@/features/tasks/search";
import { sendCommand } from "@/shared/messages";
import type { Session, Task } from "@/shared/types";
import { Icon } from "@/ui/components/Icon";
import { Progress } from "@/ui/components/Progress";

const UNDO_MS = 5000;

function StepsList({ task }: { task: Task }) {
  return (
    <ul className="history-steps" id={`history-steps-${task.id}`}>
      {task.steps.map((s) => (
        <li
          key={s.id}
          className={`history-step${s.done ? " history-step-done" : ""}`}
        >
          <span className="history-step-mark" aria-hidden="true">
            {s.done ? "✓" : "○"}
          </span>
          <span className="history-step-text">{s.title}</span>
        </li>
      ))}
    </ul>
  );
}

function StepsToggle({
  task,
  open,
  onToggle,
}: {
  task: Task;
  open: boolean;
  onToggle: () => void;
}) {
  if (task.steps.length === 0) return null;
  return (
    <button
      type="button"
      className="plover-btn-secondary"
      aria-label={`Steps for ${task.title}`}
      aria-expanded={open}
      aria-controls={`history-steps-${task.id}`}
      onClick={onToggle}
    >
      Steps
      <Icon name={open ? "chevron-up" : "chevron-down"} />
    </button>
  );
}

function TaskCard({
  task,
  blocks,
  focusMs,
  showDate,
  onReopen,
  onDelete,
}: {
  task: Task;
  blocks: number;
  focusMs: number;
  showDate: boolean;
  onReopen: () => void;
  onDelete: () => void;
}) {
  const [open, setOpen] = useState(false);
  const stepsDone = task.steps.filter((s) => s.done).length;
  const time = new Date(task.doneAt ?? 0).toLocaleString([], {
    ...(showDate && { month: "short", day: "numeric" }),
    hour: "numeric",
    minute: "2-digit",
  });
  const meta = [
    ...(task.steps.length > 0
      ? [`${stepsDone} of ${plural(task.steps.length, "step")}`]
      : []),
    plural(blocks, "block"),
    formatDuration(focusMs),
    time,
  ].join(" · ");
  return (
    <li className="history-row">
      <p className="history-title">{task.title}</p>
      <p className="history-meta">{meta}</p>
      {open && <StepsList task={task} />}
      <div className="history-actions plover-card-actions">
        <StepsToggle task={task} open={open} onToggle={() => setOpen(!open)} />
        <button
          type="button"
          className="plover-btn-secondary"
          aria-label={`Reopen ${task.title}`}
          onClick={onReopen}
        >
          Reopen
        </button>
        <button
          type="button"
          className="plover-btn-danger"
          aria-label={`Delete ${task.title}`}
          onClick={onDelete}
        >
          Delete
        </button>
      </div>
    </li>
  );
}

function InProgressCard({
  task,
  blocks,
  focusMs,
  now,
}: {
  task: Task;
  blocks: number;
  focusMs: number;
  now: number;
}) {
  const [open, setOpen] = useState(false);
  const stepsDone = task.steps.filter((s) => s.done).length;
  const meta = [
    ...(task.steps.length > 0
      ? [`${stepsDone} of ${plural(task.steps.length, "step")}`]
      : []),
    plural(blocks, "block"),
    `${formatDuration(focusMs)} so far`,
    `last worked ${lastWorkedLabel(task.lastActiveAt ?? task.createdAt, now)}`,
  ].join(" · ");
  return (
    <li className="history-row">
      <p className="history-title">{task.title}</p>
      <p className="history-meta">{meta}</p>
      {task.steps.length > 0 && (
        <Progress
          value={stepsDone}
          max={task.steps.length}
          label={`Progress on ${task.title}`}
          valueText={`${stepsDone} of ${task.steps.length} steps done`}
        />
      )}
      {open && <StepsList task={task} />}
      {task.steps.length > 0 && (
        <div className="history-actions plover-card-actions">
          <StepsToggle
            task={task}
            open={open}
            onToggle={() => setOpen(!open)}
          />
        </div>
      )}
    </li>
  );
}

export function TasksTab({
  tasks,
  sessions,
  now,
}: {
  tasks: Task[];
  sessions: Session[];
  now: number;
}) {
  const [deleted, setDeleted] = useState<Task | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (undoTimer.current) clearTimeout(undoTimer.current);
    },
    [],
  );

  const searching = query.trim() !== "";
  const groups = groupDoneByDay(tasks, now);
  const matches = vaultSearch(tasks, query).sort(
    (a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0),
  );

  const inProgress = inProgressTasks(tasks, query);

  function startDelete(task: Task) {
    if (undoTimer.current) clearTimeout(undoTimer.current);
    setNotice(null);
    setDeleted(task);
    void sendCommand({ type: "task/delete", taskId: task.id });
    undoTimer.current = setTimeout(() => {
      undoTimer.current = null;
      setDeleted(null);
    }, UNDO_MS);
  }

  function undoDelete() {
    if (undoTimer.current) clearTimeout(undoTimer.current);
    undoTimer.current = null;
    if (deleted) void sendCommand({ type: "task/save", task: deleted });
    setDeleted(null);
  }

  function reopen(task: Task) {
    setDeleted(null);
    void sendCommand({ type: "task/reopen", taskId: task.id }).then(() =>
      setNotice("Moved back to Your tasks."),
    );
  }

  function card(task: Task) {
    const stats = taskStats(task, sessions);
    return (
      <TaskCard
        key={task.id}
        task={task}
        blocks={stats.blocks}
        focusMs={stats.focusMs}
        showDate={searching}
        onReopen={() => reopen(task)}
        onDelete={() => startDelete(task)}
      />
    );
  }

  return (
    <>
      <input
        type="text"
        className="history-search"
        placeholder="Search tasks"
        aria-label="Search tasks"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {deleted && (
        <div className="history-status plover-card" role="status">
          <span>Deleted “{deleted.title}”</span>
          <button
            type="button"
            className="plover-btn-secondary"
            autoFocus
            onClick={undoDelete}
          >
            Undo
          </button>
        </div>
      )}
      {notice && (
        <p className="history-status plover-card" role="status">
          {notice}
        </p>
      )}
      {inProgress.length > 0 && (
        <section className="plover-card" aria-labelledby="history-in-progress">
          <h2 className="plover-card-title" id="history-in-progress">
            In progress
          </h2>
          <ul className="history-list">
            {inProgress.map((task) => {
              const stats = taskStats(task, sessions);
              return (
                <InProgressCard
                  key={task.id}
                  task={task}
                  blocks={stats.blocks}
                  focusMs={stats.focusMs}
                  now={now}
                />
              );
            })}
          </ul>
        </section>
      )}
      {groups.length === 0 && !deleted && (
        <div className="plover-card">
          <p className="history-empty">Tasks you finish show up here.</p>
        </div>
      )}
      {searching && groups.length > 0 && matches.length === 0 && (
        <div className="plover-card">
          <p className="history-empty">No finished tasks match.</p>
        </div>
      )}
      {searching
        ? matches.length > 0 && (
            <section className="plover-card">
              <ul className="history-list">{matches.map(card)}</ul>
            </section>
          )
        : groups.map((group) => (
            <section key={group.label} className="plover-card">
              <h2 className="plover-card-title">{group.label}</h2>
              <ul className="history-list">{group.tasks.map(card)}</ul>
            </section>
          ))}
    </>
  );
}
