import { useState } from "react";
import type { InsightsSnapshot } from "@/features/stats/insights";
import { dayOffset } from "@/features/stats/stats";
import { FREE_LIMITS } from "@/features/plan/limits";
import { plural } from "@/features/tasks/parking";
import { UpgradeNote } from "@/ui/components/UpgradeNote";
import { ActivityDetail } from "./insights-activity";
import { date, duration } from "./insights-format";

type Week = InsightsSnapshot["weeks"][number];

function PeriodTotals({ data }: { data: InsightsSnapshot }) {
  const { days, activeDays, totalMs } = data;
  return (
    <div className="insight-totals">
      <div className="insight-main">
        <p className="insight-main-value">{duration(totalMs)}</p>
        Total focus time
      </div>
      <div className="insight-sub">
        <p className="insight-sub-value">
          {activeDays} / {days.length}
        </p>
        Active days
      </div>
      <div className="insight-sub">
        <p className="insight-sub-value">{duration(totalMs / days.length)}</p>
        Daily average
      </div>
    </div>
  );
}

function PeriodPager({
  data,
  page,
  setPage,
}: {
  data: InsightsSnapshot;
  page: number;
  setPage: (page: number) => void;
}) {
  return (
    <div className="insight-heading">
      <button
        type="button"
        className="plover-btn-secondary"
        disabled={!data.hasEarlier}
        onClick={() => setPage(page + 1)}
      >
        Earlier 28 days
      </button>
      <button
        type="button"
        className="plover-btn-secondary"
        disabled={!page}
        onClick={() => setPage(page - 1)}
      >
        Later 28 days
      </button>
    </div>
  );
}

function ActivityHeading({
  data,
  period,
}: {
  data: InsightsSnapshot;
  period: string;
}) {
  return (
    <div className="insight-heading">
      <h2 className="plover-card-title">{period}</h2>
      <span className="history-summary">
        {new Date(data.since).toLocaleDateString()} –{" "}
        {new Date(data.end).toLocaleDateString()}
      </span>
    </div>
  );
}

function StreakNotes({ streak, page }: { streak: number; page: number }) {
  return (
    <>
      <p>
        {page ? "Streak at the end of this period" : "Current streak"} ·{" "}
        <strong>{plural(streak, "day")}</strong>
      </p>
      <p className="history-meta">
        A day counts when you record focus time.{" "}
        {page === 0 && "You have until midnight to continue your streak."}
      </p>
    </>
  );
}

function ActivityEmpty({ page }: { page: number }) {
  return (
    <p className="history-empty">
      {page
        ? "No focus time in this period."
        : "Start a focus session to see your activity here."}
    </p>
  );
}

function PeriodExtras({
  data,
  page,
  quiet,
  setPage,
}: {
  data: InsightsSnapshot;
  page: number;
  quiet: boolean;
  setPage: (page: number) => void;
}) {
  return (
    <>
      {data.paid && (data.hasEarlier || page > 0) && (
        <PeriodPager data={data} page={page} setPage={setPage} />
      )}
      {!data.paid && data.hasEarlier && !quiet && (
        <UpgradeNote
          message={`Free shows the last ${FREE_LIMITS.insightsDays} days. Get Plover Pro for your full history.`}
        />
      )}
    </>
  );
}

function ActivityCard({
  data,
  page,
  quiet,
  period,
  setPage,
}: {
  data: InsightsSnapshot;
  page: number;
  quiet: boolean;
  period: string;
  setPage: (page: number) => void;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const current =
    data.days.find((day) => day.dayStart === selected) ?? data.days.at(-1);
  if (!current) return null;
  return (
    <section className="plover-card insight" aria-label="Focus activity">
      <ActivityHeading data={data} period={period} />
      <PeriodTotals data={data} />
      {data.bestDay ? (
        <ActivityDetail data={data} current={current} onSelect={setSelected} />
      ) : (
        <ActivityEmpty page={page} />
      )}
      <StreakNotes streak={data.streak} page={page} />
      <PeriodExtras data={data} page={page} quiet={quiet} setPage={setPage} />
    </section>
  );
}

function weekComparison(last: Week, previous: Week): string {
  const change = last.focusMs - previous.focusMs;
  if (previous.focusMs === 0) return "No focus time recorded the week before.";
  if (change === 0) return "Same focus time as the week before.";
  return (
    duration(Math.abs(change)) +
    (change > 0 ? " more" : " less") +
    " than the week before."
  );
}

function WeeksCard({ weeks, page }: { weeks: Week[]; page: number }) {
  const last = weeks.at(-1);
  const previous = weeks.at(-2);
  if (!last || !previous) return null;
  const scale = Math.max(...weeks.map((week) => week.focusMs), 1);
  return (
    <section className="plover-card insight">
      <h2 className="plover-card-title">
        {page ? "Complete week" : "Last week"} · {date(last.from)} –{" "}
        {date(dayOffset(last.from, 6))}
      </h2>
      <p className="history-summary">
        {duration(last.focusMs)} focused · {plural(last.tasksDone, "task")}{" "}
        finished
      </p>
      <p>{weekComparison(last, previous)}</p>
      <ol className="insight-weeks" aria-label="Last four complete weeks">
        {weeks.map((week) => (
          <li key={week.from}>
            <span>
              {date(week.from)} – {date(dayOffset(week.from, 6))}
            </span>
            <span className="week-track">
              <span style={{ width: (week.focusMs / scale) * 100 + "%" }} />
            </span>
            <strong>{duration(week.focusMs)}</strong>
          </li>
        ))}
      </ol>
    </section>
  );
}

function TopTasksCard({
  tasks,
  period,
}: {
  tasks: InsightsSnapshot["topTasks"];
  period: string;
}) {
  if (tasks.length === 0) return null;
  return (
    <section className="plover-card insight">
      <h2 className="plover-card-title">Top tasks · {period}</h2>
      <ol className="by-task">
        {tasks.map((row) => (
          <li key={row.taskId ?? "unassigned"}>
            <span className="by-task-title" title={row.title}>
              {row.taskId === null ? "Unassigned" : row.title}
            </span>
            <strong className="by-task-value">{duration(row.focusMs)}</strong>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Period({
  page,
  data,
  quiet,
  setPage,
}: {
  page: number;
  data: InsightsSnapshot;
  quiet: boolean;
  setPage: (page: number) => void;
}) {
  const period =
    page === 0 ? "Last " + data.days.length + " days" : "Focus activity";
  if (data.days.length === 0) return null;
  return (
    <>
      <ActivityCard
        data={data}
        page={page}
        quiet={quiet}
        period={period}
        setPage={setPage}
      />
      <WeeksCard weeks={data.weeks} page={page} />
      <TopTasksCard tasks={data.topTasks} period={period} />
      <p className="history-summary">
        Calculated on this device. Focus time excludes pauses and breaks. Each
        session counts on the day it started.
      </p>
    </>
  );
}
