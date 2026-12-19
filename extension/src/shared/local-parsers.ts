import { FREE_PLAN, type PlanState } from "@/features/plan/limits";
import type { Stopwatch } from "@/features/stopwatch/time";
import { IDLE_TIMER } from "@/features/timer/machine";
import type { TimerConfig, TimerState } from "@/features/timer/types";
import type { UsageEvent, UsageProps } from "@/features/usage/events";
import {
  isRecord,
  parseArray,
  parseBoolean,
  parseNullable,
  parseNumber,
  parseNumberRecord,
  parseObject,
  parseOneOf,
  parseOptional,
  parseString,
  parseStringArray,
  type Parser,
} from "@/shared/parse";
import type {
  CalendarEvent,
  LocalState,
  ParkedTimer,
  Session,
  Settings,
  Step,
  Task,
  TimerPreset,
  Transient,
} from "@/shared/types";

const parseNullableString = parseNullable(parseString);
const parseNullableNumber = parseNullable(parseNumber);

export const SETTINGS_PARSERS: { [K in keyof Settings]: Parser<Settings[K]> } =
  {
    workMinutes: parseNumber,
    shortBreakMinutes: parseNumber,
    longBreakMinutes: parseNumber,
    blocksPerLongBreak: parseNumber,
    focusNudgeMinutes: parseNumber,
    headsUpMinutes: parseNumber,
    blocklist: parseStringArray,
    buddyCorner: parseOneOf([
      "top-left",
      "top-right",
      "bottom-left",
      "bottom-right",
    ]),
    buddySize: parseOneOf(["small", "medium", "large"]),
    hiddenSites: parseStringArray,
    hideEverywhere: parseBoolean,
    theme: parseOneOf(["system", "light", "dark"]),
    autoStartWork: parseBoolean,
    shareUsage: parseBoolean,
  };

const DEFAULT_TIMER_CONFIG: TimerConfig = {
  workMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  blocksPerLongBreak: 4,
};

const parseTimerConfig = parseObject<TimerConfig>(
  {
    workMinutes: parseNumber,
    shortBreakMinutes: parseNumber,
    longBreakMinutes: parseNumber,
    blocksPerLongBreak: parseNumber,
  },
  DEFAULT_TIMER_CONFIG,
);

const parsePreset = parseObject<TimerPreset>(
  { id: parseString, name: parseString, config: parseTimerConfig },
  { name: "", config: DEFAULT_TIMER_CONFIG },
);

const parseStopwatch = parseObject<Stopwatch>(
  {
    taskId: parseNullableString,
    taskTitle: parseNullableString,
    startedAt: parseNumber,
    pausedAt: parseNullableNumber,
    pausedMs: parseNumber,
  },
  { taskId: null, taskTitle: null, pausedAt: null, pausedMs: 0 },
);

const parseStep = parseObject<Step>(
  { id: parseString, title: parseString, done: parseBoolean },
  { title: "", done: false },
);

const parseParked = parseObject<ParkedTimer>(
  {
    remainingMs: parseNumber,
    blocksCompleted: parseNumber,
    parkedAt: parseNumber,
  },
  { blocksCompleted: 0, parkedAt: 0 },
);

const parseTask = parseObject<Task>(
  {
    id: parseString,
    title: parseString,
    steps: parseArray(parseStep),
    createdAt: parseNumber,
    doneAt: parseNullableNumber,
    parked: parseOptional(parseNullable(parseParked)),
    lastActiveAt: parseOptional(parseNumber),
  },
  { title: "", steps: [], createdAt: 0, doneAt: null },
);

const parseRunningPhase = parseOneOf(["work", "shortBreak", "longBreak"]);

const parseSession = parseObject<Session>(
  {
    mode: parseOptional(parseOneOf(["stopwatch"])),
    id: parseString,
    taskId: parseNullableString,
    phase: parseRunningPhase,
    startedAt: parseNumber,
    endedAt: parseNumber,
    completed: parseBoolean,
    cycleId: parseOptional(parseString),
    pausedMs: parseOptional(parseNumber),
    taskTitle: parseOptional(parseNullableString),
    skipped: parseOptional(parseBoolean),
  },
  { taskId: null, phase: "work", startedAt: 0, endedAt: 0, completed: false },
);

const parseTimer = parseObject<TimerState>(
  {
    phase: parseOneOf(["idle", "work", "shortBreak", "longBreak"]),
    phaseEndsAt: parseNumber,
    blocksCompleted: parseNumber,
    pausedAt: parseNullableNumber,
  },
  IDLE_TIMER,
);

export const DEFAULT_FOCUS: LocalState["focus"] = {
  on: false,
  startedAt: null,
};

const parseFocus = parseObject<LocalState["focus"]>(
  {
    manualBlocking: parseOptional(parseBoolean),
    on: parseBoolean,
    startedAt: parseNullableNumber,
  },
  DEFAULT_FOCUS,
);

export const DEFAULT_TRANSIENT: Transient = {
  checkInPending: false,
  checkInTaskId: null,
  nudgeText: null,
  nudgeUntil: 0,
  celebrateUntil: 0,
  extendOffer: false,
  awaitingStart: false,
};

const parseTransient = parseObject<Transient>(
  {
    checkInPending: parseBoolean,
    checkInTaskId: parseNullableString,
    nudgeText: parseNullableString,
    nudgeUntil: parseNumber,
    celebrateUntil: parseNumber,
    extendOffer: parseBoolean,
    awaitingStart: parseBoolean,
  },
  DEFAULT_TRANSIENT,
);

const parseCalendarEvent = parseObject<CalendarEvent>(
  {
    id: parseString,
    title: parseString,
    start: parseNumber,
    end: parseNumber,
    allDay: parseBoolean,
  },
  { title: "(no title)", start: 0, end: 0, allDay: false },
);

export const DEFAULT_CALENDAR_CACHE: LocalState["calendar"] = {
  events: [],
  fetchedAt: 0,
};

const parseCalendarCache = parseObject<LocalState["calendar"]>(
  { events: parseArray(parseCalendarEvent), fetchedAt: parseNumber },
  DEFAULT_CALENDAR_CACHE,
);

const parsePlan = parseObject<PlanState>(
  {
    plan: parseOneOf(["free", "paid"]),
    checkedAt: parseNumber,
    trialEndsAt: parseNullableNumber,
  },
  FREE_PLAN,
);

function parseUsageProps(raw: unknown): UsageProps | undefined {
  if (!isRecord(raw)) return undefined;
  const props: UsageProps = {};
  for (const [key, value] of Object.entries(raw)) {
    const prop =
      parseString(value) ?? parseNumber(value) ?? parseBoolean(value);
    if (prop !== undefined) props[key] = prop;
  }
  return props;
}

const parseUsageEvent = parseObject<UsageEvent>(
  {
    id: parseString,
    event: parseString,
    props: parseUsageProps,
    at: parseNumber,
    version: parseString,
  },
  { event: "", props: {}, at: 0, version: "" },
);

export const DEFAULT_USAGE: LocalState["usage"] = {
  outbox: [],
  lastOpened: {},
};

const parseUsage = parseObject<LocalState["usage"]>(
  { outbox: parseArray(parseUsageEvent), lastOpened: parseNumberRecord },
  DEFAULT_USAGE,
);

export const LOCAL_PARSERS: {
  [K in keyof LocalState]: Parser<LocalState[K]>;
} = {
  presets: parseArray(parsePreset),
  stopwatch: parseNullable(parseStopwatch),
  tasks: parseArray(parseTask),
  activeTaskId: parseNullableString,
  timer: parseTimer,
  phaseStartedAt: parseNullableNumber,
  cycleId: parseNullableString,
  phasePausedMs: parseNumber,
  sessions: parseArray(parseSession),
  focus: parseFocus,
  blockingOn: parseBoolean,
  transient: parseTransient,
  justFiveUntil: parseNullableNumber,
  needsSignIn: parseBoolean,
  calendar: parseCalendarCache,
  calendarConnected: parseBoolean,
  siteBannerDismissedUntil: parseNumber,
  peeks: parseNumberRecord,
  calendarHintDismissed: parseBoolean,
  dragHintSeen: parseBoolean,
  plan: parsePlan,
  usage: parseUsage,
};
