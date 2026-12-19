import { useRef, useState } from "react";
import { conflictDuring } from "@/features/calendar/events";
import { sortSavedTasks } from "@/features/tasks/parking";
import { sendCommand } from "@/shared/messages";
import type { CalendarEvent, Task } from "@/shared/types";
import { ConflictOffer } from "@/ui/components/CalendarNext";
import { Icon } from "@/ui/components/Icon";
import { useScrollEdges } from "@/ui/hooks/useScrollEdges";
import { formatClock } from "@/ui/components/TimerControls";

export function SavedTasks({
  tasks,
  activeTaskId,
  events,
  workMinutes,
  now,
  onMarkDone,
  onDelete,
  onResumed,
}: {
  tasks: Task[];
  activeTaskId: string | null;
  events: CalendarEvent[];
  workMinutes: number;
  now: number;
  onMarkDone: (task: Task) => void;
  onDelete: (task: Task) => void;
  onResumed: () => void;
}) {
  const [menuId, setMenuId] = useState<string | null>(null);
  const triggerRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const [conflict, setConflict] = useState<{
    task: Task;
    event: CalendarEvent;
    justFive: boolean;
  } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const { open } = sortSavedTasks(tasks, activeTaskId);
  const { ref: listRef, className: edgeClass } = useScrollEdges<HTMLDivElement>(
    open.length,
  );

  function resume(task: Task, endBy?: number, justFive?: boolean) {
    setConflict(null);
    setNotice(null);
    void sendCommand({
      type: "task/resume",
      taskId: task.id,
      endBy,
      justFive,
    }).then((res) => {
      if (res.ok) onResumed();
      else setNotice(res.error);
    });
  }

  function tryResume(task: Task, justFive = false) {
    const remaining = task.parked?.remainingMs ?? workMinutes * 60_000;
    const event = conflictDuring(events, now, now + remaining);
    if (event) setConflict({ task, event, justFive });
    else resume(task, undefined, justFive);
  }

  return (
    <div className="plover-saved plover-card plover-card-fill">
      <h2 className="plover-card-title">
        Your tasks{open.length > 0 && ` · ${open.length}`}
      </h2>
      {notice && <p className="plover-saved-meta">{notice}</p>}
      <div
        ref={listRef}
        className={"plover-saved-list plover-scroll" + edgeClass}
      >
        {open.map((task) => {
          const stepsDone = task.steps.filter((s) => s.done).length;
          const action = task.parked ? "Resume" : "Start";
          const next = task.steps.find((s) => !s.done);
          return (
            <div
              key={task.id}
              className="plover-saved-task"
              onKeyDown={(e) => {
                if (e.key !== "Escape" || menuId !== task.id) return;
                e.stopPropagation();
                setMenuId(null);
                triggerRefs.current.get(task.id)?.focus();
              }}
            >
              <div className="plover-saved-row">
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
                <div className="plover-saved-side">
                  <p className="plover-saved-time">
                    {task.parked
                      ? `${formatClock(Math.ceil(task.parked.remainingMs / 1000))} left`
                      : `${workMinutes} min block`}
                  </p>
                  <div className="plover-row">
                    <button
                      type="button"
                      className="plover-btn-compact"
                      aria-label={`${action} ${task.title}`}
                      data-focus-target={`resume-${task.id}`}
                      onClick={() => tryResume(task)}
                    >
                      {action}
                    </button>
                    <button
                      ref={(el) => {
                        if (el) triggerRefs.current.set(task.id, el);
                        else triggerRefs.current.delete(task.id);
                      }}
                      type="button"
                      className="plover-btn-icon"
                      aria-label={`More actions for ${task.title}`}
                      aria-expanded={menuId === task.id}
                      aria-controls={`plover-saved-menu-${task.id}`}
                      onClick={() =>
                        setMenuId(menuId === task.id ? null : task.id)
                      }
                    >
                      <Icon name="more" />
                    </button>
                  </div>
                </div>
              </div>
              {menuId === task.id && (
                <div
                  id={`plover-saved-menu-${task.id}`}
                  className="plover-row plover-saved-menu"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setMenuId(null);
                      tryResume(task, true);
                    }}
                  >
                    Just 5 min
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuId(null);
                      onMarkDone(task);
                    }}
                  >
                    Mark done
                  </button>
                  <button
                    type="button"
                    className="plover-btn-danger"
                    onClick={() => {
                      setMenuId(null);
                      onDelete(task);
                    }}
                  >
                    Delete
                  </button>
                </div>
              )}
              {conflict?.task.id === task.id && (
                <ConflictOffer
                  event={conflict.event}
                  now={now}
                  onShorten={(endBy) => resume(task, endBy, conflict.justFive)}
                  onAnyway={() => resume(task, undefined, conflict.justFive)}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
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
