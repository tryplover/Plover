import { Segmented } from "@/ui/components/Segmented";
import { useCommand } from "@/ui/hooks/useCommand";
import { Section } from "./fields";
import type { SectionProps } from "./sections";

const HEADS_UP: { value: number; label: string }[] = [
  { value: 5, label: "5 min" },
  { value: 10, label: "10 min" },
  { value: 0, label: "Off" },
];

function ConnectRow({
  connected,
  onToggle,
}: {
  connected: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="settings-row">
      <span className="settings-text">
        <span className="settings-title">Google Calendar</span>
        <span className="settings-sub">
          {connected ? "Connected (read-only)." : "Not connected."}
        </span>
      </span>
      <button type="button" className="plover-btn-secondary" onClick={onToggle}>
        {connected ? "Disconnect" : "Connect"}
      </button>
    </div>
  );
}

export function CalendarSection({
  settings,
  local,
  save,
  active,
}: SectionProps) {
  const { run, error } = useCommand();
  const connected = local.calendarConnected;
  return (
    <Section id="calendar" title="Calendar" active={active}>
      <div className="settings-rows">
        <ConnectRow
          connected={connected}
          onToggle={() =>
            void run({
              type: connected ? "calendar/disconnect" : "calendar/connect",
            })
          }
        />
        <div className="settings-row">
          <span className="settings-title">Warn me before meetings</span>
          <Segmented
            name="headsUp"
            label="Warn me before meetings"
            options={HEADS_UP}
            value={settings.headsUpMinutes}
            onChange={(headsUpMinutes) => save({ headsUpMinutes })}
          />
        </div>
      </div>
      {error && <p role="alert">{error}</p>}
    </Section>
  );
}
