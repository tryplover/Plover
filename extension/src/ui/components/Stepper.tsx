import { useState } from "react";
import type { FocusEvent, KeyboardEvent } from "react";
import { clampInput } from "@/shared/number-input";
import { Icon } from "@/ui/components/Icon";
import {
  useDelayedChange,
  type ChangeAmount,
} from "@/ui/hooks/useDelayedChange";
import "./Stepper.css";

export interface StepperBounds {
  value: number;
  min: number;
  max: number;
  onChange: ChangeAmount;
}

interface StepperProps extends StepperBounds {
  inputId: string;
  label: string;
  unit: string;
  delayMs?: number;
}

function useSteps({ value, min, max, unit, onChange, delayMs }: StepperProps) {
  const pending = useDelayedChange(value, onChange, delayMs);
  const [said, setSaid] = useState("");
  return {
    ...pending,
    said,
    step(delta: number) {
      const amount = Math.min(max, Math.max(min, pending.shown + delta));
      pending.change(amount);
      setSaid(spoken(unit, amount));
    },
    flushOnLeave(event: FocusEvent<HTMLDivElement>) {
      if (!event.currentTarget.contains(event.relatedTarget)) pending.flush();
    },
  };
}

export function Stepper(props: StepperProps) {
  const { inputId, label, unit, min, max } = props;
  const { shown, change, drop, said, step, flushOnLeave } = useSteps(props);
  return (
    <div className="stepper" onBlur={flushOnLeave}>
      <StepButton
        direction="minus"
        label={label}
        disabled={shown <= min}
        onClick={() => step(-1)}
      />
      <StepperInput
        id={inputId}
        unit={unit}
        value={shown}
        min={min}
        max={max}
        onChange={change}
        onUnfinished={drop}
      />
      <StepButton
        direction="plus"
        label={label}
        disabled={shown >= max}
        onClick={() => step(1)}
      />
      <StepperReadout unit={unit} said={said} />
    </div>
  );
}

function spoken(unit: string, amount: number): string {
  if (unit !== "min") return String(amount);
  return `${amount} ${amount === 1 ? "minute" : "minutes"}`;
}

function StepButton({
  direction,
  label,
  disabled,
  onClick,
}: {
  direction: "minus" | "plus";
  label: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="stepper-btn"
      aria-label={`${direction === "minus" ? "Decrease" : "Increase"} ${label.toLowerCase()}`}
      tabIndex={-1}
      disabled={disabled}
      onClick={onClick}
    >
      <Icon name={direction} size={20} strokeWidth={2.5} />
    </button>
  );
}

interface StepperInputProps extends Omit<StepperBounds, "onChange"> {
  id: string;
  unit: string;
  onChange: (amount: number) => void;
  onUnfinished: () => void;
}

function useTypedAmount(props: StepperInputProps) {
  const { value, min, max, onChange, onUnfinished } = props;
  const [draft, setDraft] = useState<string | null>(null);
  const commit = (raw: string) => {
    setDraft(null);
    const amount = clampInput(raw, min, max);
    if (amount !== value) onChange(amount);
  };
  return {
    draft,
    commit,
    type(raw: string) {
      const digits = raw.replace(/\D/g, "");
      setDraft(digits);
      const amount = Number(digits);
      if (digits !== "" && amount >= min && amount <= max) onChange(amount);
      else onUnfinished();
    },
    onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
      if (event.key === "Enter") event.currentTarget.blur();
      const typed = clampInput(event.currentTarget.value, min, max);
      const next = amountForKey(event.key, { value: typed, min, max });
      if (next === undefined) return;
      event.preventDefault();
      commit(String(next));
    },
  };
}

function StepperInput(props: StepperInputProps) {
  const { id, unit, value, min, max } = props;
  const { draft, commit, type, onKeyDown } = useTypedAmount(props);
  return (
    <input
      id={id}
      type="text"
      inputMode="numeric"
      role="spinbutton"
      aria-valuenow={value}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuetext={spoken(unit, value)}
      value={draft ?? String(value)}
      onChange={(event) => type(event.target.value)}
      onBlur={(event) => commit(event.target.value)}
      onKeyDown={onKeyDown}
    />
  );
}

function amountForKey(
  key: string,
  { value, min, max }: Pick<StepperBounds, "value" | "min" | "max">,
): number | undefined {
  if (key === "ArrowUp") return Math.min(max, value + 1);
  if (key === "ArrowDown") return Math.max(min, value - 1);
  if (key === "Home") return min;
  if (key === "End") return max;
  return undefined;
}

function StepperReadout({ unit, said }: { unit: string; said: string }) {
  return (
    <>
      <span className="stepper-unit" aria-hidden>
        {unit}
      </span>
      <span className="plover-sr" aria-live="polite">
        {said}
      </span>
    </>
  );
}
