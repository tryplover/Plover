import { useState } from "react";
import { formatDuration, lastWorkedLabel } from "@/features/tasks/history";
import { plural } from "@/features/tasks/parking";
import type { Task } from "@/shared/types";
import { Icon } from "@/ui/components/Icon";
import { Progress } from "@/ui/components/Progress";

function stepsDoneCount(task: Task): number {
  return task.steps.filter((step) => step.done).length;
}

function stepsSummary(task: Task): string[] {
  if (task.steps.length === 0) return [];
  return [`${stepsDoneCount(task)} of ${plural(task.steps.length, "step")}`];
}

function doneTime(task: Task, showDate: boolean): string {
  return new Date(task.doneAt ?? 0).toLocaleString([], {
    ...(showDate && { month: "short", day: "numeric" }),
    hour: "numeric",
    minute: "2-digit",
  });
}

function inProgressMeta(
  task: Task,
  blocks: number,
  focusMs: number,
  now: number,
): string {
  return [
    ...stepsSummary(task),
    plural(blocks, "block"),
    `${formatDuration(focusMs)} so far`,
    `last worked ${lastWorkedLabel(task.lastActiveAt ?? task.createdAt, now)}`,
  ].join(" · ");
}

function StepsList({ task }: { task: Task }) {
  return (
    <ul className="history-steps" id={`history-steps-${task.id}`}>
      {task.steps.map((step) => (
        <li
          key={step.id}
          className={`history-step${step.done ? " history-step-done" : ""}`}
        >
          <span className="history-step-mark" aria-hidden="true">
            {step.done ? "✓" : "○"}
          </span>
          <span className="history-step-text">{step.title}</span>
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

function DoneActions({
  task,
  onReopen,
  onDelete,
}: {
  task: Task;
  onReopen: () => void;
  onDelete: () => void;
}) {
  return (
    <>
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
    </>
  );
}

export function TaskCard({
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
  const meta = [
    ...stepsSummary(task),
    plural(blocks, "block"),
    formatDuration(focusMs),
    doneTime(task, showDate),
  ].join(" · ");
  return (
    <li className="history-row">
      <p className="history-title">{task.title}</p>
      <p className="history-meta">{meta}</p>
      {open && <StepsList task={task} />}
      <div className="history-actions plover-card-actions">
        <StepsToggle task={task} open={open} onToggle={() => setOpen(!open)} />
        <DoneActions task={task} onReopen={onReopen} onDelete={onDelete} />
      </div>
    </li>
  );
}

export function InProgressCard({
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
  const stepsDone = stepsDoneCount(task);
  const hasSteps = task.steps.length > 0;
  const meta = inProgressMeta(task, blocks, focusMs, now);
  return (
    <li className="history-row">
      <p className="history-title">{task.title}</p>
      <p className="history-meta">{meta}</p>
      {hasSteps && (
        <Progress
          value={stepsDone}
          max={task.steps.length}
          label={`Progress on ${task.title}`}
          valueText={`${stepsDone} of ${task.steps.length} steps done`}
        />
      )}
      {open && <StepsList task={task} />}
      {hasSteps && (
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
