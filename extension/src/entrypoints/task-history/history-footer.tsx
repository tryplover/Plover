import { useEffect, useRef, useState, type RefObject } from "react";
import { toCsv } from "@/features/stats/export-csv";
import { plural } from "@/features/tasks/parking";
import type { Session, Task } from "@/shared/types";
import { useCommand } from "@/ui/hooks/useCommand";
import { download } from "./download";

function ClearButtons({
  cancelRef,
  onClear,
  onClose,
}: {
  cancelRef: RefObject<HTMLButtonElement | null>;
  onClear: () => void;
  onClose: () => void;
}) {
  return (
    <div className="history-actions plover-card-actions">
      <button type="button" className="plover-btn-danger" onClick={onClear}>
        Clear
      </button>
      <button
        ref={cancelRef}
        type="button"
        className="plover-btn-secondary"
        onClick={onClose}
      >
        Cancel
      </button>
    </div>
  );
}

function AlsoClearStats({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="history-check">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      Also clear focus stats
    </label>
  );
}

function ClearConfirm({
  doneCount,
  cancelRef,
  onClear,
  onClose,
}: {
  doneCount: number;
  cancelRef: RefObject<HTMLButtonElement | null>;
  onClear: (alsoStats: boolean) => void;
  onClose: () => void;
}) {
  const [alsoStats, setAlsoStats] = useState(false);
  const hasDone = doneCount > 0;

  return (
    <div
      className="history-clear-confirm plover-card"
      role="group"
      aria-label="Confirm clear history"
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        onClose();
      }}
    >
      <p>
        {hasDone
          ? `Delete all ${plural(doneCount, "finished task")}? This can't be undone.`
          : "Clear your focus history? This can't be undone."}
      </p>
      {hasDone && (
        <AlsoClearStats checked={alsoStats} onChange={setAlsoStats} />
      )}
      <ClearButtons
        cancelRef={cancelRef}
        onClear={() => onClear(alsoStats)}
        onClose={onClose}
      />
    </div>
  );
}

function useConfirmFocus(confirming: boolean) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const wasConfirming = useRef(false);

  useEffect(() => {
    if (confirming) {
      wasConfirming.current = true;
      cancelRef.current?.focus();
    } else if (wasConfirming.current) {
      wasConfirming.current = false;
      triggerRef.current?.focus();
    }
  }, [confirming]);

  return { triggerRef, cancelRef };
}

function useClearHistory(doneCount: number, onStart: () => void) {
  const { run, error } = useCommand();

  async function clear(alsoStats: boolean) {
    onStart();
    const hasDone = doneCount > 0;
    if (hasDone && !(await run({ type: "task/clearDone" }))) return;
    if (!hasDone || alsoStats) await run({ type: "stats/clear" });
  }

  return { clear, error };
}

function ClearTrigger({
  triggerRef,
  onClick,
}: {
  triggerRef: RefObject<HTMLButtonElement | null>;
  onClick: () => void;
}) {
  return (
    <button
      ref={triggerRef}
      type="button"
      className="plover-btn-danger"
      onClick={onClick}
    >
      Clear history
    </button>
  );
}

function fileStamp(): string {
  return new Date().toLocaleDateString("en-CA");
}

function exportJson(tasks: Task[], sessions: Session[]): string {
  const exportedAt = new Date().toISOString();
  return JSON.stringify({ exportedAt, tasks, sessions }, null, 2);
}

function ExportButtons({
  tasks,
  sessions,
}: {
  tasks: Task[];
  sessions: Session[];
}) {
  if (sessions.length === 0 && tasks.length === 0) return null;
  return (
    <>
      <button
        type="button"
        className="plover-btn-secondary"
        onClick={() =>
          download(
            `plover-sessions-${fileStamp()}.csv`,
            "text/csv",
            toCsv(sessions),
          )
        }
      >
        Download CSV
      </button>
      <button
        type="button"
        className="plover-btn-secondary"
        onClick={() =>
          download(
            `plover-sessions-${fileStamp()}.json`,
            "application/json",
            exportJson(tasks, sessions),
          )
        }
      >
        Download JSON
      </button>
    </>
  );
}

export function HistoryFooter({
  tasks,
  sessions,
}: {
  tasks: Task[];
  sessions: Session[];
}) {
  const [confirmClear, setConfirmClear] = useState(false);
  const { triggerRef, cancelRef } = useConfirmFocus(confirmClear);
  const doneCount = tasks.filter((task) => task.doneAt !== null).length;
  const canClear = doneCount > 0 || sessions.length > 0;
  const { clear, error } = useClearHistory(doneCount, () =>
    setConfirmClear(false),
  );

  return (
    <footer className="history-footer">
      <div className="history-actions plover-card-actions">
        <ExportButtons tasks={tasks} sessions={sessions} />
        {canClear && !confirmClear && (
          <ClearTrigger
            triggerRef={triggerRef}
            onClick={() => setConfirmClear(true)}
          />
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      {confirmClear && canClear && (
        <ClearConfirm
          doneCount={doneCount}
          cancelRef={cancelRef}
          onClear={(alsoStats) => void clear(alsoStats)}
          onClose={() => setConfirmClear(false)}
        />
      )}
    </footer>
  );
}
