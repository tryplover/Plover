import type { BuddySnapshot } from "@/features/buddy/buddy-state";
import { TIMER_PHASES } from "@/shared/local-parsers";
import type { TimerPhase } from "@/features/timer/types";
import type { BuddyAnimationState } from "@/shared/types";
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
    phase: parseOneOf<TimerPhase>(TIMER_PHASES),
    phaseEndsAt: parseNumber,
    pausedAt: parseNullable(parseNumber),
  },
  {},
);

export const parseBuddySnapshot: Parser<BuddySnapshot> = parseObject(
  {
    buddyState: parseOneOf<BuddyAnimationState>({
      idle: true,
      working: true,
      break: true,
      focus: true,
      nudging: true,
      celebrating: true,
    }),
    nudgeText: parseNullable(parseString),
    checkInPending: parseBoolean,
    awaitingStart: parseBoolean,
    dragHintSeen: parseBoolean,
    clock: parseNullable(parseClock),
  },
  {},
);
