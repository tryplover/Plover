import {
  FREE_LIMITS,
  insightsSince,
  isPaid,
  type Plan,
} from "@/features/plan/limits";
import {
  dailyFocus,
  rangeStart,
  summarize,
  type DayFocus,
} from "@/features/stats/stats";
import { formatDuration } from "@/features/tasks/history";
import type { Session } from "@/shared/types";
import { Buddy } from "@/ui/components/Buddy";
import { EmptyState } from "@/ui/components/EmptyState";
import { openHistory } from "@/ui/components/NavBar";
import type { PanelContext } from "@/ui/components/panel-layout";
import { UpgradeNote } from "@/ui/components/UpgradeNote";
import "./PanelInsightsView.css";

const MIN_STRIP_SCALE_MS = 30 * 60_000;

export function InsightsView({ ctx }: { ctx: PanelContext }) {
  const { local, now } = ctx;
  const work = local.sessions.filter((session) => session.phase === "work");
  if (work.length === 0) return <NoInsightsYet />;
  const today = summarize(work, [], rangeStart("today", now), Infinity);
  const week = summarize(work, [], rangeStart("week", now), Infinity);
  return (
    <div className="plover-card plover-insights">
      <div className="plover-insights-totals">
        <FocusTotal
          label="Today"
          focusMs={today.focusMs}
          blocks={today.pomodoros}
        />
        <FocusTotal
          label="This week"
          focusMs={week.focusMs}
          blocks={week.pomodoros}
        />
      </div>
      <WeekStrip days={dailyFocus(work, now)} />
      {hasOlderThanFreeWindow(local.plan.plan, work, now) && (
        <UpgradeNote
          message={`Free shows the last ${FREE_LIMITS.insightsDays} days. Get Plover Pro for your full history.`}
        />
      )}
      <SeeFullHistory />
    </div>
  );
}

function FocusTotal({
  label,
  focusMs,
  blocks,
}: {
  label: string;
  focusMs: number;
  blocks: number;
}) {
  return (
    <div className="plover-insights-total">
      <p className="plover-eyebrow">{label}</p>
      <p className="plover-insights-value">{formatDuration(focusMs)}</p>
      <p className="plover-insights-meta">
        {blocks} {blocks === 1 ? "Pomodoro" : "Pomodoros"}
      </p>
    </div>
  );
}

function WeekStrip({ days }: { days: DayFocus[] }) {
  const scale = Math.max(MIN_STRIP_SCALE_MS, ...days.map((day) => day.focusMs));
  return (
    <ol className="plover-week-strip" aria-label="Focus time, last 7 days">
      {days.map((day, index) => (
        <li
          key={day.dayStart}
          className={index === days.length - 1 ? "is-today" : undefined}
        >
          <span className="plover-week-bar" aria-hidden="true">
            <span style={{ height: barHeight(day.focusMs, scale) }} />
          </span>
          <span className="plover-week-day">{day.label}</span>
          <span className="plover-sr">{formatDuration(day.focusMs)}</span>
        </li>
      ))}
    </ol>
  );
}

function barHeight(focusMs: number, scale: number): string {
  return focusMs === 0 ? "2px" : `${Math.max(8, (focusMs / scale) * 100)}%`;
}

function hasOlderThanFreeWindow(
  plan: Plan,
  sessions: Session[],
  now: number,
): boolean {
  if (isPaid(plan)) return false;
  const since = insightsSince(plan, now);
  return sessions.some((session) => session.startedAt < since);
}

function SeeFullHistory() {
  return (
    <button
      type="button"
      className="plover-btn-secondary"
      onClick={openHistory}
    >
      See full history
    </button>
  );
}

function NoInsightsYet() {
  return (
    <div className="plover-card plover-card-fill plover-empty-fill">
      <EmptyState
        buddy={
          <div className="plover-buddy-small">
            <Buddy state="idle" />
          </div>
        }
        message="Finish your first focus block to see it here."
        action={<SeeFullHistory />}
      />
    </div>
  );
}
