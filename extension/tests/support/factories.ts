import type { Session, Task } from "@/shared/types";

const POMODORO_MS = 25 * 60_000;

export function makeTask(overrides: Partial<Task> & { id: string }): Task {
  return {
    title: overrides.id,
    steps: [],
    createdAt: 0,
    doneAt: null,
    ...overrides,
  };
}

export function makeSession(overrides: Partial<Session> = {}): Session {
  const startedAt = overrides.startedAt ?? 1000;
  return {
    id: String(startedAt),
    taskId: null,
    phase: "work",
    startedAt,
    endedAt: startedAt + POMODORO_MS,
    completed: true,
    ...overrides,
  };
}
