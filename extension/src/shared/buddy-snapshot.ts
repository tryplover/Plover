import type { BuddySnapshot } from "@/features/buddy/buddy-state";
import {
  parseBoolean,
  parseNullable,
  parseNumber,
  parseObject,
  parseOneOf,
  parseString,
  type Parser,
} from "@/shared/parse";

const parseClock = parseObject<NonNullable<BuddySnapshot["clock"]>>(
  {
    phase: parseOneOf(["idle", "work", "shortBreak", "longBreak"]),
    phaseEndsAt: parseNumber,
    pausedAt: parseNullable(parseNumber),
  },
  {},
);

export const parseBuddySnapshot: Parser<BuddySnapshot> = parseObject(
  {
    buddyState: parseOneOf([
      "idle",
      "working",
      "break",
      "focus",
      "nudging",
      "celebrating",
    ]),
    nudgeText: parseNullable(parseString),
    checkInPending: parseBoolean,
    awaitingStart: parseBoolean,
    dragHintSeen: parseBoolean,
    clock: parseNullable(parseClock),
  },
  {},
);
