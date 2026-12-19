import type { FormEvent, KeyboardEvent } from "react";
import { Icon, type IconName } from "@/ui/components/Icon";
import type { DraftSteps, DraftStep } from "@/ui/components/useDraftSteps";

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
  draft,
}: {
  step: DraftStep;
  index: number;
  count: number;
  draft: DraftSteps;
}) {
  return (
    <>
      <RowButton
        label={`Move step ${index + 1} up`}
        icon="arrow-up"
        disabled={index === 0}
        onClick={() => draft.move(index, -1)}
      />
      <RowButton
        label={`Move step ${index + 1} down`}
        icon="arrow-down"
        disabled={index === count - 1}
        onClick={() => draft.move(index, 1)}
      />
      <RowButton
        label={`Delete step ${index + 1}: ${step.title.trim() || "empty"}`}
        icon="close"
        onClick={() => draft.remove(index)}
      />
    </>
  );
}

function DraftStepRow({
  step,
  index,
  count,
  draft,
}: {
  step: DraftStep;
  index: number;
  count: number;
  draft: DraftSteps;
}) {
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) =>
    addStepOnEnter(event, index === count - 1, () => draft.addAfter(index));
  return (
    <li className="plover-task-row">
      <input
        ref={(element) => draft.register(step.key, element)}
        type="text"
        aria-label={`Step ${index + 1}`}
        value={step.title}
        onChange={(event) => draft.update(index, { title: event.target.value })}
        onKeyDown={onKeyDown}
      />
      <StepRowButtons step={step} index={index} count={count} draft={draft} />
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

function StepsFooter({
  canSubmit,
  onAddStep,
  onAddToList,
}: {
  canSubmit: boolean;
  onAddStep: () => void;
  onAddToList: () => void;
}) {
  return (
    <>
      <button
        type="button"
        className="plover-btn-add"
        onClick={() => onAddStep()}
      >
        <Icon name="plus" />
        Add step
      </button>
      <div className="plover-row">
        <button
          type="button"
          className="plover-btn-secondary"
          disabled={!canSubmit}
          onClick={onAddToList}
        >
          Add to list
        </button>
        <button
          type="submit"
          className="plover-btn-brand"
          disabled={!canSubmit}
        >
          Start timer
        </button>
      </div>
    </>
  );
}

export function DraftStepsForm({
  steps,
  draft,
  canSubmit,
  onSubmit,
  onAddToList,
}: {
  steps: DraftStep[];
  draft: DraftSteps;
  canSubmit: boolean;
  onSubmit: () => void;
  onAddToList: () => void;
}) {
  const { submit, onKeyDown } = formHandlers(canSubmit, onSubmit);
  return (
    <form onSubmit={submit} onKeyDown={onKeyDown}>
      <ul className="plover-steps">
        {steps.map((step, index) => (
          <DraftStepRow
            key={step.key}
            step={step}
            index={index}
            count={steps.length}
            draft={draft}
          />
        ))}
      </ul>
      <StepsFooter
        canSubmit={canSubmit}
        onAddStep={() => draft.addAfter(steps.length - 1)}
        onAddToList={onAddToList}
      />
    </form>
  );
}
