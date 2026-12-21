import { useRef, useState } from "react";
import { formatDuration } from "@/features/tasks/history";
import { plural } from "@/features/tasks/parking";
import { groupCycles } from "@/features/stats/cycles";
import { addDays } from "@/features/stats/days";
import { paginate } from "@/features/tasks/search";
import {
  rangeStart,
  summarize,
  type StatsRange,
  type Summary,
} from "@/features/stats/stats";
import type { Session, Task } from "@/shared/types";
import { Icon } from "@/ui/components/Icon";
import { Segmented } from "@/ui/components/Segmented";
import { CycleCard } from "./cycle-card";
import { DayChart } from "./day-chart";

const PAGE_SIZE = 10;
const RANGES: { value: StatsRange; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "week", label: "This week" },
  { value: "all", label: "All time" },
];

function StatTile({
  value,
  label,
  detail,
}: {
  value: string | number;
  label: string;
  detail?: string;
}) {
  return (
    <div className="stat-tile">
      <p className="stat-value">{value}</p>
      <p className="history-meta">{label}</p>
      {detail && <p className="history-meta">{detail}</p>}
    </div>
  );
}

function SummaryCard({
  range,
  summary,
  onRange,
}: {
  range: StatsRange;
  summary: Summary;
  onRange: (range: StatsRange) => void;
}) {
  return (
    <section className="plover-card">
      <Segmented
        name="range"
        label="Range"
        options={RANGES}
        value={range}
        onChange={onRange}
      />
      <div className="stat-tiles">
        <StatTile value={formatDuration(summary.focusMs)} label="Focus time" />
        <StatTile value={summary.pomodoros} label="Pomodoros" />
        <StatTile
          value={summary.shortBreaks + summary.longBreaks}
          label="Breaks"
          detail={`${summary.shortBreaks} short · ${summary.longBreaks} long`}
        />
        <StatTile value={summary.cycles} label="Cycles" />
      </div>
      <p className="history-summary">
        {`${plural(summary.tasksDone, "task")} finished`}
      </p>
    </section>
  );
}

function CyclesPager({
  page,
  pages,
  onPage,
}: {
  page: number;
  pages: number;
  onPage: (page: number) => void;
}) {
  return (
    <nav className="pager" aria-label="Cycles pages">
      <button
        type="button"
        className="plover-btn-secondary"
        disabled={page === 1}
        onClick={() => onPage(page - 1)}
      >
        <Icon name="chevron-up" />
        Previous
      </button>
      <span className="history-meta" aria-live="polite">
        {`Page ${page} of ${pages}`}
      </span>
      <button
        type="button"
        className="plover-btn-secondary"
        disabled={page === pages}
        onClick={() => onPage(page + 1)}
      >
        Next
        <Icon name="chevron-down" />
      </button>
    </nav>
  );
}

function CyclesCard({
  sessions,
  visible,
  page,
  onPage,
}: {
  sessions: Session[];
  visible: Session[];
  page: number;
  onPage: (page: number) => void;
}) {
  const cardRef = useRef<HTMLElement>(null);
  const cycles = groupCycles(visible);
  const current = paginate(cycles, page, PAGE_SIZE);
  const hasStopwatch = sessions.some((session) => session.mode === "stopwatch");

  function goTo(next: number) {
    onPage(next);
    cardRef.current?.scrollIntoView({ block: "start" });
  }

  return (
    <section className="plover-card" ref={cardRef}>
      <h2 className="plover-card-title">
        {hasStopwatch ? "Cycles and stopwatch sessions" : "Cycles"}
      </h2>
      <ul className="history-list">
        {current.items.map((cycle) => (
          <CycleCard key={cycle.id} cycle={cycle} />
        ))}
      </ul>
      {!cycles.length && (
        <p className="history-empty">No sessions in this period.</p>
      )}
      {current.pages > 1 && (
        <CyclesPager page={current.page} pages={current.pages} onPage={goTo} />
      )}
    </section>
  );
}

function rangeBounds(range: StatsRange, now: number) {
  return { from: rangeStart(range, now), to: addDays(now, 1) };
}

function sessionsBetween(sessions: Session[], from: number, to: number) {
  return sessions.filter(
    (session) => session.startedAt >= from && session.startedAt < to,
  );
}

function EmptyStats() {
  return (
    <div className="plover-card">
      <p className="history-empty">
        Finish your first focus block to see it here. Your stats and Insights
        fill in as you go.
      </p>
    </div>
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
  const { from, to } = rangeBounds(range, now);
  const visible = sessionsBetween(sessions, from, to);

  if (sessions.length === 0 && !tasks.some((task) => task.doneAt !== null))
    return <EmptyStats />;

  return (
    <>
      <SummaryCard
        range={range}
        summary={summarize(visible, tasks, from, to)}
        onRange={(next) => {
          setRange(next);
          setPage(1);
        }}
      />
      <DayChart
        key={range + rangeStart("today", now)}
        range={range}
        sessions={visible}
        now={now}
      />
      <CyclesCard
        sessions={sessions}
        visible={visible}
        page={page}
        onPage={setPage}
      />
    </>
  );
}
