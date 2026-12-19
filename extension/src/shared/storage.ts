import { browser } from "wxt/browser";
import { FREE_PLAN } from "@/features/plan/limits";
import { IDLE_TIMER } from "@/features/timer/machine";
import type { TimerConfig } from "@/features/timer/types";
import type { LocalState, Settings } from "@/shared/types";

export const DEFAULT_SETTINGS: Settings = {
  workMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  blocksPerLongBreak: 4,
  focusNudgeMinutes: 15,
  headsUpMinutes: 5,
  blocklist: [],
  buddyCorner: "bottom-right",
  buddySize: "medium",
  hiddenSites: [],
  hideEverywhere: false,
  theme: "system",
  autoStartWork: false,
  shareUsage: true,
};

export const DEFAULT_LOCAL: LocalState = {
  presets: [],
  stopwatch: null,
  tasks: [],
  activeTaskId: null,
  timer: IDLE_TIMER,
  phaseStartedAt: null,
  cycleId: null,
  phasePausedMs: 0,
  sessions: [],
  focus: { on: false, startedAt: null },
  blockingOn: false,
  transient: {
    checkInPending: false,
    checkInTaskId: null,
    nudgeText: null,
    nudgeUntil: 0,
    celebrateUntil: 0,
    extendOffer: false,
    awaitingStart: false,
  },
  justFiveUntil: null,
  needsSignIn: true,
  calendar: { events: [], fetchedAt: 0 },
  calendarConnected: false,
  siteBannerDismissedUntil: 0,
  peeks: {},
  calendarHintDismissed: false,
  dragHintSeen: false,
  plan: FREE_PLAN,
  usage: { outbox: [], lastOpened: {} },
};

const SETTINGS_KEY = "settings";

export function isSettingsChange(
  changes: Record<string, unknown>,
  area: string,
): boolean {
  return area === "sync" && SETTINGS_KEY in changes;
}

export function isStateChange(
  changes: Record<string, unknown>,
  area: string,
): boolean {
  if (area === "local")
    return Object.keys(changes).some((key) => key in DEFAULT_LOCAL);
  return isSettingsChange(changes, area);
}

export async function getSettings(): Promise<Settings> {
  const stored = await browser.storage.sync.get(SETTINGS_KEY);
  return {
    ...DEFAULT_SETTINGS,
    ...(stored[SETTINGS_KEY] as Partial<Settings> | undefined),
  };
}

export async function updateSettings(
  patch: Partial<Settings>,
): Promise<Settings> {
  const next = { ...(await getSettings()), ...patch };
  await browser.storage.sync.set({ [SETTINGS_KEY]: next });
  return next;
}

export async function getLocal<K extends keyof LocalState>(
  key: K,
): Promise<LocalState[K]> {
  const stored = await browser.storage.local.get(key);
  return (stored[key] as LocalState[K] | undefined) ?? DEFAULT_LOCAL[key];
}

export async function loadLocalState(): Promise<LocalState> {
  const keys = Object.keys(DEFAULT_LOCAL) as (keyof LocalState)[];
  const stored = (await browser.storage.local.get(keys)) as Partial<LocalState>;
  const out = { ...DEFAULT_LOCAL } as Record<string, unknown>;
  for (const key of keys) {
    if (stored[key] !== undefined) out[key] = stored[key];
  }
  return out as unknown as LocalState;
}

export async function setLocal(patch: Partial<LocalState>): Promise<void> {
  await browser.storage.local.set(patch);
}

export function timerConfig(settings: Settings): TimerConfig {
  return {
    workMinutes: settings.workMinutes,
    shortBreakMinutes: settings.shortBreakMinutes,
    longBreakMinutes: settings.longBreakMinutes,
    blocksPerLongBreak: settings.blocksPerLongBreak,
  };
}
