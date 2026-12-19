import { useEffect, useState, type KeyboardEvent } from "react";
import {
  INSIGHTS_PORT,
  type InsightsSnapshot,
} from "@/features/stats/insights";
import { dayOffset } from "@/features/stats/stats";
import { browser } from "wxt/browser";
import { UpgradeNote } from "@/ui/components/UpgradeNote";
import { FREE_LIMITS } from "@/features/plan/limits";
import { formatDuration } from "@/features/tasks/history";
import { plural } from "@/features/tasks/parking";
import type { Session, Task } from "@/shared/types";
import "./insights.css";

function date(time: number) {
  return new Date(time).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

function duration(ms: number) {
  return ms > 0 && ms < 60000 ? "<1 m" : formatDuration(ms);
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

export function Insights({
  sessions,
  tasks,
  quiet,
}: {
  sessions: Session[];
  tasks: Task[];
  quiet: boolean;
}) {
  const [page, setPage] = useState(0);
  const [result, setResult] = useState<{
    page: number;
    data: InsightsSnapshot;
  } | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const port = browser.runtime.connect({ name: INSIGHTS_PORT });
    let pending = true;
    port.onMessage.addListener((data: InsightsSnapshot) => {
      if (!pending) return;
      pending = false;
      setFailed(false);
      setResult({ page: data.paid ? page : 0, data });
      port.disconnect();
    });
    port.onDisconnect.addListener(() => {
      if (pending) setFailed(true);
    });
    port.postMessage(page);
    return () => {
      pending = false;
      port.disconnect();
    };
  }, [page, sessions, tasks]);
  if (failed)
    return (
      <p role="alert">Could not load insights. Reload History to try again.</p>
    );
  if (!result) return <p role="status">Loading insights…</p>;
  return <Period {...result} quiet={quiet} setPage={setPage} />;
}

function Period({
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
  const {
    days,
    weeks,
    peakHour,
    bestDay,
    streak,
    activeDays,
    totalMs,
    topTasks,
  } = data;
  const [selected, setSelected] = useState<number | null>(null);
  const current = days.find((d) => d.dayStart === selected) ?? days.at(-1);
  const last = weeks.at(-1);
  const previous = weeks.at(-2);
  if (!current) return null;
  const change = last && previous ? last.focusMs - previous.focusMs : 0;
  const scale = Math.max(...weeks.map((w) => w.focusMs), 1);
  const hour =
    peakHour === null
      ? null
      : new Date(2000, 0, 1, peakHour).toLocaleTimeString(undefined, {
          hour: "numeric",
        });
  return (
    <>
      <section className="plover-card insight" aria-label="Focus activity">
        <div className="insight-heading">
          <h2 className="plover-card-title">{period}</h2>
          <span className="history-summary">
            {new Date(data.since).toLocaleDateString()} –{" "}
            {new Date(data.end).toLocaleDateString()}
          </span>
        </div>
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
            <p className="insight-sub-value">
              {duration(totalMs / days.length)}
            </p>
            Daily average
          </div>
        </div>
        {bestDay ? (
          <>
            <div
              className="activity-map"
              role="group"
              aria-label="Select a day to see focus time"
            >
              {days.slice(0, 7).map((d) => (
                <span key={d.dayStart}>{d.label}</span>
              ))}
              {days.map((d, index) => {
                const label = date(d.dayStart) + " · " + duration(d.focusMs);
                return (
                  <button
                    key={d.dayStart}
                    type="button"
                    className="activity-day"
                    aria-pressed={current.dayStart === d.dayStart}
                    aria-label={label}
                    title={label}
                    tabIndex={current.dayStart === d.dayStart ? 0 : -1}
                    onKeyDown={(e) => selectDay(e, index, days.length)}
                    data-level={
                      d.focusMs === 0
                        ? 0
                        : d.focusMs < 30 * 60000
                          ? 1
                          : d.focusMs < 60 * 60000
                            ? 2
                            : 3
                    }
                    onClick={() => setSelected(d.dayStart)}
                  >
                    {new Date(d.dayStart).getDate()}
                  </button>
                );
              })}
            </div>
            <p className="day-detail" aria-live="polite">
              {current.label}, {date(current.dayStart)} ·{" "}
              {duration(current.focusMs)} focused ·{" "}
              {plural(current.pomodoros, "Pomodoro")}
            </p>
            <div className="insight-key">
              {["No focus", "Under 30 min", "30–59 min", "1 h or more"].map(
                (label, i) => (
                  <span key={label}>
                    <i data-level={i} aria-hidden="true" />
                    {label}
                  </span>
                ),
              )}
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
        ) : (
          <p className="history-empty">
            {page
              ? "No focus time in this period."
              : "Start a focus session to see your activity here."}
          </p>
        )}
        <p>
          {page ? "Streak at the end of this period" : "Current streak"} ·{" "}
          <strong>{plural(streak, "day")}</strong>
        </p>
        <p className="history-meta">
          A day counts when you record focus time.{" "}
          {page === 0 && "You have until midnight to continue your streak."}
        </p>
        {data.paid && (data.hasEarlier || page > 0) && (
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
        )}
        {!data.paid && data.hasEarlier && !quiet && (
          <UpgradeNote
            message={`Free shows the last ${FREE_LIMITS.insightsDays} days. Get Plover Pro for your full history.`}
          />
        )}
      </section>
      {last && previous && (
        <section className="plover-card insight">
          <h2 className="plover-card-title">
            {page ? "Complete week" : "Last week"} · {date(last.from)} –{" "}
            {date(dayOffset(last.from, 6))}
          </h2>
          <p className="history-summary">
            {duration(last.focusMs)} focused · {plural(last.tasksDone, "task")}{" "}
            finished
          </p>
          <p>
            {previous.focusMs === 0
              ? "No focus time recorded the week before."
              : change === 0
                ? "Same focus time as the week before."
                : duration(Math.abs(change)) +
                  (change > 0 ? " more" : " less") +
                  " than the week before."}
          </p>
          <ol className="insight-weeks" aria-label="Last four complete weeks">
            {weeks.map((w) => (
              <li key={w.from}>
                <span>
                  {date(w.from)} – {date(dayOffset(w.from, 6))}
                </span>
                <span className="week-track">
                  <span style={{ width: (w.focusMs / scale) * 100 + "%" }} />
                </span>
                <strong>{duration(w.focusMs)}</strong>
              </li>
            ))}
          </ol>
        </section>
      )}
      {topTasks.length > 0 && (
        <section className="plover-card insight">
          <h2 className="plover-card-title">Top tasks · {period}</h2>
          <ol className="by-task">
            {topTasks.map((row) => (
              <li key={row.taskId ?? "unassigned"}>
                <span className="by-task-title" title={row.title}>
                  {row.taskId === null ? "Unassigned" : row.title}
                </span>
                <strong className="by-task-value">
                  {duration(row.focusMs)}
                </strong>
              </li>
            ))}
          </ol>
        </section>
      )}
      <p className="history-summary">
        Calculated on this device. Focus time excludes pauses and breaks. Each
        session counts on the day it started.
      </p>
    </>
  );
}
