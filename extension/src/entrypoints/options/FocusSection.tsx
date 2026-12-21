import {
  FREE_LIMITS,
  canUsePresets,
  clampWorkMinutes,
  isOverLimit,
  isPaid,
} from "@/features/plan/limits";
import { SETTING_RANGES } from "@/shared/number-input";
import type { LocalState, Settings } from "@/shared/types";
import { Segmented } from "@/ui/components/Segmented";
import { UpgradeNote } from "@/ui/components/UpgradeNote";
import { Section, Stepper, Toggle } from "./fields";
import { Presets } from "./Presets";
import type { SaveSettings, SectionProps } from "./sections";

type NumberKey = keyof typeof SETTING_RANGES;

const NUMBER_FIELDS: { key: NumberKey; label: string; unit: string }[] = [
  { key: "workMinutes", label: "Work block", unit: "min" },
  { key: "shortBreakMinutes", label: "Short break", unit: "min" },
  { key: "longBreakMinutes", label: "Long break", unit: "min" },
  { key: "blocksPerLongBreak", label: "Blocks before a long break", unit: "" },
  { key: "focusNudgeMinutes", label: "Focus nudge every", unit: "min" },
];

const WORK_PRESETS: { value: number; label: string }[] =
  FREE_LIMITS.workMinutePresets.map((minutes) => ({
    value: minutes,
    label: `${minutes} min`,
  }));

function FreeWorkMinutes({
  label,
  settings,
  plan,
  save,
}: {
  label: string;
  settings: Settings;
  plan: LocalState["plan"]["plan"];
  save: SaveSettings;
}) {
  const workCapped = isOverLimit(plan, {
    blocklist: settings.blocklist,
    workMinutes: settings.workMinutes,
  }).workMinutes;
  return (
    <>
      <div className="settings-row">
        <span className="settings-title">{label}</span>
        <Segmented
          name="workMinutes"
          label={label}
          options={WORK_PRESETS}
          value={clampWorkMinutes(plan, settings.workMinutes)}
          onChange={(workMinutes) => save({ workMinutes })}
        />
      </div>
      <div className="settings-row settings-upgrade">
        <UpgradeNote
          message={
            workCapped
              ? `Custom lengths with Plover Pro. Your ${settings.workMinutes}-min setting runs as ${FREE_LIMITS.defaultWorkMinutes} min on Free and comes back when you upgrade.`
              : "Custom lengths with Plover Pro."
          }
        />
      </div>
    </>
  );
}

function NumberFields({ settings, local, save }: Omit<SectionProps, "active">) {
  const { plan } = local.plan;
  return NUMBER_FIELDS.map(({ key, label, unit }) =>
    key === "workMinutes" && !isPaid(plan) ? (
      <FreeWorkMinutes
        key={key}
        label={label}
        settings={settings}
        plan={plan}
        save={save}
      />
    ) : (
      <Stepper
        key={key}
        label={label}
        unit={unit}
        value={settings[key]}
        min={SETTING_RANGES[key].min}
        max={SETTING_RANGES[key].max}
        onChange={(value) => save({ [key]: value })}
      />
    ),
  );
}

export function FocusSection({ settings, local, save, active }: SectionProps) {
  return (
    <Section id="focus" title="Focus" active={active}>
      <div className="settings-rows">
        <NumberFields settings={settings} local={local} save={save} />
        <Toggle
          label="Start the next block automatically"
          description={
            settings.autoStartWork
              ? "Plover starts the next block after a short break, unless you haven't checked in."
              : "Plover waits for you after each break."
          }
          checked={settings.autoStartWork}
          onChange={() => save({ autoStartWork: !settings.autoStartWork })}
        />
      </div>
      {!local.needsSignIn && (
        <Presets
          items={local.presets}
          idle={local.timer.phase === "idle"}
          canUse={canUsePresets(local.plan.plan)}
        />
      )}
    </Section>
  );
}
