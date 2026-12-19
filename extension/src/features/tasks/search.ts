import type { Task } from "@/shared/types";

function matchesQuery(task: Task, query: string): boolean {
  return (
    query === "" ||
    task.title.toLowerCase().includes(query) ||
    task.steps.some((step) => step.title.toLowerCase().includes(query))
  );
}

function normalizeQuery(query: string): string {
  return query.trim().toLowerCase();
}

export function vaultSearch(tasks: Task[], query: string): Task[] {
  const needle = normalizeQuery(query);
  return tasks.filter(
    (task) => task.doneAt !== null && matchesQuery(task, needle),
  );
}

export function inProgressTasks(tasks: Task[], query: string): Task[] {
  const needle = normalizeQuery(query);
  return tasks
    .filter((task) => task.doneAt === null && matchesQuery(task, needle))
    .sort(
      (first, second) =>
        (second.lastActiveAt ?? second.createdAt) -
        (first.lastActiveAt ?? first.createdAt),
    );
}

export function paginate<T>(
  items: T[],
  page: number,
  size: number,
): { items: T[]; page: number; pages: number } {
  const pages = Math.max(1, Math.ceil(items.length / size));
  const current = Math.min(Math.max(1, page), pages);
  return {
    items: items.slice((current - 1) * size, current * size),
    page: current,
    pages,
  };
}
