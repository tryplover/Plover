export interface StopwatchTimes {
  startedAt: number;
  pausedAt: number | null;
  pausedMs: number;
}

export interface Stopwatch extends StopwatchTimes {
  taskId: string | null;
  taskTitle: string | null;
}

export function formatStopwatch(
  watch: StopwatchTimes | null,
  now: number,
): string {
  if (!watch) return "00:00:00";
  const elapsed = Math.max(
    0,
    (watch.pausedAt ?? now) - watch.startedAt - watch.pausedMs,
  );
  const seconds = Math.floor(elapsed / 1000);
  return [
    Math.floor(seconds / 3600),
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  ]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
}
