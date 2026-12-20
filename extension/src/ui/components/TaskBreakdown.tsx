import { useEffect, useRef, useState } from "react";
import type { FormEvent, RefObject } from "react";
import type { CalendarEvent } from "@/shared/types";
import { ConflictOffer } from "@/ui/components/CalendarNext";
import { DraftStepsForm } from "@/ui/components/DraftStepsForm";
import { useDraftSteps } from "@/ui/components/useDraftSteps";
import { useTaskStart } from "@/ui/components/useTaskStart";

function useTitleFocus(autoFocus: boolean) {
  const titleRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!autoFocus) return;
    const active = document.activeElement;
    if (!active || active === document.body) titleRef.current?.focus();
  }, [autoFocus]);
  return titleRef;
}

function TitleButtons({
  busy,
  onJustStart,
}: {
  busy: boolean;
  onJustStart: (justFive: boolean) => void;
}) {
  return (
    <>
      <div className="plover-row plover-row-even">
        <button type="submit" className="plover-btn-secondary" disabled={busy}>
          Add steps
        </button>
        <button
          type="button"
          className="plover-btn-compact"
          disabled={busy}
          onClick={() => onJustStart(false)}
        >
          Start timer
        </button>
      </div>
      <div className="plover-row plover-row-end">
        <button
          type="button"
          className="plover-btn-secondary"
          disabled={busy}
          onClick={() => onJustStart(true)}
        >
          Just 5 min
        </button>
      </div>
    </>
  );
}

function TitleForm({
  titleRef,
  title,
  showButtons,
  busy,
  onTitleChange,
  onAddSteps,
  onJustStart,
}: {
  titleRef: RefObject<HTMLInputElement | null>;
  title: string;
  showButtons: boolean;
  busy: boolean;
  onTitleChange: (title: string) => void;
  onAddSteps: () => void;
  onJustStart: (justFive: boolean) => void;
}) {
  function submit(event: FormEvent) {
    event.preventDefault();
    if (showButtons && !busy) onAddSteps();
  }
  return (
    <form onSubmit={submit}>
      <input
        ref={titleRef}
        id="plover-task-title"
        data-focus-target="task-input"
        type="text"
        placeholder="Write the intro for the essay"
        value={title}
        onChange={(event) => onTitleChange(event.target.value)}
      />
      {showButtons && <TitleButtons busy={busy} onJustStart={onJustStart} />}
    </form>
  );
}

interface TaskBreakdownProps {
  events: CalendarEvent[];
  workMinutes: number;
  now: number;
  autoFocus?: boolean;
}

function useTitleField(autoFocus: boolean) {
  const [title, setTitle] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const titleRef = useTitleFocus(autoFocus);
  return {
    title,
    notice,
    titleRef,
    clearNotice: () => setNotice(null),
    change(next: string) {
      setTitle(next);
      setNotice(null);
    },
    reset() {
      setTitle("");
      titleRef.current?.focus();
    },
    missing(): boolean {
      if (title.trim()) return false;
      setNotice("Type what you're working on first.");
      titleRef.current?.focus();
      return true;
    },
  };
}

function useBreakdown(props: TaskBreakdownProps) {
  const field = useTitleField(props.autoFocus ?? false);
  const draft = useDraftSteps();
  const task = useTaskStart({
    ...props,
    title: field.title,
    steps: draft.steps,
  });
  return {
    field,
    draft,
    task,
    canSubmit: !task.busy && field.title.trim() !== "",
    async addToList() {
      field.clearNotice();
      if (!(await task.addToList())) return;
      draft.clear();
      field.reset();
    },
    changeTitle(next: string) {
      field.change(next);
      task.clearError();
    },
    addSteps() {
      if (!field.missing()) draft.open();
    },
    justStart(justFive: boolean) {
      if (!task.busy && !field.missing()) void task.start({ justFive });
    },
  };
}

export function TaskBreakdown(props: TaskBreakdownProps) {
  const { field, draft, task, canSubmit, ...actions } = useBreakdown(props);
  return (
    <div className="plover-breakdown plover-card">
      <label htmlFor="plover-task-title" className="plover-heading">
        What are you working on?
      </label>
      <TitleForm
        titleRef={field.titleRef}
        title={field.title}
        showButtons={draft.steps === null}
        busy={task.busy}
        onTitleChange={actions.changeTitle}
        onAddSteps={actions.addSteps}
        onJustStart={actions.justStart}
      />
      {draft.steps !== null && (
        <DraftStepsForm
          steps={draft.steps}
          draft={draft}
          canSubmit={canSubmit}
          onSubmit={() => void task.start()}
          onAddToList={() => void actions.addToList()}
        />
      )}
      {task.conflict && (
        <ConflictOffer
          event={task.conflict}
          now={props.now}
          onShorten={(endBy) => void task.start({ endBy, checked: true })}
          onAnyway={() => void task.start({ checked: true })}
        />
      )}
      {field.notice && <p role="status">{field.notice}</p>}
      {task.error && <p role="alert">{task.error}</p>}
    </div>
  );
}
