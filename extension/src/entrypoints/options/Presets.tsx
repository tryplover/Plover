import { useState } from "react";
import type { TimerPreset } from "@/shared/types";
import type { Command } from "@/shared/messages";
import { Button } from "@/ui/buttons/Button";
import { useCommand } from "@/ui/hooks/useCommand";
import { SettingsRow } from "./rows";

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
      <Button type="submit" variant="secondary" disabled={!name.trim()}>
        Save preset
      </Button>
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
      <Button variant="secondary" onClick={() => onConfirm(null)}>
        Cancel
      </Button>
      <Button
        variant="secondary"
        onClick={() =>
          onRun({ type: "preset/delete", id: preset.id }, "Preset deleted.")
        }
      >
        Confirm delete
      </Button>
    </>
  );
}

function UseOrDelete({ preset, idle, onConfirm, onRun }: RowActions) {
  const { id, name } = preset;
  return (
    <>
      <Button
        variant="secondary"
        disabled={!idle}
        aria-label={"Use " + name}
        onClick={() => onRun({ type: "preset/apply", id }, name + " applied.")}
      >
        Use
      </Button>
      <Button
        variant="secondary"
        aria-label={"Delete " + name}
        onClick={() => onConfirm(id)}
      >
        Delete
      </Button>
    </>
  );
}

function PresetRow({
  confirming,
  ...actions
}: RowActions & { confirming: boolean }) {
  const { preset } = actions;
  return (
    <SettingsRow>
      <div className="settings-text">
        <strong>{preset.name}</strong>
        <span className="settings-sub">{presetSummary(preset)}</span>
      </div>
      {confirming ? (
        <ConfirmDelete {...actions} />
      ) : (
        <UseOrDelete {...actions} />
      )}
    </SettingsRow>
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
}: {
  items: TimerPreset[];
  idle: boolean;
}) {
  const { notice, error, confirming, setConfirming, runCommand } =
    usePresetCommands();
  return (
    <div className="timer-presets">
      <PresetsIntro />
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
    </div>
  );
}
