import { useEffect, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent, RefObject } from "react";
import type { TaskStarter } from "@/features/tasks/starters";
import type { CalendarEvent } from "@/shared/types";
import { ConflictOffer } from "@/ui/components/CalendarNext";
import { DraftStepsForm } from "@/ui/components/DraftStepsForm";
import { Icon } from "@/ui/components/Icon";
import { useDraftSteps } from "@/ui/components/useDraftSteps";
import { useTaskStart, type StartOptions } from "@/ui/components/useTaskStart";

function useTitleFocus() {
  const titleRef = useRef<HTMLInputElement>(null);
  useEffect(() => titleRef.current?.select(), []);
  return titleRef;
}

function TitleButtons({
  busy,
  onJustStart,
}: {
  busy: boolean;
  onJustStart: () => void;
}) {
  return (
    <div className="plover-row">
      <button type="submit" className="plover-btn-secondary" disabled={busy}>
        Add steps
      </button>
      <button
        type="button"
        className="plover-btn-compact"
        disabled={busy}
        onClick={onJustStart}
      >
        Start timer
      </button>
    </div>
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
  onJustStart: () => void;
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
  starter?: TaskStarter;
  events: CalendarEvent[];
  workMinutes: number;
  now: number;
  onStarted: () => void;
  onClose: () => void;
}

function useTitleField(initialTitle: string) {
  const [title, setTitle] = useState(initialTitle);
  const [notice, setNotice] = useState<string | null>(null);
  const titleRef = useTitleFocus();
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
  const field = useTitleField(props.starter?.title ?? "");
  const draft = useDraftSteps(props.starter?.steps);
  const task = useTaskStart({
    ...props,
    title: field.title,
    steps: draft.steps,
  });
  async function start(options?: StartOptions) {
    if (await task.start(options)) props.onStarted();
  }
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
    start,
    justStart() {
      if (!task.busy && !field.missing()) void start();
    },
  };
}

function BreakdownHeader({ onClose }: { onClose: () => void }) {
  return (
    <div className="plover-breakdown-header">
      <label htmlFor="plover-task-title" className="plover-heading">
        What are you working on?
      </label>
      <button
        type="button"
        className="plover-btn-icon is-small"
        aria-label="Close the task form"
        title="Close"
        onClick={onClose}
      >
        <Icon name="close" size={18} />
      </button>
    </div>
  );
}

function closeOnEscape(onClose: () => void) {
  return (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Escape") return;
    event.stopPropagation();
    onClose();
  };
}

export function TaskBreakdown(props: TaskBreakdownProps) {
  const { field, draft, task, canSubmit, ...actions } = useBreakdown(props);
  return (
    <div
      className="plover-breakdown plover-card"
      onKeyDown={closeOnEscape(props.onClose)}
    >
      <BreakdownHeader onClose={props.onClose} />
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
          onSubmit={() => void actions.start()}
          onAddToList={() => void actions.addToList()}
        />
      )}
      {task.conflict && (
        <ConflictOffer
          event={task.conflict}
          now={props.now}
          onShorten={(endBy) => void actions.start({ endBy, checked: true })}
          onAnyway={() => void actions.start({ checked: true })}
        />
      )}
      {field.notice && <p role="status">{field.notice}</p>}
      {task.error && <p role="alert">{task.error}</p>}
    </div>
  );
}
