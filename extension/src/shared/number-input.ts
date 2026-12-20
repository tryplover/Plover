export function clampInput(raw: string, min: number, max: number): number {
  const whole = Math.floor(Number(raw.trim()));
  if (raw.trim() === "" || !Number.isFinite(whole) || whole < min) return min;
  return Math.min(whole, max);
}

export const SETTING_RANGES = {
  workMinutes: { min: 5, max: 90 },
  shortBreakMinutes: { min: 1, max: 15 },
  longBreakMinutes: { min: 5, max: 45 },
  blocksPerLongBreak: { min: 1, max: 10 },
  focusNudgeMinutes: { min: 5, max: 60 },
} as const;
