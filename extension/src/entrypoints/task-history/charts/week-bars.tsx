import { addDays } from "@/features/stats/days";
import { date, duration } from "../insights-format";

export interface WeekBar {
  from: number;
  focusMs: number;
}

export function WeekBars({ weeks }: { weeks: WeekBar[] }) {
  const scale = Math.max(...weeks.map((week) => week.focusMs), 1);
  return (
    <ol className="insight-weeks" aria-label="Last four complete weeks">
      {weeks.map((week) => (
        <li key={week.from}>
          <span>
            {date(week.from)} – {date(addDays(week.from, 6))}
          </span>
          <span className="week-track">
            <span style={{ width: (week.focusMs / scale) * 100 + "%" }} />
          </span>
          <strong>{duration(week.focusMs)}</strong>
        </li>
      ))}
    </ol>
  );
}
