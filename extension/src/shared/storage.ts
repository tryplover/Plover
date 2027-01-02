import { browser } from "wxt/browser";
import { FREE_PLAN } from "@/features/plan/limits";
import { IDLE_TIMER } from "@/features/timer/machine";
import type { TimerConfig } from "@/features/timer/types";
import {
  DEFAULT_CALENDAR_CACHE,
  DEFAULT_FOCUS,
  DEFAULT_TRANSIENT,
  DEFAULT_USAGE,
  focusWithLegacyBlocking,
  LOCAL_PARSERS,
  SETTINGS_PARSERS,
} from "@/shared/local-parsers";
import { isRecord } from "@/shared/parse";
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
  focus: DEFAULT_FOCUS,
  transient: DEFAULT_TRANSIENT,
  justFiveUntil: null,
  needsSignIn: true,
  calendar: DEFAULT_CALENDAR_CACHE,
  calendarConnected: false,
  siteBannerDismissedUntil: 0,
  peeks: {},
  calendarHintDismissed: false,
  trialNoticeOwner: null,
  trialSeen: false,
  trialEndNoticeDismissed: false,
  dragHintSeen: false,
  plan: FREE_PLAN,
  usage: DEFAULT_USAGE,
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

export function parseSettings(raw: unknown): Settings {
  const stored = isRecord(raw) ? raw : {};
  const settings = { ...DEFAULT_SETTINGS };
  for (const key of SETTING_KEYS) assignSetting(settings, key, stored[key]);
  return settings;
}

const SETTING_KEYS = Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[];

function assignSetting<K extends keyof Settings>(
  settings: Settings,
  key: K,
  raw: unknown,
): void {
  settings[key] = SETTINGS_PARSERS[key](raw) ?? settings[key];
}

export async function getSettings(): Promise<Settings> {
  const stored = await browser.storage.sync.get(SETTINGS_KEY);
  return parseSettings(stored[SETTINGS_KEY]);
}

let lastUpdate: Promise<unknown> = Promise.resolve();

// Every setting shares one item, so two saves that overlap would undo each other.
export function updateSettings(patch: Partial<Settings>): Promise<Settings> {
  const update = lastUpdate.then(() => writeSettings(patch));
  lastUpdate = update.catch(() => undefined);
  return update;
}

async function writeSettings(patch: Partial<Settings>): Promise<Settings> {
  const stored = tracked
    ? tracked.raw
    : (await browser.storage.sync.get(SETTINGS_KEY))[SETTINGS_KEY];
  const next = { ...parseSettings(stored), ...patch };
  const raw = { ...(isRecord(stored) ? stored : {}), ...next };
  await browser.storage.sync.set({ [SETTINGS_KEY]: raw });
  if (tracked) tracked = { raw };
  return next;
}

let tracked: { raw: unknown } | null = null;

/**
 * Keeps the stored settings at hand for the page's own saves. A page that is closing can still
 * send a write, but not one that first waits for a read.
 */
export function trackSettings(): () => void {
  let active = true;
  const onChanged = (changes: StorageChanges, area: string) => {
    if (isSettingsChange(changes, area))
      tracked = { raw: changes[SETTINGS_KEY]?.newValue };
  };
  browser.storage.onChanged.addListener(onChanged);
  void browser.storage.sync.get(SETTINGS_KEY).then(
    (stored) => {
      if (active) tracked ??= { raw: stored[SETTINGS_KEY] };
    },
    () => undefined,
  );
  return () => {
    active = false;
    tracked = null;
    browser.storage.onChanged.removeListener(onChanged);
  };
}

function parseLocalValue<K extends keyof LocalState>(
  key: K,
  raw: unknown,
): LocalState[K] {
  const parsed = LOCAL_PARSERS[key](raw);
  return parsed === undefined ? DEFAULT_LOCAL[key] : parsed;
}

export async function getLocal<K extends keyof LocalState>(
  key: K,
): Promise<LocalState[K]> {
  const stored = await browser.storage.local.get(key);
  return parseLocalValue(key, stored[key]);
}

const LOCAL_KEYS = Object.keys(DEFAULT_LOCAL) as (keyof LocalState)[];

function assignLocal<K extends keyof LocalState>(
  state: LocalState,
  key: K,
  raw: unknown,
): void {
  state[key] = parseLocalValue(key, raw);
}

export async function pickLocal<K extends keyof LocalState>(
  keys: readonly K[],
): Promise<Pick<LocalState, K>> {
  const stored = await browser.storage.local.get([...keys]);
  const state = { ...DEFAULT_LOCAL };
  for (const key of keys) assignLocal(state, key, stored[key]);
  return state;
}

export function loadLocalState(): Promise<LocalState> {
  return pickLocal(LOCAL_KEYS);
}

export type StorageChanges = Record<string, { newValue?: unknown }>;

export interface StoredState {
  settings: Settings;
  local: LocalState;
}

export function applyStateChanges(
  state: StoredState,
  changes: StorageChanges,
  area: string,
): StoredState {
  if (isSettingsChange(changes, area))
    return {
      ...state,
      settings: parseSettings(changes[SETTINGS_KEY]?.newValue),
    };
  const local = { ...state.local };
  for (const key of LOCAL_KEYS) {
    const change = changes[key];
    if (change) assignLocal(local, key, change.newValue);
  }
  return { ...state, local };
}

export async function setLocal(patch: Partial<LocalState>): Promise<void> {
  await browser.storage.local.set(patch);
}

const LEGACY_BLOCKING_KEY = "blockingOn";

export async function migrateLegacyLocal(now: number): Promise<void> {
  const stored = await browser.storage.local.get([
    LEGACY_BLOCKING_KEY,
    "focus",
  ]);
  if (stored[LEGACY_BLOCKING_KEY] === undefined) return;
  const focus = parseLocalValue("focus", stored.focus);
  await setLocal({
    focus: focusWithLegacyBlocking(focus, stored[LEGACY_BLOCKING_KEY], now),
  });
  await browser.storage.local.remove(LEGACY_BLOCKING_KEY);
}

export function timerConfig(settings: Settings): TimerConfig {
  return {
    workMinutes: settings.workMinutes,
    shortBreakMinutes: settings.shortBreakMinutes,
    longBreakMinutes: settings.longBreakMinutes,
    blocksPerLongBreak: settings.blocksPerLongBreak,
  };
}
