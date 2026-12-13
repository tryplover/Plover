import { useEffect, useRef, useState } from "react";
import { conflictDuring } from "@/features/calendar/events";
import { deriveBuddyState } from "@/features/buddy/buddy-state";
import { findActiveTask } from "@/features/tasks/active-step";
import { sortSavedTasks } from "@/features/tasks/parking";
import type { TimerPhase } from "@/features/timer/types";
import { sendCommand } from "@/shared/messages";
import type { CalendarEvent, Task } from "@/shared/types";
import { ActiveSteps } from "@/ui/components/ActiveSteps";
import { BlockingView } from "@/ui/components/BlockingView";
import {
  CalendarHint,
  CalendarNext,
  ConflictOffer,
} from "@/ui/components/CalendarNext";
import { Buddy } from "@/ui/components/Buddy";
import { CheckIn } from "@/ui/components/CheckIn";
import { EmptyState } from "@/ui/components/EmptyState";
import { InkFilter } from "@/ui/components/InkFilter";
import { floorPath } from "@/ui/components/Room";
import { Icon } from "@/ui/components/Icon";
import { NavBar, VIEW_PANEL_ID, type PanelView } from "@/ui/components/NavBar";
import { SavedTasks } from "@/ui/components/SavedTasks";
import { SiteAccess } from "@/ui/components/SiteAccess";
import { SignIn } from "@/ui/components/SignIn";
import { TaskBreakdown } from "@/ui/components/TaskBreakdown";
import { ToggleRow } from "@/ui/components/ToggleRow";
import { TimerControls } from "@/ui/components/TimerControls";
import { Toast } from "@/ui/components/Toast";
import { useExtensionState } from "@/ui/hooks/useExtensionState";
import { useTimerAnnouncement } from "@/ui/hooks/useTimerAnnouncement";
import { proPreview } from "@/shared/preview";
import { StopwatchControls } from "./StopwatchControls";
import "./Panel.css";

function eyebrowFor(
  phase: TimerPhase,
  focusOn: boolean,
  awaitingStart: boolean,
): string {
  if (awaitingStart) return "Next block";
  switch (phase) {
    case "idle":
      return "Plover · Today";
    case "work":
      return focusOn ? "Focus · Work block" : "Work block";
    default:
      return "Break";
  }
}

export function Panel({ surface }: { surface: "popup" | "buddy" }) {
  const { local, settings, now, ready } = useExtensionState();
  const [reauth, setReauth] = useState(false);
  const [view, setView] = useState<PanelView>("now");
  const [toast, setToast] = useState<{
    id: number;
    message: string;
    undo: { kind: "done" | "deleted"; task: Task };
  } | null>(null);
  const toastSeq = useRef(0);
  const [focusConflict, setFocusConflict] = useState<CalendarEvent | null>(
    null,
  );

  const timerAnnouncement = useTimerAnnouncement(
    local.timer,
    ready,
    local.transient.awaitingStart,
  );
  const [note, setNote] = useState("");
  const focusTarget = useRef<{
    name: string;
    tasks: typeof local.tasks;
    timerKey: string;
  } | null>(null);
  const [focusTick, setFocusTick] = useState(0);
  const noteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const timerKey = `${local.timer.phase}:${local.timer.pausedAt !== null}`;
  const [prevTimerKey, setPrevTimerKey] = useState(timerKey);
  if (prevTimerKey !== timerKey) {
    setPrevTimerKey(timerKey);
    setNote("");
  }
  const announcement = note || timerAnnouncement;
  const activeView: PanelView = surface === "popup" ? view : "now";

  function say(message: string) {
    if (noteTimer.current) clearTimeout(noteTimer.current);
    if (message === note) {
      setNote("");
      noteTimer.current = setTimeout(() => setNote(message), 100);
    } else {
      setNote(message);
    }
  }

  function announce(message: string, target: string) {
    say(message);
    requestFocus(target);
  }

  function requestFocus(target: string) {
    focusTarget.current = { name: target, tasks: local.tasks, timerKey };
    setFocusTick((n) => n + 1);
  }

  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(""), 5000);
    return () => clearTimeout(t);
  }, [note]);

  useEffect(
    () => () => {
      if (noteTimer.current) clearTimeout(noteTimer.current);
    },
    [],
  );

  useEffect(() => {
    const target = focusTarget.current;
    if (!target) return;
    const el = panelRef.current?.querySelector<HTMLElement>(
      `[data-focus-target="${target.name}"]`,
    );
    if (el) {
      el.focus();
      focusTarget.current = null;
    } else if (target.tasks !== local.tasks || target.timerKey !== timerKey) {
      focusTarget.current = null;
    }
  }, [focusTick, local.tasks, timerKey, activeView]);

  const idle = local.timer.phase === "idle";
  const [watchMode, setWatchMode] = useState(false);
  const showWatch =
    !!local.stopwatch ||
    (proPreview && watchMode && idle && !local.needsSignIn);
  const arrivalKey = `${idle}:${local.transient.awaitingStart}`;
  const [prevArrival, setPrevArrival] = useState(arrivalKey);
  const [arrived, setArrived] = useState(true);
  if (prevArrival !== arrivalKey) {
    setPrevArrival(arrivalKey);
    setArrived(true);
  }
  const [prevIdle, setPrevIdle] = useState<boolean | null>(null);
  const [justStarted, setJustStarted] = useState(false);
  if (ready && prevIdle !== idle) {
    setPrevIdle(idle);
    setJustStarted(prevIdle === true && !idle);
  }

  if (!ready)
    return <div className={`plover-panel plover-surface-${surface}`} />;

  const activeTask = findActiveTask(local.tasks, local.activeTaskId);
  const checkInTask = findActiveTask(
    local.tasks,
    local.transient.checkInTaskId ?? local.activeTaskId,
  );
  const titledTask = local.transient.checkInPending
    ? (checkInTask ?? activeTask)
    : activeTask;
  const signedOutIdle = local.needsSignIn && idle && !local.stopwatch;
  const buddy = signedOutIdle ? "working" : deriveBuddyState(local, now);
  const { open: openTasks } = sortSavedTasks(local.tasks, local.activeTaskId);

  function selectView(next: PanelView) {
    setArrived(false);
    setView(next);
  }

  function showToast(message: string, undo: NonNullable<typeof toast>["undo"]) {
    setToast({ id: ++toastSeq.current, message, undo });
    say(message);
  }

  function dismissToast(hadFocus: boolean) {
    setToast(null);
    if (!hadFocus) return;
    if (activeView === "now") requestFocus(idle ? "task-input" : "timer");
    else document.getElementById(`plover-tab-${activeView}`)?.focus();
  }

  function undoToast({ kind, task }: NonNullable<typeof toast>["undo"]) {
    setToast(null);
    if (surface === "popup") {
      setView("tasks");
      announce(`Restored “${task.title}”.`, `resume-${task.id}`);
    } else {
      announce(`Restored “${task.title}”.`, idle ? "task-input" : "timer");
    }
    void sendCommand(
      kind === "done"
        ? { type: "task/reopen", taskId: task.id }
        : { type: "task/save", task },
    );
  }

  function markDone(task: Task) {
    showToast(`Done: “${task.title}”`, { kind: "done", task });
    void sendCommand({ type: "task/markDone", taskId: task.id });
    window.scrollTo(0, 0);
  }

  function deleteTask(task: Task) {
    showToast(`Deleted “${task.title}”`, { kind: "deleted", task });
    void sendCommand({ type: "task/delete", taskId: task.id });
  }

  function toggleFocus() {
    if (!local.focus.on && idle && !local.stopwatch) {
      const clash = conflictDuring(
        local.calendar.events,
        Date.now(),
        Date.now() + settings.workMinutes * 60_000,
      );
      if (clash) {
        setFocusConflict(clash);
        return;
      }
    }
    setFocusConflict(null);
    void sendCommand({ type: "focus/set", on: !local.focus.on });
  }

  function startFocus(endBy?: number) {
    setFocusConflict(null);
    void sendCommand({ type: "focus/set", on: true, endBy });
  }

  const focusSwitch = (
    <div
      className={"plover-card plover-toggle-card" + (idle ? "" : " is-compact")}
    >
      <ToggleRow
        label="Focus mode"
        description={
          idle && !local.focus.on && !local.stopwatch
            ? "Runs the timer, blocks your sites and keeps me quiet."
            : undefined
        }
        checked={local.focus.on}
        onChange={toggleFocus}
      />
      {focusConflict && (
        <ConflictOffer
          event={focusConflict}
          now={now}
          takeFocus
          onShorten={(endBy) => startFocus(endBy)}
          onAnyway={() => startFocus()}
        />
      )}
      {surface === "buddy" &&
        !local.focus.on &&
        settings.blocklist.length > 0 && (
          <ToggleRow
            label="Block sites now"
            checked={local.blockingOn}
            onChange={() =>
              void sendCommand({
                type: "blocking/set",
                on: !local.blockingOn,
              })
            }
          />
        )}
    </div>
  );

  const showSignIn = signedOutIdle;
  const nudge =
    local.transient.nudgeUntil > now ? local.transient.nudgeText : null;
  const eyebrow = eyebrowFor(
    local.timer.phase,
    local.focus.on,
    local.transient.awaitingStart,
  );
  const taskCard = (titledTask || local.transient.checkInPending) && (
    <div className="plover-card plover-card-fill">
      {titledTask &&
        (local.transient.checkInPending ? (
          <p className="plover-eyebrow">{titledTask.title}</p>
        ) : (
          <h2 className="plover-task">{titledTask.title}</h2>
        ))}
      {local.transient.checkInPending ? (
        <CheckIn
          task={checkInTask}
          onAnswered={(message) => announce(message, "timer")}
        />
      ) : (
        activeTask && <ActiveSteps task={activeTask} />
      )}
      {activeTask && !local.transient.checkInPending && (
        <>
          <hr className="plover-divider" />
          <button
            type="button"
            className="plover-btn-secondary"
            onClick={() => markDone(activeTask)}
          >
            <Icon name="check" />
            Mark task done
          </button>
        </>
      )}
    </div>
  );

  const nowView = (
    <>
      {surface === "popup" && (
        <SiteAccess dismissedUntil={local.siteBannerDismissedUntil} now={now} />
      )}
      {idle && (
        <div className="plover-buddy-large">
          <Buddy state={buddy} />
          {proPreview && !showSignIn && !local.stopwatch ? (
            <div className="plover-mode" role="group" aria-label="Timer mode">
              <button
                type="button"
                aria-pressed={!showWatch}
                onClick={() => setWatchMode(false)}
              >
                Pomodoro
              </button>
              <button
                type="button"
                aria-pressed={showWatch}
                onClick={() => setWatchMode(true)}
              >
                Stopwatch
              </button>
            </div>
          ) : (
            surface === "popup" &&
            !showSignIn &&
            !local.stopwatch && (
              <p className="plover-tagline">Ready when you are.</p>
            )
          )}
        </div>
      )}
      {nudge && <p className="plover-nudge">{nudge}</p>}
      {local.transient.checkInPending && idle && (
        <div className="plover-card">
          {checkInTask && <p className="plover-eyebrow">{checkInTask.title}</p>}
          <CheckIn
            task={checkInTask}
            onAnswered={(message) => announce(message, "task-input")}
          />
        </div>
      )}
      {showSignIn && (
        <>
          <h2 className="plover-task signin-hello">Hi, I'm Plover.</h2>
          <p className="signin-muted">
            Sign in and I'll help you break down tasks, time your focus and
            block distractions.
          </p>
          <SignIn />
        </>
      )}
      {local.needsSignIn && !idle && (
        <div className="plover-banner">
          <button
            type="button"
            className="plover-btn-secondary"
            onClick={() => setReauth(!reauth)}
          >
            Sign in again
          </button>
          {reauth && <SignIn />}
        </div>
      )}
      <CalendarNext
        events={local.calendar.events}
        connected={local.calendarConnected}
        now={now}
      />
      {showWatch ? (
        <>
          <StopwatchControls
            tasks={local.tasks}
            watch={local.stopwatch}
            now={now}
          />
          {local.stopwatch && !local.needsSignIn && focusSwitch}
        </>
      ) : idle ? (
        <div className="plover-idle" hidden={showSignIn}>
          <TaskBreakdown
            events={local.calendar.events}
            workMinutes={settings.workMinutes}
            now={now}
            autoFocus={surface === "popup" && !showSignIn}
          />
          {focusSwitch}
          <CalendarHint
            connected={local.calendarConnected}
            dismissed={local.calendarHintDismissed}
          />
        </div>
      ) : (
        <>
          {local.transient.checkInPending && taskCard}
          <TimerControls
            timer={local.timer}
            timing={local}
            now={now}
            canPark={activeTask !== undefined}
            autoFocusPause={justStarted && arrived}
            focusStart={arrived && !local.transient.checkInPending}
            awaitingStart={local.transient.awaitingStart}
            buddy={<Buddy state={buddy} placement="peek" />}
          />
          {!local.transient.checkInPending && taskCard}
          {!(surface === "popup" && local.transient.checkInPending) &&
            focusSwitch}
        </>
      )}
    </>
  );

  const tasksView =
    openTasks.length === 0 ? (
      <div className="plover-card">
        <EmptyState
          buddy={
            <div className="plover-buddy-small">
              <Buddy state="idle" />
            </div>
          }
          message="No saved tasks yet."
          action={
            idle ? (
              <button
                type="button"
                className="plover-btn-secondary"
                onClick={() => {
                  setView("now");
                  requestFocus("task-input");
                }}
              >
                Add a task
              </button>
            ) : undefined
          }
        />
      </div>
    ) : (
      <SavedTasks
        tasks={local.tasks}
        activeTaskId={local.activeTaskId}
        events={local.calendar.events}
        workMinutes={settings.workMinutes}
        blocksPerLongBreak={settings.blocksPerLongBreak}
        now={now}
        onMarkDone={markDone}
        onDelete={deleteTask}
        onResumed={() => setView("now")}
      />
    );

  const content =
    activeView === "now" ? (
      nowView
    ) : activeView === "tasks" ? (
      tasksView
    ) : (
      <BlockingView
        blocklist={settings.blocklist}
        blockingOn={local.blockingOn}
        focusOn={local.focus.on}
      />
    );

  const floorY =
    activeView === "now"
      ? idle
        ? surface === "popup"
          ? 130
          : 92
        : surface === "popup"
          ? 42
          : 44
      : 56;

  return (
    <div
      ref={panelRef}
      className={`plover-panel plover-surface-${surface}`}
      data-buddy={buddy}
    >
      <InkFilter />
      <div className="plover-sr" role="status" aria-live="polite">
        {announcement}
      </div>
      <NavBar
        view={surface === "popup" ? activeView : undefined}
        onView={selectView}
        label={eyebrow}
        showHistory={
          !local.needsSignIn &&
          (local.sessions.length > 0 ||
            local.tasks.some((t) => t.doneAt !== null))
        }
        showSettings={!local.needsSignIn}
      />
      <div
        className={
          "plover-view plover-sheet" +
          (proPreview && idle && activeView === "now" ? " plover-preview" : "")
        }
        id={VIEW_PANEL_ID}
        role={surface === "popup" ? "tabpanel" : undefined}
        aria-labelledby={
          surface === "popup" ? `plover-tab-${activeView}` : undefined
        }
      >
        <svg
          className="plover-floor"
          viewBox="0 0 360 1400"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d={floorPath(floorY)} />
        </svg>
        {content}
      </div>
      {toast && (
        <Toast
          key={toast.id}
          message={toast.message}
          actionLabel="Undo"
          onAction={() => undoToast(toast.undo)}
          onDismiss={dismissToast}
        />
      )}
    </div>
  );
}
