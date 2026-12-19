import { Segmented } from "@/ui/components/Segmented";
import { Fragment, useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { browser } from "wxt/browser";
import {
  FREE_LIMITS,
  clampWorkMinutes,
  isOverLimit,
  isOnTrial,
  isPaid,
  PRO_PRICE,
} from "@/features/plan/limits";
import { ALL_SITES, siteOrigin } from "@/features/site-access/origins";
import { sendCommand } from "@/shared/messages";
import { clampInput, SETTING_RANGES } from "@/shared/number-input";
import { updateSettings } from "@/shared/storage";
import type { BuddySize, Settings, Theme } from "@/shared/types";
import { BlockList } from "@/ui/components/BlockList";
import { Icon } from "@/ui/components/Icon";
import { Room } from "@/ui/components/Room";
import {
  UpgradeNote,
  blockLimitProps,
  openPricing,
} from "@/ui/components/UpgradeNote";
import { useExtensionState } from "@/ui/hooks/useExtensionState";
import { useSiteAccess } from "@/ui/hooks/useSiteAccess";
import { applyStoredTheme } from "@/ui/theme";
import "@/ui/base.css";
import { proPreview } from "@/shared/preview";
import { Presets } from "./Presets";
import "./options.css";

type NumberKey = keyof typeof SETTING_RANGES;

const NUMBER_FIELDS: { key: NumberKey; label: string; unit: string }[] = [
  { key: "workMinutes", label: "Work block", unit: "min" },
  { key: "shortBreakMinutes", label: "Short break", unit: "min" },
  { key: "longBreakMinutes", label: "Long break", unit: "min" },
  { key: "blocksPerLongBreak", label: "Blocks before a long break", unit: "" },
  { key: "focusNudgeMinutes", label: "Focus nudge every", unit: "min" },
];

function Stepper({
  label,
  unit,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const [said, setSaid] = useState("");
  const id = useId();
  const commit = (raw: string) => {
    setDraft(null);
    const n = clampInput(raw, min, max);
    if (n !== value) onChange(n);
  };
  const spoken = (n: number) =>
    unit === "min" ? `${n} ${n === 1 ? "minute" : "minutes"}` : String(n);
  const step = (n: number) => {
    onChange(n);
    setSaid(spoken(n));
  };
  return (
    <div className="settings-row">
      <label htmlFor={id} className="settings-title">
        {label}
      </label>
      <div className="stepper">
        <button
          type="button"
          className="stepper-btn"
          aria-label={`Decrease ${label.toLowerCase()}`}
          tabIndex={-1}
          disabled={value <= min}
          onClick={() => step(Math.max(min, value - 1))}
        >
          <Icon name="minus" size={20} strokeWidth={2.5} />
        </button>
        <input
          id={id}
          type="text"
          inputMode="numeric"
          role="spinbutton"
          aria-valuenow={value}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuetext={spoken(value)}
          value={draft ?? String(value)}
          onChange={(e) => setDraft(e.target.value.replace(/\D/g, ""))}
          onBlur={(e) => commit(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "ArrowUp" || e.key === "ArrowDown") {
              e.preventDefault();
              const by = e.key === "ArrowUp" ? 1 : -1;
              onChange(clampInput(String(value + by), min, max));
            }
            if (e.key === "Home" || e.key === "End") {
              e.preventDefault();
              onChange(e.key === "Home" ? min : max);
            }
          }}
        />
        <button
          type="button"
          className="stepper-btn"
          aria-label={`Increase ${label.toLowerCase()}`}
          tabIndex={-1}
          disabled={value >= max}
          onClick={() => step(Math.min(max, value + 1))}
        >
          <Icon name="plus" size={20} strokeWidth={2.5} />
        </button>
        <span className="stepper-unit" aria-hidden>
          {unit}
        </span>
        <span className="plover-sr" aria-live="polite">
          {said}
        </span>
      </div>
    </div>
  );
}

function Toggle({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: () => void;
}) {
  const id = useId();
  return (
    <label className="plover-toggle settings-row">
      <span className="plover-toggle-text">
        <span id={`${id}-label`} className="plover-toggle-title">
          {label}
        </span>
        {description && (
          <span id={`${id}-desc`} className="plover-toggle-desc">
            {description}
          </span>
        )}
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        aria-checked={checked}
        onChange={onChange}
        aria-labelledby={`${id}-label`}
        aria-describedby={description ? `${id}-desc` : undefined}
      />
    </label>
  );
}

function Section({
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

const WORK_PRESETS: { value: number; label: string }[] =
  FREE_LIMITS.workMinutePresets.map((m) => ({ value: m, label: `${m} min` }));

const HEADS_UP: { value: number; label: string }[] = [
  { value: 5, label: "5 min" },
  { value: 10, label: "10 min" },
  { value: 0, label: "Off" },
];

const FLOOR_Y = 66;

const SECTIONS = [
  { id: "focus", title: "Focus" },
  { id: "blocking", title: "Blocking" },
  { id: "appears", title: "Where Plover appears" },
  { id: "calendar", title: "Calendar" },
  { id: "appearance", title: "Appearance" },
  { id: "shortcut", title: "Keyboard shortcut" },
  { id: "plan", title: "Plan" },
  { id: "account", title: "Account" },
] as const;

type SectionId = (typeof SECTIONS)[number]["id"];

function sectionFromHash(): SectionId {
  const id = location.hash.slice(1);
  if (id === "blocked-sites") return "blocking";
  return SECTIONS.find((s) => s.id === id)?.id ?? "focus";
}

function useSection(): SectionId {
  const [section, setSection] = useState(sectionFromHash);
  useEffect(() => {
    const onChange = () => setSection(sectionFromHash());
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return section;
}

function useShortcut(): string | null {
  const [shortcut, setShortcut] = useState<string | null>(null);
  useEffect(() => {
    void browser.commands.getAll().then((all) => {
      setShortcut(
        all.find((c) => c.name === "_execute_action")?.shortcut || "Not set",
      );
    });
  }, []);
  return shortcut;
}

function checkedLabel(checkedAt: number): string {
  if (checkedAt === 0) return "Not checked yet.";
  return `Checked ${new Date(checkedAt).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  })}.`;
}

function PlanSection({
  plan,
  checkedAt,
  trialEndsAt,
  active,
}: {
  plan: "free" | "paid";
  checkedAt: number;
  trialEndsAt: number | null;
  active: boolean;
}) {
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [now] = useState(Date.now);
  const onTrial = isOnTrial(trialEndsAt, now);
  const paid = isPaid(plan) && !onTrial;

  async function refresh() {
    setBusy(true);
    setStatus("Checking…");
    const result = await sendCommand({ type: "plan/refresh" });
    setBusy(false);
    setStatus(result.ok ? "Up to date." : "Couldn't check. Try again later.");
  }

  return (
    <Section id="plan" title="Plan" active={active}>
      <div className="settings-rows">
        <div className="settings-row">
          <span className="settings-text">
            <span className="settings-title">
              {onTrial && trialEndsAt !== null
                ? `Plover Pro trial · ends ${new Date(trialEndsAt).toLocaleDateString(undefined, { dateStyle: "medium" })}`
                : paid
                  ? "Plover Pro"
                  : "Plover Free"}
            </span>
            <span className="settings-sub">
              {onTrial
                ? `Pro is free for now. After the trial: ${PRO_PRICE.monthly}/month or ${PRO_PRICE.yearly}/year.`
                : paid
                  ? "Block as many sites as you like and set any block length."
                  : `Up to ${FREE_LIMITS.maxBlockedSites} blocked sites, and ${FREE_LIMITS.workMinutePresets.join(" or ")}-minute blocks. Plover Pro is ${PRO_PRICE.monthly}/month or ${PRO_PRICE.yearly}/year.`}
            </span>
          </span>
          <button
            type="button"
            className="plover-btn-secondary"
            onClick={openPricing}
          >
            {paid ? "Manage plan" : "Upgrade"}
          </button>
        </div>
        <div className="settings-row">
          <span className="settings-text">
            <span className="settings-title">Just upgraded?</span>
            <span className="settings-sub" aria-live="polite">
              {status ?? checkedLabel(checkedAt)}
            </span>
          </span>
          <button
            type="button"
            className="plover-btn-secondary"
            disabled={busy}
            onClick={() => void refresh()}
          >
            Refresh
          </button>
        </div>
      </div>
    </Section>
  );
}

function Options() {
  const { settings, local, ready } = useExtensionState();
  const allSites = useSiteAccess();
  const shortcut = useShortcut();
  const section = useSection();
  const shownBefore = useRef<SectionId | null>(null);
  const [calendarError, setCalendarError] = useState<string | null>(null);
  useEffect(() => {
    if (!ready) return;
    const title = SECTIONS.find((s) => s.id === section)?.title;
    document.title = `${title} · Plover settings`;
    if (shownBefore.current && shownBefore.current !== section) {
      window.scrollTo(0, 0);
      document
        .getElementById(`${section}-title`)
        ?.focus({ preventScroll: true });
    }
    shownBefore.current = section;
  }, [ready, section]);
  useEffect(() => {
    void sendCommand({ type: "plan/refresh" });
  }, []);
  if (!ready) return null;

  const { plan } = local.plan;
  const workCapped = isOverLimit(plan, {
    blocklist: settings.blocklist,
    workMinutes: settings.workMinutes,
  }).workMinutes;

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
    <div className="plover-page options">
      <div className="options-layout">
        <nav className="settings-nav" aria-label="Settings sections">
          {SECTIONS.map(({ id, title }) => (
            <a
              key={id}
              href={`#${id}`}
              aria-current={id === section ? "page" : undefined}
            >
              {title}
            </a>
          ))}
        </nav>
        <Room floorY={FLOOR_Y} className="options-room">
          <h1 className="plover-page-title">Settings</h1>
          <main className="settings-main">
            <Section id="focus" title="Focus" active={section === "focus"}>
              <div className="settings-rows">
                {NUMBER_FIELDS.map(({ key, label, unit }) =>
                  key === "workMinutes" && !isPaid(plan) ? (
                    <Fragment key={key}>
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
                    </Fragment>
                  ) : (
                    <Stepper
                      key={key}
                      label={label}
                      unit={unit}
                      value={settings[key]}
                      min={SETTING_RANGES[key].min}
                      max={SETTING_RANGES[key].max}
                      onChange={(n) => save({ [key]: n })}
                    />
                  ),
                )}
                <Toggle
                  label="Start the next block automatically"
                  description={
                    settings.autoStartWork
                      ? "Plover starts the next block after a short break, unless you haven't checked in."
                      : "Plover waits for you after each break."
                  }
                  checked={settings.autoStartWork}
                  onChange={() =>
                    save({ autoStartWork: !settings.autoStartWork })
                  }
                />
              </div>
              {proPreview && !local.needsSignIn && (
                <Presets
                  items={local.presets}
                  idle={local.timer.phase === "idle"}
                />
              )}
            </Section>

            <Section
              id="blocking"
              title="Blocking"
              active={section === "blocking"}
            >
              <BlockList
                id="blocked-sites"
                inputLabel="Blocked sites"
                items={settings.blocklist}
                {...blockLimitProps(plan, settings.blocklist.length)}
                onChange={(blocklist) => save({ blocklist })}
                onAdd={(d) =>
                  void browser.permissions.request({ origins: [siteOrigin(d)] })
                }
              />
            </Section>

            <Section
              id="appears"
              title="Where Plover appears"
              active={section === "appears"}
            >
              <div className="settings-rows">
                <Toggle
                  label="Show Plover on all sites"
                  checked={allSites}
                  onChange={() =>
                    void (allSites
                      ? browser.permissions.remove({ origins: [ALL_SITES] })
                      : browser.permissions.request({ origins: [ALL_SITES] }))
                  }
                />
                <Toggle
                  label="Hide the buddy everywhere"
                  checked={settings.hideEverywhere}
                  onChange={() =>
                    save({ hideEverywhere: !settings.hideEverywhere })
                  }
                />
                <div className="settings-row">
                  <span className="settings-title">Size on pages</span>
                  <Segmented
                    name="buddySize"
                    label="Size on pages"
                    options={SIZES}
                    value={settings.buddySize}
                    onChange={(buddySize) => save({ buddySize })}
                  />
                </div>
              </div>
              <h3 className="settings-subhead">Sites without the buddy</h3>
              <BlockList
                inputLabel="Sites without the buddy"
                items={settings.hiddenSites}
                onChange={(hiddenSites) => save({ hiddenSites })}
              />
            </Section>

            <Section
              id="calendar"
              title="Calendar"
              active={section === "calendar"}
            >
              <div className="settings-rows">
                <div className="settings-row">
                  <span className="settings-text">
                    <span className="settings-title">Google Calendar</span>
                    <span className="settings-sub">
                      {local.calendarConnected
                        ? "Connected (read-only)."
                        : "Not connected."}
                    </span>
                  </span>
                  <button
                    type="button"
                    className="plover-btn-secondary"
                    onClick={() => void toggleCalendar()}
                  >
                    {local.calendarConnected ? "Disconnect" : "Connect"}
                  </button>
                </div>
                <div className="settings-row">
                  <span className="settings-title">
                    Warn me before meetings
                  </span>
                  <Segmented
                    name="headsUp"
                    label="Warn me before meetings"
                    options={HEADS_UP}
                    value={settings.headsUpMinutes}
                    onChange={(headsUpMinutes) => save({ headsUpMinutes })}
                  />
                </div>
              </div>
              {calendarError && <p role="alert">{calendarError}</p>}
            </Section>

            <Section
              id="appearance"
              title="Appearance"
              active={section === "appearance"}
            >
              <div className="settings-rows">
                <div className="settings-row">
                  <span className="settings-text">
                    <span className="settings-title">Theme</span>
                    {settings.theme === "system" && (
                      <span className="settings-sub">
                        Matches your computer&apos;s setting.
                      </span>
                    )}
                  </span>
                  <Segmented
                    name="theme"
                    label="Appearance"
                    options={THEMES}
                    value={settings.theme}
                    onChange={(theme) => save({ theme })}
                  />
                </div>
              </div>
            </Section>

            <Section
              id="shortcut"
              title="Keyboard shortcut"
              active={section === "shortcut"}
            >
              <div className="settings-rows">
                <div className="settings-row">
                  <span className="settings-text">
                    <span className="settings-title">Open Plover</span>
                    <span className="settings-sub" aria-live="polite">
                      {shortcut ?? ""}
                    </span>
                  </span>
                  <button
                    type="button"
                    className="plover-btn-secondary"
                    onClick={() =>
                      void browser.tabs.create({
                        url: "chrome://extensions/shortcuts",
                      })
                    }
                  >
                    Change shortcut
                  </button>
                </div>
              </div>
            </Section>

            <PlanSection
              plan={plan}
              checkedAt={local.plan.checkedAt}
              trialEndsAt={local.plan.trialEndsAt ?? null}
              active={section === "plan"}
            />

            <Section
              id="account"
              title="Account"
              active={section === "account"}
            >
              <div className="settings-rows">
                <div className="settings-row">
                  {local.needsSignIn ? (
                    <span className="settings-text">
                      <span className="settings-title">Not signed in</span>
                      <span className="settings-sub">
                        Sign in from the Plover popup.
                      </span>
                    </span>
                  ) : (
                    <>
                      <span className="settings-title">
                        Signed in to Plover
                      </span>
                      <button
                        type="button"
                        className="plover-btn-secondary"
                        onClick={() =>
                          void sendCommand({ type: "auth/signOut" })
                        }
                      >
                        Sign out
                      </button>
                    </>
                  )}
                </div>
                <Toggle
                  label="Share usage stats"
                  description="Which features you use and when, never your tasks or sites."
                  checked={settings.shareUsage}
                  onChange={() => save({ shareUsage: !settings.shareUsage })}
                />
              </div>
            </Section>
          </main>
        </Room>
      </div>
    </div>
  );
}

applyStoredTheme();
void sendCommand({ type: "usage/opened", surface: "options" });
const root = document.getElementById("root");
if (root) {
  createRoot(root).render(<Options />);
}
