import { useState } from "react";
import type { TimerPreset } from "@/shared/types";
import { sendCommand, type Command } from "@/shared/messages";

export function Presets({
  items,
  idle,
}: {
  items: TimerPreset[];
  idle: boolean;
}) {
  const [name, setName] = useState("");
  const [notice, setNotice] = useState("");
  const [remove, setRemove] = useState<string | null>(null);
  async function run(cmd: Command, message: string) {
    const result = await sendCommand(cmd);
    setNotice(result.ok ? message : result.error);
    if (result.ok && cmd.type === "preset/save") setName("");
    setRemove(null);
  }
  return (
    <div className="timer-presets">
      <h3 className="settings-subhead">Timer presets</h3>
      <p className="settings-sub">
        Save the work time, both break times and the number of blocks before a
        long break on this device.
      </p>
      <form
        className="settings-row"
        onSubmit={(event) => {
          event.preventDefault();
          void run({ type: "preset/save", name }, "Preset saved.");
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
      {!idle && items.length > 0 && (
        <p className="settings-sub">Stop the Pomodoro timer to use a preset.</p>
      )}
      {items.map(({ id, name, config }) => (
        <div key={id} className="settings-row">
          <div className="settings-text">
            <strong>{name}</strong>
            <span className="settings-sub">
              {config.workMinutes} min work · {config.shortBreakMinutes} min
              break · {config.longBreakMinutes} min after{" "}
              {config.blocksPerLongBreak}{" "}
              {config.blocksPerLongBreak === 1 ? "block" : "blocks"}
            </span>
          </div>
          {remove === id ? (
            <>
              <button
                type="button"
                className="plover-btn-secondary"
                onClick={() => setRemove(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="plover-btn-secondary"
                onClick={() =>
                  void run({ type: "preset/delete", id }, "Preset deleted.")
                }
              >
                Confirm delete
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="plover-btn-secondary"
                disabled={!idle}
                aria-label={"Use " + name}
                onClick={() =>
                  void run({ type: "preset/apply", id }, name + " applied.")
                }
              >
                Use
              </button>
              <button
                type="button"
                className="plover-btn-secondary"
                aria-label={"Delete " + name}
                onClick={() => setRemove(id)}
              >
                Delete
              </button>
            </>
          )}
        </div>
      ))}
      <p role="status" className="settings-sub">
        {notice}
      </p>
    </div>
  );
}
