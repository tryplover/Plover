import { FREE_PLAN, type Plan, type PlanState } from "@/features/plan/limits";
import type { Stopwatch } from "@/features/stopwatch/time";
import { IDLE_TIMER } from "@/features/timer/machine";
import type {
  RunningPhase,
  TimerConfig,
  TimerPhase,
  TimerState,
} from "@/features/timer/types";
import type { UsageEvent, UsageProps } from "@/features/usage/events";
import { parseUnlockGoal } from "@/features/unlock/steps";
import {
  isRecord,
  parseAll,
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
  BuddyCorner,
  BuddySize,
  CalendarEvent,
  LocalState,
  ParkedTimer,
  Session,
  Settings,
  Step,
  Task,
  TimerPreset,
  Theme,
  Transient,
  Unlock,
  UnlockStep,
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
    buddyCorner: parseOneOf<BuddyCorner>({
      "top-left": true,
      "top-right": true,
      "bottom-left": true,
      "bottom-right": true,
    }),
    buddySize: parseOneOf<BuddySize>({
      small: true,
      medium: true,
      large: true,
    }),
    hiddenSites: parseStringArray,
    hideEverywhere: parseBoolean,
    theme: parseOneOf<Theme>({ system: true, light: true, dark: true }),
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

const parseRunningPhase = parseOneOf<RunningPhase>({
  work: true,
  shortBreak: true,
  longBreak: true,
});

const parseSession = parseObject<Session>(
  {
    mode: parseOptional(
      parseOneOf<NonNullable<Session["mode"]>>({ stopwatch: true }),
    ),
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

export const TIMER_PHASES = {
  idle: true,
  work: true,
  shortBreak: true,
  longBreak: true,
} satisfies Record<TimerPhase, true>;

const parseTimer = parseObject<TimerState>(
  {
    phase: parseOneOf<TimerPhase>(TIMER_PHASES),
    phaseEndsAt: parseNumber,
    blocksCompleted: parseNumber,
    pausedAt: parseNullableNumber,
  },
  IDLE_TIMER,
);

export const DEFAULT_FOCUS: LocalState["focus"] = {
  on: false,
  startedAt: null,
  heldSites: [],
  unlocksUsed: 0,
  unlock: null,
};

function parseUnlockStep(raw: unknown): UnlockStep | undefined {
  if (!isRecord(raw)) return undefined;
  switch (raw.kind) {
    case "wait": {
      const seconds = parseNumber(raw.seconds);
      return seconds === undefined ? undefined : { kind: "wait", seconds };
    }
    case "copy": {
      const text = parseString(raw.text);
      return text === undefined ? undefined : { kind: "copy", text };
    }
    case "sum": {
      const left = parseNumber(raw.left);
      const right = parseNumber(raw.right);
      return left === undefined || right === undefined
        ? undefined
        : { kind: "sum", left, right };
    }
    default:
      return undefined;
  }
}

const parseUnlock = parseObject<Unlock>(
  {
    goal: parseUnlockGoal,
    steps: parseAll(parseUnlockStep),
    total: parseNumber,
    stepStartedAt: parseNumber,
  },
  {},
);

const parseFocus = parseObject<LocalState["focus"]>(
  {
    on: parseBoolean,
    startedAt: parseNullableNumber,
    heldSites: parseStringArray,
    unlocksUsed: parseNumber,
    unlock: parseNullable(parseUnlock),
  },
  DEFAULT_FOCUS,
);

export function focusWithLegacyBlocking(
  focus: LocalState["focus"],
  legacyBlockingOn: unknown,
  now: number,
): LocalState["focus"] {
  if (focus.on || parseBoolean(legacyBlockingOn) !== true) return focus;
  return { ...DEFAULT_FOCUS, on: true, startedAt: now };
}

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
    plan: parseOneOf<Plan>({ free: true, paid: true }),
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
  transient: parseTransient,
  justFiveUntil: parseNullableNumber,
  needsSignIn: parseBoolean,
  calendar: parseCalendarCache,
  calendarConnected: parseBoolean,
  siteBannerDismissedUntil: parseNumber,
  peeks: parseNumberRecord,
  calendarHintDismissed: parseBoolean,
  trialNoticeOwner: parseNullableString,
  trialSeen: parseBoolean,
  trialEndNoticeDismissed: parseBoolean,
  dragHintSeen: parseBoolean,
  plan: parsePlan,
  usage: parseUsage,
};
