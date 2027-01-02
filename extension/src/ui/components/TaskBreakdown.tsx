import { useEffect, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent, ReactNode, RefObject } from "react";
import { emptyDraft, type TaskDraft } from "@/features/tasks/draft";
import type { CalendarEvent } from "@/shared/types";
import { ConflictOffer } from "@/ui/components/CalendarNext";
import { DraftStepsForm } from "@/ui/components/DraftStepsForm";
import { Icon } from "@/ui/components/Icon";
import { useStepEditor } from "@/ui/components/useStepEditor";
import { useTaskStart, type StartOptions } from "@/ui/components/useTaskStart";

interface TaskBreakdownProps {
  draft: TaskDraft;
  onDraft: (next: TaskDraft | null) => void;
  /** False when a kept draft comes back on its own, so that it doesn't steal focus. */
  focusTitle: boolean;
  canStart: boolean;
  events: CalendarEvent[];
  workMinutes: number;
  now: number;
  onStarted: () => void;
  onEdited: (draft: TaskDraft) => void;
  onClose: () => void;
}

function TitleButtons({
  busy,
  submitLabel,
  onSubmit,
}: {
  busy: boolean;
  submitLabel: string;
  onSubmit: () => void;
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
        onClick={onSubmit}
      >
        {submitLabel}
      </button>
    </div>
  );
}

function TitleForm({
  titleRef,
  title,
  buttons,
  onTitleChange,
  onEnter,
}: {
  titleRef: RefObject<HTMLInputElement | null>;
  title: string;
  buttons: ReactNode;
  onTitleChange: (title: string) => void;
  onEnter: () => void;
}) {
  function submit(event: FormEvent) {
    event.preventDefault();
    onEnter();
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
      {buttons}
    </form>
  );
}

function useTitleField(title: string, focusTitle: boolean) {
  const [notice, setNotice] = useState<string | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const focusOnMount = useRef(focusTitle);
  useEffect(() => {
    if (focusOnMount.current) titleRef.current?.select();
  }, []);
  return {
    notice,
    titleRef,
    clearNotice: () => setNotice(null),
    missing(): boolean {
      if (title.trim()) return false;
      setNotice("Type what you're working on first.");
      titleRef.current?.focus();
      return true;
    },
  };
}

function useTypedSince(draft: TaskDraft) {
  const latest = useRef(draft);
  useEffect(() => {
    latest.current = draft;
  });
  return (saved: TaskDraft) =>
    latest.current === saved ? null : latest.current;
}

// What is typed while a new task is being saved is another task, and must not replace it.
function idWhileTyping(draft: TaskDraft, saving: boolean): string {
  return saving && draft.isNew ? crypto.randomUUID() : draft.id;
}

function useBreakdown(props: TaskBreakdownProps) {
  const { draft, onDraft, canStart } = props;
  const field = useTitleField(draft.title, props.focusTitle);
  const task = useTaskStart(props);
  const typedSince = useTypedSince(draft);
  const change = (next: Partial<TaskDraft>) =>
    onDraft({ ...draft, ...next, id: idWhileTyping(draft, task.busy) });
  const editor = useStepEditor(draft.steps, (steps) => change({ steps }));
  async function start(options?: StartOptions) {
    if (await task.start(options)) props.onStarted();
  }
  async function save() {
    field.clearNotice();
    if (!(await task.save())) return;
    const typed = typedSince(draft);
    if (!draft.isNew && !typed) return props.onEdited(draft);
    onDraft(typed ?? emptyDraft());
    field.titleRef.current?.focus();
  }
  const starts = canStart && draft.isNew;
  return {
    ...{ field, editor, task, starts, start, save },
    changeTitle(title: string) {
      change({ title });
      field.clearNotice();
      task.clearError();
    },
    addSteps() {
      if (draft.steps === null && !task.busy && !field.missing())
        editor.addAfter(-1);
    },
    submit() {
      if (!task.busy && !field.missing()) void (starts ? start() : save());
    },
  };
}

function BreakdownHeader({
  heading,
  onClose,
}: {
  heading: string;
  onClose: () => void;
}) {
  return (
    <div className="plover-breakdown-header">
      <label htmlFor="plover-task-title" className="plover-heading">
        {heading}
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

function submitLabelFor(draft: TaskDraft, starts: boolean): string {
  if (starts) return "Start timer";
  return draft.isNew ? "Add to list" : "Save";
}

function BreakdownFields({
  draft,
  form,
}: {
  draft: TaskDraft;
  form: ReturnType<typeof useBreakdown>;
}) {
  const { field, editor, task, starts } = form;
  const submitLabel = submitLabelFor(draft, starts);
  return (
    <>
      <TitleForm
        titleRef={field.titleRef}
        title={draft.title}
        buttons={
          draft.steps === null && (
            <TitleButtons
              busy={task.busy}
              submitLabel={submitLabel}
              onSubmit={form.submit}
            />
          )
        }
        onTitleChange={form.changeTitle}
        onEnter={form.addSteps}
      />
      {draft.steps !== null && (
        <DraftStepsForm
          steps={draft.steps}
          editor={editor}
          canSubmit={!task.busy && draft.title.trim() !== ""}
          submitLabel={submitLabel}
          onSubmit={form.submit}
          onAddToList={starts ? () => void form.save() : undefined}
        />
      )}
    </>
  );
}

export function TaskBreakdown(props: TaskBreakdownProps) {
  const { draft } = props;
  const form = useBreakdown(props);
  const { field, task } = form;
  return (
    <div
      className="plover-breakdown plover-card"
      onKeyDown={closeOnEscape(props.onClose)}
    >
      <BreakdownHeader
        heading={draft.isNew ? "What are you working on?" : "Edit task"}
        onClose={props.onClose}
      />
      <BreakdownFields draft={draft} form={form} />
      {task.conflict && form.starts && (
        <ConflictOffer
          event={task.conflict}
          now={props.now}
          onShorten={(endBy) => void form.start({ endBy, checked: true })}
          onAnyway={() => void form.start({ checked: true })}
        />
      )}
      {field.notice && <p role="status">{field.notice}</p>}
      {task.error && <p role="alert">{task.error}</p>}
    </div>
  );
}
