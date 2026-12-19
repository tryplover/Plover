import { formatDuration } from "@/features/tasks/history";

export function date(time: number) {
  return new Date(time).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

export function duration(ms: number) {
  return ms > 0 && ms < 60000 ? "<1 m" : formatDuration(ms);
}
