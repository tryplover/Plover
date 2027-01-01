import type { FormEvent, KeyboardEvent } from "react";
import { Icon, type IconName } from "@/ui/components/Icon";
import type { DraftStep } from "@/features/tasks/draft";
import type { StepEditor } from "@/ui/components/useStepEditor";

function isPlainEnter(event: KeyboardEvent<HTMLInputElement>): boolean {
  return (
    event.key === "Enter" &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.nativeEvent.isComposing
  );
}

function addStepOnEnter(
  event: KeyboardEvent<HTMLInputElement>,
  isLast: boolean,
  addAfter: () => void,
) {
  if (!isPlainEnter(event)) return;
  event.preventDefault();
  if (isLast && event.currentTarget.value.trim() === "") return;
  addAfter();
}

function RowButton({
  label,
  icon,
  disabled,
  onClick,
}: {
  label: string;
  icon: IconName;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="plover-btn-icon"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
    >
      <Icon name={icon} />
    </button>
  );
}

function StepRowButtons({
  step,
  index,
  count,
  editor,
}: {
  step: DraftStep;
  index: number;
  count: number;
  editor: StepEditor;
}) {
  return (
    <>
      <RowButton
        label={`Move step ${index + 1} up`}
        icon="arrow-up"
        disabled={index === 0}
        onClick={() => editor.move(index, -1)}
      />
      <RowButton
        label={`Move step ${index + 1} down`}
        icon="arrow-down"
        disabled={index === count - 1}
        onClick={() => editor.move(index, 1)}
      />
      <RowButton
        label={`Delete step ${index + 1}: ${step.title.trim() || "empty"}`}
        icon="close"
        onClick={() => editor.remove(index)}
      />
    </>
  );
}

function DraftStepRow({
  step,
  index,
  count,
  editor,
}: {
  step: DraftStep;
  index: number;
  count: number;
  editor: StepEditor;
}) {
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) =>
    addStepOnEnter(event, index === count - 1, () => editor.addAfter(index));
  return (
    <li className="plover-task-row">
      <input
        ref={(element) => editor.register(step.id, element)}
        type="text"
        aria-label={`Step ${index + 1}`}
        value={step.title}
        onChange={(event) => editor.rename(index, event.target.value)}
        onKeyDown={onKeyDown}
      />
      <StepRowButtons step={step} index={index} count={count} editor={editor} />
    </li>
  );
}

function formHandlers(canSubmit: boolean, onSubmit: () => void) {
  return {
    submit(event: FormEvent) {
      event.preventDefault();
      if (canSubmit) onSubmit();
    },
    onKeyDown(event: KeyboardEvent<HTMLFormElement>) {
      if (event.key !== "Enter" || !(event.ctrlKey || event.metaKey)) return;
      event.preventDefault();
      if (canSubmit) onSubmit();
    },
  };
}

function AddStepButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="plover-btn-add" onClick={onClick}>
      <Icon name="plus" />
      Add step
    </button>
  );
}

function StepsFooter({
  canSubmit,
  submitLabel,
  onAddStep,
  onAddToList,
}: {
  canSubmit: boolean;
  submitLabel: string;
  onAddStep: () => void;
  onAddToList?: () => void;
}) {
  return (
    <>
      <AddStepButton onClick={onAddStep} />
      <div className="plover-row">
        {onAddToList && (
          <button
            type="button"
            className="plover-btn-secondary"
            disabled={!canSubmit}
            onClick={onAddToList}
          >
            Add to list
          </button>
        )}
        <button
          type="submit"
          className="plover-btn-brand"
          disabled={!canSubmit}
        >
          {submitLabel}
        </button>
      </div>
    </>
  );
}

export function DraftStepsForm({
  steps,
  editor,
  canSubmit,
  submitLabel,
  onSubmit,
  onAddToList,
}: {
  steps: DraftStep[];
  editor: StepEditor;
  canSubmit: boolean;
  submitLabel: string;
  onSubmit: () => void;
  onAddToList?: () => void;
}) {
  const { submit, onKeyDown } = formHandlers(canSubmit, onSubmit);
  return (
    <form onSubmit={submit} onKeyDown={onKeyDown}>
      <ul className="plover-steps">
        {steps.map((step, index) => (
          <DraftStepRow
            key={step.id}
            step={step}
            index={index}
            count={steps.length}
            editor={editor}
          />
        ))}
      </ul>
      <StepsFooter
        canSubmit={canSubmit}
        submitLabel={submitLabel}
        onAddStep={() => editor.addAfter(steps.length - 1)}
        onAddToList={onAddToList}
      />
    </form>
  );
}
