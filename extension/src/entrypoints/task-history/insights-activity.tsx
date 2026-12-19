import type { KeyboardEvent } from "react";
import type { InsightsSnapshot } from "@/features/stats/insights";
import { plural } from "@/features/tasks/parking";
import { date, duration } from "./insights-format";

type Day = InsightsSnapshot["days"][number];

const KEY_LABELS = ["No focus", "Under 30 min", "30–59 min", "1 h or more"];
const HALF_HOUR_MS = 30 * 60000;
const HOUR_MS = 60 * 60000;

function dayLevel(focusMs: number): number {
  if (focusMs === 0) return 0;
  if (focusMs < HALF_HOUR_MS) return 1;
  return focusMs < HOUR_MS ? 2 : 3;
}

function selectDay(
  event: KeyboardEvent<HTMLButtonElement>,
  index: number,
  length: number,
) {
  const offsets: Record<string, number> = {
    ArrowRight: 1,
    ArrowLeft: -1,
    ArrowUp: -7,
    ArrowDown: 7,
    Home: -index,
    End: length - 1 - index,
  };
  const offset = offsets[event.key];
  if (typeof offset !== "number") return;
  event.preventDefault();
  const target =
    event.currentTarget.parentElement?.querySelectorAll("button")[
      index + offset
    ];
  target?.focus();
  target?.click();
}

function ActivityDay({
  day,
  index,
  total,
  isCurrent,
  onSelect,
}: {
  day: Day;
  index: number;
  total: number;
  isCurrent: boolean;
  onSelect: (dayStart: number) => void;
}) {
  const label = date(day.dayStart) + " · " + duration(day.focusMs);
  return (
    <button
      type="button"
      className="activity-day"
      aria-pressed={isCurrent}
      aria-label={label}
      title={label}
      tabIndex={isCurrent ? 0 : -1}
      onKeyDown={(event) => selectDay(event, index, total)}
      data-level={dayLevel(day.focusMs)}
      onClick={() => onSelect(day.dayStart)}
    >
      {new Date(day.dayStart).getDate()}
    </button>
  );
}

function ActivityMap({
  days,
  current,
  onSelect,
}: {
  days: Day[];
  current: Day;
  onSelect: (dayStart: number) => void;
}) {
  return (
    <div
      className="activity-map"
      role="group"
      aria-label="Select a day to see focus time"
    >
      {days.slice(0, 7).map((day) => (
        <span key={day.dayStart}>{day.label}</span>
      ))}
      {days.map((day, index) => (
        <ActivityDay
          key={day.dayStart}
          day={day}
          index={index}
          total={days.length}
          isCurrent={current.dayStart === day.dayStart}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}

function peakHourLabel(peakHour: number | null): string | null {
  if (peakHour === null) return null;
  return new Date(2000, 0, 1, peakHour).toLocaleTimeString(undefined, {
    hour: "numeric",
  });
}

export function ActivityDetail({
  data,
  current,
  onSelect,
}: {
  data: InsightsSnapshot;
  current: Day;
  onSelect: (dayStart: number) => void;
}) {
  const { days, bestDay, peakHour } = data;
  const hour = peakHourLabel(peakHour);
  if (!bestDay) return null;
  return (
    <>
      <ActivityMap days={days} current={current} onSelect={onSelect} />
      <p className="day-detail" aria-live="polite">
        {current.label}, {date(current.dayStart)} · {duration(current.focusMs)}{" "}
        focused · {plural(current.pomodoros, "Pomodoro")}
      </p>
      <div className="insight-key">
        {KEY_LABELS.map((label, level) => (
          <span key={label}>
            <i data-level={level} aria-hidden="true" />
            {label}
          </span>
        ))}
      </div>
      <hr className="plover-divider" />
      <p>
        Most focus time on {date(bestDay.dayStart)} ·{" "}
        <strong>{duration(bestDay.focusMs)}</strong>
      </p>
      {hour && (
        <p>
          Most sessions started in the hour from <strong>{hour}</strong>.
        </p>
      )}
    </>
  );
}
