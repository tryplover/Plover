import { useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { formatDuration } from "@/features/tasks/history";
import { addDays } from "@/features/stats/days";
import {
  clockLabel,
  cycleRangeLabel,
  cycleTaskTitles,
  groupCycles,
  type Cycle,
} from "@/features/stats/cycles";
import {
  dailyFocus,
  focusByTask,
  rangeStart,
  summarize,
  type StatsRange,
} from "@/features/stats/stats";
import { paginate } from "@/features/tasks/search";
import type { Session, Task } from "@/shared/types";
import { Icon } from "@/ui/components/Icon";

const PAGE_SIZE = 10;
const MIN_CHART_SCALE_MS = 30 * 60_000;
const RANGES: { value: StatsRange; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "week", label: "This week" },
  { value: "all", label: "All time" },
];
const PHASE_LABEL: Record<Session["phase"], string> = {
  work: "Work",
  shortBreak: "Short break",
  longBreak: "Long break",
};

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

function segmentDuration(s: Session): number {
  return Math.max(0, s.endedAt - s.startedAt - (s.pausedMs ?? 0));
}

function DayChart({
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
  const count =
    range === "today" ? 1 : range === "week" ? new Date(now).getDay() || 7 : 7;
  const days = dailyFocus(sessions, end, count);
  const first = addDays(end, 1 - count);
  const hasEarlier = sessions.some((s) => s.startedAt < first);
  const max = Math.max(...days.map((d) => d.focusMs), MIN_CHART_SCALE_MS);
  const [selected, setSelected] = useState(days.length - 1);
  const colRefs = useRef<(HTMLButtonElement | null)[]>([]);

  function move(to: number) {
    const i = Math.max(0, Math.min(days.length - 1, to));
    setSelected(i);
    colRefs.current[i]?.focus();
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const map: Record<string, number> = {
      ArrowLeft: selected - 1,
      ArrowRight: selected + 1,
      Home: 0,
      End: days.length - 1,
    };
    if (!(e.key in map)) return;
    e.preventDefault();
    move(map[e.key] as number);
  }

  const sel = days[selected];
  const pomodoros = sel?.pomodoros ?? 0;
  const byTask = sel ? focusByTask(sessions, sel.dayStart, sel.dayEnd) : [];
  const fullDate = sel
    ? new Date(sel.dayStart).toLocaleDateString(undefined, {
        weekday: "long",
        month: "short",
        day: "numeric",
      })
    : "";

  return (
    <section className="plover-card">
      <h2 className="plover-card-title">Daily focus</h2>
      {range === "all" && (
        <nav className="pager week-pager" aria-label="Week">
          <button
            type="button"
            className="plover-btn-secondary"
            disabled={!hasEarlier}
            onClick={() => {
              setOffset(offset + 7);
              setSelected(6);
            }}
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
            disabled={!offset}
            onClick={() => {
              setOffset(offset - 7);
              setSelected(6);
            }}
          >
            Next week
            <Icon name="chevron-down" />
          </button>
        </nav>
      )}
      {count > 1 && (
        <>
          <div className="day-chart-nav" role="group" aria-label="Day">
            <button
              type="button"
              className="day-nav"
              aria-label="Previous day"
              title="Previous day"
              disabled={selected === 0}
              onClick={() => move(selected - 1)}
            >
              ‹
            </button>
            <div
              className="day-chart"
              role="group"
              aria-label="Focus time per day"
              onKeyDown={onKeyDown}
            >
              {days.map((d, i) => (
                <button
                  key={d.dayStart}
                  type="button"
                  ref={(el) => {
                    colRefs.current[i] = el;
                  }}
                  className={`day-col${i === selected ? " day-col-selected" : ""}`}
                  aria-pressed={i === selected}
                  aria-label={`${d.label}: ${formatDuration(d.focusMs)}`}
                  onClick={() => setSelected(i)}
                >
                  <div className="day-bar-area">
                    {d.focusMs >= 60_000 && (
                      <span className="day-value" aria-hidden="true">
                        {formatDuration(d.focusMs)}
                      </span>
                    )}
                    <div
                      className={`day-bar${i === selected ? " day-bar-selected" : ""}`}
                      style={{
                        height:
                          d.focusMs === 0 ? 2 : `${(d.focusMs / max) * 82}%`,
                      }}
                    />
                  </div>
                  <span className="day-label">{d.label}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              className="day-nav"
              aria-label="Next day"
              title="Next day"
              disabled={selected === days.length - 1}
              onClick={() => move(selected + 1)}
            >
              ›
            </button>
          </div>
        </>
      )}
      {sel && (
        <p className="day-detail" aria-live="polite">
          <span className="day-detail-date">{fullDate}</span>
          {` · ${formatDuration(sel.focusMs)} focus · ${plural(pomodoros, "Pomodoro")}`}
        </p>
      )}
      {sel && (
        <section className="by-task-section">
          <hr className="plover-divider" />
          <h3 className="plover-card-title">By task</h3>
          {byTask.length === 0 ? (
            <p className="by-task-empty">No focus this day.</p>
          ) : (
            <ul className="by-task">
              {byTask.map((row) => (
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
      )}
      <table className="history-sr">
        <caption>Focus time per day</caption>
        <tbody>
          {days.map((d) => (
            <tr key={d.dayStart}>
              <th scope="row">{d.label}</th>
              <td>{formatDuration(d.focusMs)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function CycleCard({ cycle }: { cycle: Cycle }) {
  const range = cycleRangeLabel(cycle.startedAt, cycle.endedAt);
  const watch = cycle.segments[0];
  if (watch?.mode === "stopwatch")
    return (
      <li className="history-row">
        <p className="history-title">{range}</p>
        <p className="history-meta">
          Stopwatch ·{" "}
          {cycle.focusMs < 60000
            ? Math.floor(cycle.focusMs / 1000) + " s"
            : formatDuration(cycle.focusMs)}{" "}
          focus
        </p>
        <p className="history-meta">{watch.taskTitle ?? "Unassigned"}</p>
      </li>
    );
  const titles = cycleTaskTitles(cycle);
  const total = cycle.segments.reduce(
    (sum, s) => sum + Math.max(s.endedAt - s.startedAt, 1),
    0,
  );
  return (
    <li className="history-row">
      <p className="history-title">{range}</p>
      <p className="history-meta">
        {`${plural(cycle.pomodoros, "pomodoro")} · ${plural(cycle.breaks, "break")} · ${formatDuration(cycle.focusMs)} focus`}
      </p>
      {titles.length > 0 && <p className="history-meta">{titles.join(", ")}</p>}
      <div className="cycle-strip" aria-hidden="true">
        {cycle.segments.map((s) => (
          <span
            key={s.id}
            className={`cycle-seg cycle-seg-${s.phase}${s.skipped || !s.completed ? " cycle-seg-cut" : ""}`}
            style={{
              flexGrow: Math.max(s.endedAt - s.startedAt, 1) / total,
              flexBasis: 4,
            }}
          />
        ))}
      </div>
      <details className="cycle-blocks">
        <summary aria-label={`Blocks for ${range}`}>Blocks</summary>
        <ul className="history-steps">
          {cycle.segments.map((s) => (
            <li key={s.id}>
              {`${PHASE_LABEL[s.phase]} · ${clockLabel(s.startedAt)}–${clockLabel(s.endedAt)} · ${formatDuration(segmentDuration(s))}${s.skipped ? " (skipped)" : ""}`}
            </li>
          ))}
        </ul>
      </details>
    </li>
  );
}

export function StatsTab({
  sessions,
  tasks,
  now,
}: {
  sessions: Session[];
  tasks: Task[];
  now: number;
}) {
  const [range, setRange] = useState<StatsRange>("week");
  const [page, setPage] = useState(1);
  const cyclesRef = useRef<HTMLElement>(null);
  const from = rangeStart(range, now);
  const to = addDays(now, 1);
  const visible = sessions.filter(
    (s) => s.startedAt >= from && s.startedAt < to,
  );
  const summary = summarize(visible, tasks, from, to);
  const cycles = groupCycles(visible);
  const pageOf = paginate(cycles, page, PAGE_SIZE);

  function goTo(next: number) {
    setPage(next);
    cyclesRef.current?.scrollIntoView({ block: "start" });
  }

  if (sessions.length === 0 && !tasks.some((task) => task.doneAt !== null)) {
    return (
      <div className="plover-card">
        <p className="history-empty">
          No sessions yet. Start a focus block and your stats show up here.
        </p>
      </div>
    );
  }

  const breaks = summary.shortBreaks + summary.longBreaks;
  return (
    <>
      <section className="plover-card">
        <div className="segmented" role="radiogroup" aria-label="Range">
          {RANGES.map(({ value, label }) => (
            <label key={value} className="segment">
              <input
                type="radio"
                name="range"
                value={value}
                checked={range === value}
                onChange={() => {
                  setRange(value);
                  setPage(1);
                }}
              />
              {label}
            </label>
          ))}
        </div>
        <div className="stat-tiles">
          <div className="stat-tile">
            <p className="stat-value">{formatDuration(summary.focusMs)}</p>
            <p className="history-meta">Focus time</p>
          </div>
          <div className="stat-tile">
            <p className="stat-value">{summary.pomodoros}</p>
            <p className="history-meta">Pomodoros</p>
          </div>
          <div className="stat-tile">
            <p className="stat-value">{breaks}</p>
            <p className="history-meta">Breaks</p>
            <p className="history-meta">{`${summary.shortBreaks} short · ${summary.longBreaks} long`}</p>
          </div>
          <div className="stat-tile">
            <p className="stat-value">{summary.cycles}</p>
            <p className="history-meta">Cycles</p>
          </div>
        </div>
        <p className="history-summary">
          {`${plural(summary.tasksDone, "task")} finished`}
        </p>
      </section>
      <DayChart
        key={range + rangeStart("today", now)}
        range={range}
        sessions={visible}
        now={now}
      />
      <section className="plover-card" ref={cyclesRef}>
        <h2 className="plover-card-title">
          {sessions.some((s) => s.mode === "stopwatch")
            ? "Cycles and stopwatch sessions"
            : "Cycles"}
        </h2>
        <ul className="history-list">
          {pageOf.items.map((c) => (
            <CycleCard key={c.id} cycle={c} />
          ))}
        </ul>
        {!cycles.length && (
          <p className="history-empty">No sessions in this period.</p>
        )}
        {pageOf.pages > 1 && (
          <nav className="pager" aria-label="Cycles pages">
            <button
              type="button"
              className="plover-btn-secondary"
              disabled={pageOf.page === 1}
              onClick={() => goTo(pageOf.page - 1)}
            >
              <Icon name="chevron-up" />
              Previous
            </button>
            <span className="history-meta" aria-live="polite">
              {`Page ${pageOf.page} of ${pageOf.pages}`}
            </span>
            <button
              type="button"
              className="plover-btn-secondary"
              disabled={pageOf.page === pageOf.pages}
              onClick={() => goTo(pageOf.page + 1)}
            >
              Next
              <Icon name="chevron-down" />
            </button>
          </nav>
        )}
      </section>
    </>
  );
}
