import { useEffect, useState } from "react";
import type { BuddySnapshot } from "@/features/buddy/buddy-state";
import { remainingSeconds } from "@/features/timer/machine";
import { formatClock } from "@/ui/components/TimerControls";

export function PlayerTime({
  clock,
}: {
  clock: NonNullable<BuddySnapshot["clock"]>;
}) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const sync = () => setNow(Date.now());
    const first = setTimeout(sync, 0);
    const id = clock.pausedAt === null ? setInterval(sync, 1000) : undefined;
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [clock.pausedAt, clock.phaseEndsAt]);

  const seconds = remainingSeconds({ ...clock, blocksCompleted: 0 }, now);
  const label =
    seconds >= 60 ? `${Math.ceil(seconds / 60)} min` : `${seconds}s`;
  const isWork = clock.phase === "work";
  const paused = clock.pausedAt !== null;
  const phase = paused ? "Paused" : isWork ? "Focus" : "Break";
  const aria = `${isWork ? "Focus block" : "Break"}, ${formatClock(seconds)} left${paused ? ", paused" : ""}`;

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
