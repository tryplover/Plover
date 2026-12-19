import type { Session } from "@/shared/types";
import { cycleKeyOf } from "./cycles";

const CSV_HEADER =
  "cycle_id,phase,task,started_at,ended_at,paused_ms,completed,skipped";

function csvField(value: string): string {
  return /[",\n\r]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

function csvRow(session: Session, cycleKey: string): string {
  return [
    cycleKey,
    session.mode ?? session.phase,
    session.taskTitle ?? "",
    new Date(session.startedAt).toISOString(),
    new Date(session.endedAt).toISOString(),
    String(session.pausedMs ?? 0),
    String(session.completed),
    String(session.skipped ?? false),
  ]
    .map(csvField)
    .join(",");
}

export function toCsv(sessions: Session[]): string {
  const keyOf = cycleKeyOf(sessions);
  return [
    CSV_HEADER,
    ...sessions.map((session) => csvRow(session, keyOf(session))),
  ].join("\n");
}
