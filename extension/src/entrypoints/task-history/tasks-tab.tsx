import { useState } from "react";
import { groupDoneByDay, taskStats } from "@/features/tasks/history";
import { inProgressTasks, vaultSearch } from "@/features/stats/stats";
import type { Session, Task } from "@/shared/types";
import { InProgressCard, TaskCard } from "./task-cards";
import { useTaskActions } from "./use-task-actions";

function DeletedNotice({ task, onUndo }: { task: Task; onUndo: () => void }) {
  return (
    <div className="history-status plover-card" role="status">
      <span>Deleted “{task.title}”</span>
      <button
        type="button"
        className="plover-btn-secondary"
        autoFocus
        onClick={onUndo}
      >
        Undo
      </button>
    </div>
  );
}

function InProgressSection({
  tasks,
  sessions,
  now,
}: {
  tasks: Task[];
  sessions: Session[];
  now: number;
}) {
  if (tasks.length === 0) return null;
  return (
    <section className="plover-card" aria-labelledby="history-in-progress">
      <h2 className="plover-card-title" id="history-in-progress">
        In progress
      </h2>
      <ul className="history-list">
        {tasks.map((task) => {
          const stats = taskStats(task, sessions);
          return (
            <InProgressCard
              key={task.id}
              task={task}
              blocks={stats.blocks}
              focusMs={stats.focusMs}
              now={now}
            />
          );
        })}
      </ul>
    </section>
  );
}

function EmptyCard({ children }: { children: string }) {
  return (
    <div className="plover-card">
      <p className="history-empty">{children}</p>
    </div>
  );
}

function DoneList({
  tasks,
  sessions,
  searching,
  onReopen,
  onDelete,
}: {
  tasks: Task[];
  sessions: Session[];
  searching: boolean;
  onReopen: (task: Task) => void;
  onDelete: (task: Task) => void;
}) {
  return (
    <ul className="history-list">
      {tasks.map((task) => {
        const stats = taskStats(task, sessions);
        return (
          <TaskCard
            key={task.id}
            task={task}
            blocks={stats.blocks}
            focusMs={stats.focusMs}
            showDate={searching}
            onReopen={() => onReopen(task)}
            onDelete={() => onDelete(task)}
          />
        );
      })}
    </ul>
  );
}

function DoneEmpty({ empty, noMatch }: { empty: boolean; noMatch: boolean }) {
  return (
    <>
      {empty && <EmptyCard>Tasks you finish show up here.</EmptyCard>}
      {noMatch && <EmptyCard>No finished tasks match.</EmptyCard>}
    </>
  );
}

interface DoneSection {
  label: string | null;
  tasks: Task[];
}

function doneSections(tasks: Task[], query: string, now: number) {
  const searching = query.trim() !== "";
  const groups = groupDoneByDay(tasks, now);
  const matches = vaultSearch(tasks, query).sort(
    (first, second) => (second.doneAt ?? 0) - (first.doneAt ?? 0),
  );
  const found: DoneSection[] =
    matches.length > 0 ? [{ label: null, tasks: matches }] : [];
  return {
    searching,
    sections: searching ? found : groups,
    noGroups: groups.length === 0,
    noMatch: searching && groups.length > 0 && matches.length === 0,
  };
}

function DoneSections({
  query,
  now,
  hasDeleted,
  tasks,
  ...listProps
}: {
  tasks: Task[];
  sessions: Session[];
  now: number;
  query: string;
  hasDeleted: boolean;
  onReopen: (task: Task) => void;
  onDelete: (task: Task) => void;
}) {
  const { sections, searching, noGroups, noMatch } = doneSections(
    tasks,
    query,
    now,
  );
  return (
    <>
      <DoneEmpty empty={noGroups && !hasDeleted} noMatch={noMatch} />
      {sections.map((section) => (
        <section key={section.label ?? "matches"} className="plover-card">
          {section.label && (
            <h2 className="plover-card-title">{section.label}</h2>
          )}
          <DoneList
            tasks={section.tasks}
            searching={searching}
            {...listProps}
          />
        </section>
      ))}
    </>
  );
}

function SearchBox({
  query,
  onQuery,
}: {
  query: string;
  onQuery: (query: string) => void;
}) {
  return (
    <input
      type="text"
      className="history-search"
      placeholder="Search tasks"
      aria-label="Search tasks"
      value={query}
      onChange={(event) => onQuery(event.target.value)}
    />
  );
}

function TaskNotices({
  deleted,
  notice,
  error,
  onUndo,
}: {
  deleted: Task | null;
  notice: string | null;
  error: string;
  onUndo: () => void;
}) {
  return (
    <>
      {error && <p role="alert">{error}</p>}
      {deleted && <DeletedNotice task={deleted} onUndo={onUndo} />}
      {notice && (
        <p className="history-status plover-card" role="status">
          {notice}
        </p>
      )}
    </>
  );
}

export function TasksTab({
  tasks,
  sessions,
  now,
}: {
  tasks: Task[];
  sessions: Session[];
  now: number;
}) {
  const [query, setQuery] = useState("");
  const { deleted, notice, error, startDelete, undoDelete, reopen } =
    useTaskActions();
  return (
    <>
      <SearchBox query={query} onQuery={setQuery} />
      <TaskNotices
        deleted={deleted}
        notice={notice}
        error={error}
        onUndo={() => void undoDelete()}
      />
      <InProgressSection
        tasks={inProgressTasks(tasks, query)}
        sessions={sessions}
        now={now}
      />
      <DoneSections
        tasks={tasks}
        sessions={sessions}
        now={now}
        query={query}
        hasDeleted={deleted !== null}
        onReopen={(task) => void reopen(task)}
        onDelete={(task) => void startDelete(task)}
      />
    </>
  );
}
