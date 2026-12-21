import { useEffect, useRef, useState } from "react";
import { conflictDuring } from "@/features/calendar/events";
import type { CalendarEvent, Task } from "@/shared/types";
import { ConflictOffer } from "@/ui/components/CalendarNext";
import { Icon } from "@/ui/components/Icon";
import type { PanelContext } from "@/ui/components/panel-layout";
import { WorkLength } from "@/ui/components/WorkLength";
import { useCommand } from "@/ui/hooks/useCommand";
import "./TimerStartCard.css";

export function TimerStartCard({
  ctx,
  autoFocus,
}: {
  ctx: PanelContext;
  autoFocus: boolean;
}) {
  const { local, settings, workMinutes, now, facts } = ctx;
  const start = useTimerStart(ctx);
  const startRef = useFocusWhenNothingIs(autoFocus);
  return (
    <div className="plover-card plover-timer-start">
      {facts.activeTask && (
        <WorkingOn task={facts.activeTask} onClear={start.clearTask} />
      )}
      <strong className="plover-clock">{`${workMinutes}:00`}</strong>
      <WorkLength plan={local.plan.plan} workMinutes={settings.workMinutes} />
      {start.conflict && (
        <ConflictOffer
          event={start.conflict}
          now={now}
          onShorten={(endBy) => void start.begin({ endBy, checked: true })}
          onAnyway={() => void start.begin({ checked: true })}
        />
      )}
      <button
        ref={startRef}
        type="button"
        className="plover-btn-brand"
        data-focus-target="start-timer"
        disabled={start.busy}
        onClick={() => void start.begin()}
      >
        Start timer
      </button>
      {start.error && <p role="alert">{start.error}</p>}
    </div>
  );
}

function WorkingOn({ task, onClear }: { task: Task; onClear: () => void }) {
  return (
    <div className="plover-working-on">
      <p className="plover-eyebrow" title={task.title}>
        Working on: {task.title}
      </p>
      <button
        type="button"
        className="plover-btn-icon is-small"
        aria-label={`Clear task: ${task.title}`}
        title="Clear task"
        onClick={onClear}
      >
        <Icon name="close" size={18} />
      </button>
    </div>
  );
}

interface BeginOptions {
  endBy?: number;
  checked?: boolean;
}

function useTimerStart({ local, workMinutes, now }: PanelContext) {
  const { run, error } = useCommand();
  const [busy, setBusy] = useState(false);
  const [found, setFound] = useState<{
    event: CalendarEvent;
    minutes: number;
  } | null>(null);
  const conflict = found?.minutes === workMinutes ? found.event : null;

  async function begin({ endBy, checked = false }: BeginOptions = {}) {
    if (busy) return;
    const clash = checked
      ? null
      : conflictDuring(local.calendar.events, now, now + workMinutes * 60_000);
    setFound(clash && { event: clash, minutes: workMinutes });
    if (clash) return;
    setBusy(true);
    await run({ type: "timer/start", endBy });
    setBusy(false);
  }

  function clearTask() {
    void run({ type: "task/setActive", taskId: null });
  }

  return { busy, error, conflict, begin, clearTask };
}

function useFocusWhenNothingIs(autoFocus: boolean) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!autoFocus) return;
    const active = document.activeElement;
    if (!active || active === document.body) ref.current?.focus();
  }, [autoFocus]);
  return ref;
}
