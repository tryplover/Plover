import { useEffect, useState } from "react";
import type { BuddySnapshot } from "@/features/buddy/buddy-state";
import { remainingSeconds } from "@/features/timer/machine";
import { formatClock } from "@/features/timer/clock";
import { formatStopwatch } from "@/features/stopwatch/time";

function useNow(running: boolean, restart: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const sync = () => setNow(Date.now());
    const first = setTimeout(sync, 0);
    const id = running ? setInterval(sync, 1000) : undefined;
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [running, restart]);
  return now;
}

function TimeLabel({
  label,
  phase,
  aria,
}: {
  label: string;
  phase: string;
  aria: string;
}) {
  return (
    <span className="plover-player-time" role="timer" aria-label={aria}>
      <span className="plover-player-clock" aria-hidden="true">
        {label}
      </span>
      <span className="plover-player-phase" aria-hidden="true">
        {phase}
      </span>
    </span>
  );
}

export function PlayerTime({
  clock,
}: {
  clock: NonNullable<BuddySnapshot["clock"]>;
}) {
  const paused = clock.pausedAt !== null;
  const now = useNow(!paused, clock.phaseEndsAt);
  const seconds = remainingSeconds({ ...clock, blocksCompleted: 0 }, now);
  const label =
    seconds >= 60 ? `${Math.ceil(seconds / 60)} min` : `${seconds}s`;
  const isWork = clock.phase === "work";
  return (
    <TimeLabel
      label={label}
      phase={paused ? "Paused" : isWork ? "Focus" : "Break"}
      aria={`${isWork ? "Focus block" : "Break"}, ${formatClock(seconds)} left${paused ? ", paused" : ""}`}
    />
  );
}

export function StopwatchTime({
  stopwatch,
}: {
  stopwatch: NonNullable<BuddySnapshot["stopwatch"]>;
}) {
  const paused = stopwatch.pausedAt !== null;
  const time = formatStopwatch(stopwatch, useNow(!paused, stopwatch.startedAt));
  return (
    <TimeLabel
      label={time}
      phase={paused ? "Paused" : "Stopwatch"}
      aria={`Stopwatch, ${time}${paused ? ", paused" : ""}`}
    />
  );
}
