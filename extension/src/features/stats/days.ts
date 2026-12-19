export function startOfDay(ms: number): number {
  const date = new Date(ms);
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  ).getTime();
}

export function addDays(ms: number, days: number): number {
  const date = new Date(ms);
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + days,
  ).getTime();
}

export function startOfWeek(ms: number): number {
  const today = startOfDay(ms);
  const sinceMonday = (new Date(today).getDay() + 6) % 7;
  return addDays(today, -sinceMonday);
}
