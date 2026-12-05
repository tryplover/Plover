export function clampInput(raw: string, min: number, max: number): number {
  const n = Math.floor(Number(raw.trim()));
  if (raw.trim() === "" || !Number.isFinite(n) || n < min) return min;
  return Math.min(n, max);
}

export const SETTING_RANGES = {
  workMinutes: { min: 5, max: 90 },
  shortBreakMinutes: { min: 1, max: 30 },
  longBreakMinutes: { min: 1, max: 60 },
  blocksPerLongBreak: { min: 1, max: 10 },
  focusNudgeMinutes: { min: 5, max: 60 },
} as const;
