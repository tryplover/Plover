import { useState } from "react";
import { addDays } from "@/features/stats/days";
import { formatDuration } from "@/features/tasks/history";
import { plural } from "@/features/tasks/parking";
import {
  dailyFocus,
  focusByTask,
  type DayFocus,
  type StatsRange,
} from "@/features/stats/stats";
import type { Session } from "@/shared/types";
import { Icon } from "@/ui/components/Icon";
import { DayBars } from "./day-bars";

const DAYS_IN_WEEK = 7;

function visibleDayCount(range: StatsRange, now: number): number {
  if (range === "today") return 1;
  if (range === "week") return new Date(now).getDay() || DAYS_IN_WEEK;
  return DAYS_IN_WEEK;
}

function WeekPager({
  first,
  end,
  hasEarlier,
  hasLater,
  onShift,
}: {
  first: number;
  end: number;
  hasEarlier: boolean;
  hasLater: boolean;
  onShift: (weeks: number) => void;
}) {
  return (
    <nav className="pager week-pager" aria-label="Week">
      <button
        type="button"
        className="plover-btn-secondary"
        disabled={!hasEarlier}
        onClick={() => onShift(1)}
      >
        <Icon name="chevron-up" />
        Previous week
      </button>
      <span className="history-summary">
        {new Date(first).toLocaleDateString()} –{" "}
        {new Date(end).toLocaleDateString()}
      </span>
      <button
        type="button"
        className="plover-btn-secondary"
        disabled={!hasLater}
        onClick={() => onShift(-1)}
      >
        Next week
        <Icon name="chevron-down" />
      </button>
    </nav>
  );
}

function ByTask({ sessions, day }: { sessions: Session[]; day: DayFocus }) {
  const rows = focusByTask(sessions, day.dayStart, day.dayEnd);
  return (
    <section className="by-task-section">
      <hr className="plover-divider" />
      <h3 className="plover-card-title">By task</h3>
      {rows.length === 0 ? (
        <p className="by-task-empty">No focus this day.</p>
      ) : (
        <ul className="by-task">
          {rows.map((row) => (
            <li key={row.taskId ?? "untitled"}>
              <span className="by-task-title" title={row.title}>
                {row.title}
              </span>
              <span className="by-task-value">
                {row.blocks > 0
                  ? `${formatDuration(row.focusMs)} · ${plural(row.blocks, "block")}`
                  : formatDuration(row.focusMs)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function DayDetail({ sessions, day }: { sessions: Session[]; day: DayFocus }) {
  const fullDate = new Date(day.dayStart).toLocaleDateString(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
  });
  return (
    <>
      <p className="day-detail" aria-live="polite">
        <span className="day-detail-date">{fullDate}</span>
        {` · ${formatDuration(day.focusMs)} focus · ${plural(day.pomodoros, "Pomodoro")}`}
      </p>
      <ByTask sessions={sessions} day={day} />
    </>
  );
}

function DayTable({ days }: { days: DayFocus[] }) {
  return (
    <table className="history-sr">
      <caption>Focus time per day</caption>
      <tbody>
        {days.map((day) => (
          <tr key={day.dayStart}>
            <th scope="row">{day.label}</th>
            <td>{formatDuration(day.focusMs)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function DayChart({
  sessions,
  now,
  range,
}: {
  sessions: Session[];
  now: number;
  range: StatsRange;
}) {
  const [offset, setOffset] = useState(0);
  const end = addDays(now, -offset);
  const count = visibleDayCount(range, now);
  const days = dailyFocus(sessions, end, count);
  const first = addDays(end, 1 - count);
  const [selected, setSelected] = useState(days.length - 1);
  const selectedDay = days[selected];

  function shiftWeeks(weeks: number) {
    setOffset(offset + weeks * DAYS_IN_WEEK);
    setSelected(DAYS_IN_WEEK - 1);
  }

  return (
    <section className="plover-card">
      <h2 className="plover-card-title">Daily focus</h2>
      {range === "all" && (
        <WeekPager
          first={first}
          end={end}
          hasEarlier={sessions.some((session) => session.startedAt < first)}
          hasLater={offset > 0}
          onShift={shiftWeeks}
        />
      )}
      {count > 1 && (
        <DayBars days={days} selected={selected} onSelect={setSelected} />
      )}
      {selectedDay && <DayDetail sessions={sessions} day={selectedDay} />}
      <DayTable days={days} />
    </section>
  );
}
