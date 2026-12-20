import { useId } from "react";
import {
  FREE_LIMITS,
  clampWorkMinutes,
  isPaid,
  type Plan,
} from "@/features/plan/limits";
import { SETTING_RANGES } from "@/shared/number-input";
import { updateSettings } from "@/shared/storage";
import { Segmented } from "@/ui/components/Segmented";
import { Stepper } from "@/ui/components/Stepper";
import { UpgradeNote } from "@/ui/components/UpgradeNote";

const LENGTH_PRESETS = FREE_LIMITS.workMinutePresets.map((minutes) => ({
  value: minutes,
  label: `${minutes} min`,
}));

const CUSTOM_LENGTH_NOTE = "Custom lengths with Plover Pro.";

export function WorkLength({
  plan,
  workMinutes,
}: {
  plan: Plan;
  workMinutes: number;
}) {
  return (
    <div className="plover-length">
      <Segmented
        name="workMinutes"
        label="Block length"
        options={LENGTH_PRESETS}
        value={clampWorkMinutes(plan, workMinutes)}
        onChange={saveWorkMinutes}
      />
      {isPaid(plan) ? (
        <CustomLength workMinutes={workMinutes} />
      ) : (
        <UpgradeNote message={CUSTOM_LENGTH_NOTE} />
      )}
    </div>
  );
}

function CustomLength({ workMinutes }: { workMinutes: number }) {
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
        onChange={saveWorkMinutes}
      />
    </div>
  );
}

function saveWorkMinutes(workMinutes: number): void {
  void updateSettings({ workMinutes });
}
