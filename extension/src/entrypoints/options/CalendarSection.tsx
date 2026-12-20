import { Button } from "@/ui/buttons/Button";
import { Segmented } from "@/ui/controls/Segmented";
import { useCommand } from "@/ui/hooks/useCommand";
import { Section } from "./fields";
import { ControlRow, SettingsRow, SettingsRows, SettingsText } from "./rows";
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
    <SettingsRow>
      <SettingsText
        title="Google Calendar"
        sub={connected ? "Connected (read-only)." : "Not connected."}
      />
      <Button variant="secondary" onClick={onToggle}>
        {connected ? "Disconnect" : "Connect"}
      </Button>
    </SettingsRow>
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
      <SettingsRows>
        <ConnectRow
          connected={connected}
          onToggle={() =>
            void run({
              type: connected ? "calendar/disconnect" : "calendar/connect",
            })
          }
        />
        <ControlRow title="Warn me before meetings">
          <Segmented
            name="headsUp"
            label="Warn me before meetings"
            options={HEADS_UP}
            value={settings.headsUpMinutes}
            onChange={(headsUpMinutes) => save({ headsUpMinutes })}
          />
        </ControlRow>
      </SettingsRows>
      {error && <p role="alert">{error}</p>}
    </Section>
  );
}
