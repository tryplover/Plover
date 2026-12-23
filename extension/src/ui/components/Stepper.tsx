import { useState } from "react";
import type { KeyboardEvent } from "react";
import { clampInput } from "@/shared/number-input";
import { Icon } from "@/ui/components/Icon";
import "./Stepper.css";

export interface StepperBounds {
  value: number;
  min: number;
  max: number;
  onChange: (amount: number) => void;
}

export function Stepper({
  inputId,
  label,
  unit,
  ...bounds
}: StepperBounds & { inputId: string; label: string; unit: string }) {
  const { value, min, max, onChange } = bounds;
  const [said, setSaid] = useState("");
  const step = (amount: number) => {
    onChange(amount);
    setSaid(spoken(unit, amount));
  };
  return (
    <div className="stepper">
      <StepButton
        direction="minus"
        label={label}
        disabled={value <= min}
        onClick={() => step(Math.max(min, value - 1))}
      />
      <StepperInput id={inputId} unit={unit} {...bounds} />
      <StepButton
        direction="plus"
        label={label}
        disabled={value >= max}
        onClick={() => step(Math.min(max, value + 1))}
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

function StepperInput({
  id,
  unit,
  ...bounds
}: StepperBounds & { id: string; unit: string }) {
  const { value, min, max, onChange } = bounds;
  const [draft, setDraft] = useState<string | null>(null);
  const commit = (raw: string) => {
    setDraft(null);
    const amount = clampInput(raw, min, max);
    if (amount !== value) onChange(amount);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") event.currentTarget.blur();
    const typed = clampInput(event.currentTarget.value, min, max);
    const next = amountForKey(event.key, { ...bounds, value: typed });
    if (next === undefined) return;
    event.preventDefault();
    commit(String(next));
  };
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
      onChange={(event) => setDraft(event.target.value.replace(/\D/g, ""))}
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
