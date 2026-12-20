import { useState } from "react";
import type { TimerPreset } from "@/shared/types";
import type { Command } from "@/shared/messages";
import { PRO_FEATURE_NOTE } from "@/features/plan/limits";
import { UpgradeNote } from "@/ui/components/UpgradeNote";
import { useCommand } from "@/ui/hooks/useCommand";

function usePresetCommands() {
  const [notice, setNotice] = useState("");
  const [confirming, setConfirming] = useState<string | null>(null);
  const { run, error } = useCommand();
  async function runCommand(command: Command, message: string) {
    const ok = await run(command);
    setNotice(ok ? message : "");
    setConfirming(null);
    return ok;
  }
  return { notice, error, confirming, setConfirming, runCommand };
}

function PresetForm({
  onSave,
}: {
  onSave: (name: string) => Promise<boolean>;
}) {
  const [name, setName] = useState("");
  return (
    <form
      className="settings-row"
      onSubmit={(event) => {
        event.preventDefault();
        void onSave(name).then((ok) => ok && setName(""));
      }}
    >
      <input
        type="text"
        aria-label="Preset name"
        placeholder="Preset name"
        maxLength={40}
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <button
        type="submit"
        className="plover-btn-secondary"
        disabled={!name.trim()}
      >
        Save preset
      </button>
    </form>
  );
}

function presetSummary({ config }: TimerPreset) {
  const blocks = config.blocksPerLongBreak === 1 ? "block" : "blocks";
  return `${config.workMinutes} min work · ${config.shortBreakMinutes} min break · ${config.longBreakMinutes} min after ${config.blocksPerLongBreak} ${blocks}`;
}

interface RowActions {
  preset: TimerPreset;
  idle: boolean;
  onConfirm: (id: string | null) => void;
  onRun: (command: Command, message: string) => void;
}

function ConfirmDelete({ preset, onConfirm, onRun }: RowActions) {
  return (
    <>
      <button
        type="button"
        className="plover-btn-secondary"
        onClick={() => onConfirm(null)}
      >
        Cancel
      </button>
      <button
        type="button"
        className="plover-btn-secondary"
        onClick={() =>
          onRun({ type: "preset/delete", id: preset.id }, "Preset deleted.")
        }
      >
        Confirm delete
      </button>
    </>
  );
}

function UseOrDelete({ preset, idle, onConfirm, onRun }: RowActions) {
  const { id, name } = preset;
  return (
    <>
      <button
        type="button"
        className="plover-btn-secondary"
        disabled={!idle}
        aria-label={"Use " + name}
        onClick={() => onRun({ type: "preset/apply", id }, name + " applied.")}
      >
        Use
      </button>
      <button
        type="button"
        className="plover-btn-secondary"
        aria-label={"Delete " + name}
        onClick={() => onConfirm(id)}
      >
        Delete
      </button>
    </>
  );
}

function PresetRow({
  confirming,
  ...actions
}: RowActions & { confirming: boolean }) {
  const { preset } = actions;
  return (
    <div className="settings-row">
      <div className="settings-text">
        <strong>{preset.name}</strong>
        <span className="settings-sub">{presetSummary(preset)}</span>
      </div>
      {confirming ? (
        <ConfirmDelete {...actions} />
      ) : (
        <UseOrDelete {...actions} />
      )}
    </div>
  );
}

function PresetsIntro() {
  return (
    <>
      <h3 className="settings-subhead">Timer presets</h3>
      <p className="settings-sub">
        Save the work time, both break times and the number of blocks before a
        long break on this device.
      </p>
    </>
  );
}

export function Presets({
  items,
  idle,
  canUse,
}: {
  items: TimerPreset[];
  idle: boolean;
  canUse: boolean;
}) {
  return (
    <div className="timer-presets">
      <PresetsIntro />
      {canUse ? (
        <PresetList items={items} idle={idle} />
      ) : (
        <div className="settings-row settings-upgrade">
          <UpgradeNote message={PRO_FEATURE_NOTE.presets} />
        </div>
      )}
    </div>
  );
}

function PresetList({ items, idle }: { items: TimerPreset[]; idle: boolean }) {
  const { notice, error, confirming, setConfirming, runCommand } =
    usePresetCommands();
  return (
    <>
      <PresetForm
        onSave={(name) =>
          runCommand({ type: "preset/save", name }, "Preset saved.")
        }
      />
      {!idle && items.length > 0 && (
        <p className="settings-sub">Stop the Pomodoro timer to use a preset.</p>
      )}
      {items.map((preset) => (
        <PresetRow
          key={preset.id}
          preset={preset}
          idle={idle}
          confirming={confirming === preset.id}
          onConfirm={setConfirming}
          onRun={(command, message) => void runCommand(command, message)}
        />
      ))}
      <p role="status" className="settings-sub">
        {notice}
      </p>
      {error && <p role="alert">{error}</p>}
    </>
  );
}
