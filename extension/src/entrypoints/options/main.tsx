import { useId, useState } from "react";
import { createRoot } from "react-dom/client";
import { browser } from "wxt/browser";
import { ALL_SITES, siteOrigin } from "@/features/site-access/origins";
import { sendCommand } from "@/shared/messages";
import { clampInput } from "@/shared/number-input";
import { updateSettings } from "@/shared/storage";
import type { BuddySize, Settings, Theme } from "@/shared/types";
import { BlockList } from "@/ui/components/BlockList";
import { useExtensionState } from "@/ui/hooks/useExtensionState";
import { useSiteAccess } from "@/ui/hooks/useSiteAccess";
import { applyStoredTheme } from "@/ui/theme";
import "@/ui/base.css";
import "./options.css";

type NumberKey =
  | "workMinutes"
  | "shortBreakMinutes"
  | "longBreakMinutes"
  | "blocksPerLongBreak"
  | "focusNudgeMinutes";

const NUMBER_FIELDS: {
  key: NumberKey;
  label: string;
  unit: string;
  max: number;
}[] = [
  { key: "workMinutes", label: "Work block", unit: "min", max: 90 },
  { key: "shortBreakMinutes", label: "Short break", unit: "min", max: 30 },
  { key: "longBreakMinutes", label: "Long break", unit: "min", max: 60 },
  {
    key: "blocksPerLongBreak",
    label: "Blocks before a long break",
    unit: "",
    max: 10,
  },
  {
    key: "focusNudgeMinutes",
    label: "Focus nudge every",
    unit: "min",
    max: 60,
  },
];

function Stepper({
  label,
  unit,
  value,
  max,
  onChange,
}: {
  label: string;
  unit: string;
  value: number;
  max: number;
  onChange: (n: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const id = useId();
  const commit = (raw: string) => {
    setDraft(null);
    const n = clampInput(raw, 1, max);
    if (n !== value) onChange(n);
  };
  return (
    <div className="stepper-row">
      <label htmlFor={id}>{label}</label>
      <div className="stepper">
        <button
          type="button"
          aria-label={`Decrease ${label.toLowerCase()}`}
          disabled={value <= 1}
          onClick={() => onChange(Math.max(1, value - 1))}
        >
          −
        </button>
        <input
          id={id}
          type="text"
          inputMode="numeric"
          value={draft ?? String(value)}
          onChange={(e) => setDraft(e.target.value.replace(/\D/g, ""))}
          onBlur={(e) => commit(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "ArrowUp" || e.key === "ArrowDown") {
              e.preventDefault();
              const step = e.key === "ArrowUp" ? 1 : -1;
              onChange(clampInput(String(value + step), 1, max));
            }
          }}
        />
        <button
          type="button"
          aria-label={`Increase ${label.toLowerCase()}`}
          disabled={value >= max}
          onClick={() => onChange(Math.min(max, value + 1))}
        >
          +
        </button>
        <span className="stepper-unit" aria-hidden={!unit}>
          {unit}
        </span>
      </div>
    </div>
  );
}

const THEMES: { value: Theme; label: string }[] = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

const SIZES: { value: BuddySize; label: string }[] = [
  { value: "small", label: "Small" },
  { value: "medium", label: "Medium" },
  { value: "large", label: "Large" },
];

function Options() {
  const { settings, local, ready } = useExtensionState();
  const allSites = useSiteAccess();
  const [calendarError, setCalendarError] = useState<string | null>(null);
  if (!ready) return null;

  const save = (patch: Partial<Settings>) => void updateSettings(patch);

  async function toggleCalendar() {
    setCalendarError(null);
    const result = await sendCommand({
      type: local.calendarConnected
        ? "calendar/disconnect"
        : "calendar/connect",
    });
    if (!result.ok) setCalendarError(result.error);
  }

  return (
    <main className="options">
      <h1>Plover settings</h1>

      <section>
        <h2>Appearance</h2>
        <div className="segmented" role="radiogroup" aria-label="Appearance">
          {THEMES.map(({ value, label }) => (
            <label key={value} className="segment">
              <input
                type="radio"
                name="theme"
                value={value}
                checked={settings.theme === value}
                onChange={() => save({ theme: value })}
              />
              {label}
            </label>
          ))}
        </div>
        {settings.theme === "system" && (
          <p className="hint">Matches your computer&apos;s setting.</p>
        )}
      </section>

      <section>
        <h2>Timer</h2>
        <div className="stepper-list">
          {NUMBER_FIELDS.map(({ key, label, unit, max }) => (
            <Stepper
              key={key}
              label={label}
              unit={unit}
              value={settings[key]}
              max={max}
              onChange={(n) => save({ [key]: n })}
            />
          ))}
        </div>
        <div className="field">
          <span id="auto-start-label">Start the next block automatically</span>
          <button
            type="button"
            role="switch"
            aria-checked={settings.autoStartWork}
            aria-labelledby="auto-start-label"
            aria-describedby="auto-start-hint"
            className="switch"
            onClick={() => save({ autoStartWork: !settings.autoStartWork })}
          />
        </div>
        <p className="hint" id="auto-start-hint">
          {settings.autoStartWork
            ? "On: Plover starts the next block after a short break, unless you haven't checked in."
            : "Off: Plover waits for you after each break."}
        </p>
      </section>

      <section>
        <h2>Blocked sites</h2>
        <BlockList
          id="blocked-sites"
          inputLabel="Blocked sites"
          items={settings.blocklist}
          onChange={(blocklist) => save({ blocklist })}
          onAdd={(d) =>
            void browser.permissions.request({ origins: [siteOrigin(d)] })
          }
        />
      </section>

      <section>
        <h2>Where Plover appears</h2>
        <div className="field">
          <span id="all-sites-label">Show Plover on all sites</span>
          <button
            type="button"
            role="switch"
            aria-checked={allSites}
            aria-labelledby="all-sites-label"
            className="switch"
            onClick={() =>
              void (allSites
                ? browser.permissions.remove({ origins: [ALL_SITES] })
                : browser.permissions.request({ origins: [ALL_SITES] }))
            }
          />
        </div>
        <div className="field">
          <span>Size on pages</span>
          <div
            className="segmented"
            role="radiogroup"
            aria-label="Size on pages"
          >
            {SIZES.map(({ value, label }) => (
              <label key={value} className="segment">
                <input
                  type="radio"
                  name="buddySize"
                  value={value}
                  checked={settings.buddySize === value}
                  onChange={() => save({ buddySize: value })}
                />
                {label}
              </label>
            ))}
          </div>
        </div>
        <label className="field">
          <input
            type="checkbox"
            checked={settings.hideEverywhere}
            onChange={(e) => save({ hideEverywhere: e.target.checked })}
          />
          Hide the buddy everywhere
        </label>
      </section>

      <section>
        <h2>Sites without the buddy</h2>
        <BlockList
          inputLabel="Sites without the buddy"
          items={settings.hiddenSites}
          onChange={(hiddenSites) => save({ hiddenSites })}
        />
      </section>

      <section>
        <h2>Google Calendar</h2>
        <p>
          {local.calendarConnected
            ? "Connected (read-only)."
            : "Not connected."}
        </p>
        <button type="button" onClick={() => void toggleCalendar()}>
          {local.calendarConnected ? "Disconnect" : "Connect"}
        </button>
        {calendarError && <p role="alert">{calendarError}</p>}
      </section>

      <section>
        <h2>Keyboard shortcut</h2>
        <p>
          Open Plover with Alt+Shift+O. To change it, go to
          chrome://extensions/shortcuts in your browser.
        </p>
      </section>

      <section>
        <h2>Account</h2>
        <button
          type="button"
          onClick={() => void sendCommand({ type: "auth/signOut" })}
        >
          Sign out
        </button>
      </section>
    </main>
  );
}

applyStoredTheme();
const root = document.getElementById("root");
if (root) {
  createRoot(root).render(<Options />);
}
