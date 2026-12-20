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
      onKeyDown={(event) => handleStepperKey(event, bounds)}
    />
  );
}

function handleStepperKey(
  event: KeyboardEvent<HTMLInputElement>,
  bounds: StepperBounds,
) {
  const { value, min, max, onChange } = bounds;
  if (event.key === "Enter") event.currentTarget.blur();
  if (event.key === "ArrowUp" || event.key === "ArrowDown") {
    event.preventDefault();
    const by = event.key === "ArrowUp" ? 1 : -1;
    onChange(clampInput(String(value + by), min, max));
  }
  if (event.key === "Home" || event.key === "End") {
    event.preventDefault();
    onChange(event.key === "Home" ? min : max);
  }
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
