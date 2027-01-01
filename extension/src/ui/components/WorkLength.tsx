import { useId } from "react";
import {
  FREE_LIMITS,
  clampWorkMinutes,
  isPaid,
  type Plan,
} from "@/features/plan/limits";
import { SETTING_RANGES } from "@/shared/number-input";
import { Segmented } from "@/ui/components/Segmented";
import { Stepper } from "@/ui/components/Stepper";
import type { ChangeAmount } from "@/ui/hooks/useDelayedChange";
import { useSaveSettings } from "@/ui/hooks/useSaveSettings";
import { UpgradeNote } from "@/ui/components/UpgradeNote";

const LENGTH_PRESETS = FREE_LIMITS.workMinutePresets.map((minutes) => ({
  value: minutes,
  label: `${minutes} min`,
}));

const CUSTOM_LENGTH_NOTE = "Custom lengths with Pro.";

export function WorkLength({
  plan,
  workMinutes,
}: {
  plan: Plan;
  workMinutes: number;
}) {
  const { save, error } = useSaveSettings();
  const saveLength = (minutes: number) => save({ workMinutes: minutes });
  return (
    <div className="plover-length">
      <Segmented
        name="workMinutes"
        label="Block length"
        options={LENGTH_PRESETS}
        value={clampWorkMinutes(plan, workMinutes)}
        onChange={(minutes) => void saveLength(minutes)}
      />
      {isPaid(plan) ? (
        <CustomLength workMinutes={workMinutes} onChange={saveLength} />
      ) : (
        <UpgradeNote message={CUSTOM_LENGTH_NOTE} />
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

function CustomLength({
  workMinutes,
  onChange,
}: {
  workMinutes: number;
  onChange: ChangeAmount;
}) {
  const id = useId();
  const { min, max } = SETTING_RANGES.workMinutes;
  return (
    <div className="plover-length-custom">
      <label htmlFor={id}>Any length</label>
      <Stepper
        inputId={id}
        label="Block length"
        unit="min"
        value={workMinutes}
        min={min}
        max={max}
        onChange={onChange}
      />
    </div>
  );
}
