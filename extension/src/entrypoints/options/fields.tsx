import { useId } from "react";
import type { ReactNode } from "react";
import {
  Stepper as StepperControl,
  type StepperBounds,
} from "@/ui/components/Stepper";
import { ToggleRow } from "@/ui/components/ToggleRow";
import type { SectionId } from "./sections";

export function Stepper({
  label,
  unit,
  ...bounds
}: StepperBounds & { label: string; unit: string }) {
  const id = useId();
  return (
    <div className="settings-row">
      <label htmlFor={id} className="settings-title">
        {label}
      </label>
      <StepperControl inputId={id} label={label} unit={unit} {...bounds} />
    </div>
  );
}

export function Toggle(props: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: () => void;
}) {
  return <ToggleRow {...props} className="settings-row" />;
}

export function Section({
  id,
  title,
  active,
  children,
}: {
  id: SectionId;
  title: string;
  active: boolean;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      className="plover-card settings-card"
      aria-labelledby={`${id}-title`}
      hidden={!active}
    >
      <h2 id={`${id}-title`} className="plover-card-title" tabIndex={-1}>
        {title}
      </h2>
      {children}
    </section>
  );
}
