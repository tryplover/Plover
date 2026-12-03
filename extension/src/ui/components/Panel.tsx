import { useEffect, useRef, useState } from "react";
import { browser } from "wxt/browser";
import { conflictDuring } from "@/features/calendar/events";
import { deriveBuddyState } from "@/features/buddy/buddy-state";
import { findActiveTask } from "@/features/tasks/active-step";
import type { TimerPhase } from "@/features/timer/types";
import { sendCommand } from "@/shared/messages";
import type { CalendarEvent } from "@/shared/types";
import { ActiveSteps } from "@/ui/components/ActiveSteps";
import { CalendarNext, ConflictOffer } from "@/ui/components/CalendarNext";
import { Buddy } from "@/ui/components/Buddy";
import { CheckIn } from "@/ui/components/CheckIn";
import { Icon } from "@/ui/components/Icon";
import { SavedTasks } from "@/ui/components/SavedTasks";
import { SiteAccess } from "@/ui/components/SiteAccess";
import { SignIn } from "@/ui/components/SignIn";
import { TaskBreakdown } from "@/ui/components/TaskBreakdown";
import { TimerControls } from "@/ui/components/TimerControls";
import { useExtensionState } from "@/ui/hooks/useExtensionState";
import { useTimerAnnouncement } from "@/ui/hooks/useTimerAnnouncement";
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
  const [justDone, setJustDone] = useState<{
    id: string;
    title: string;
  } | null>(null);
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

  function announce(message: string, target: string) {
    if (noteTimer.current) clearTimeout(noteTimer.current);
    if (message === note) {
      setNote("");
      noteTimer.current = setTimeout(() => setNote(message), 100);
    } else {
      setNote(message);
    }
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
  }, [focusTick, local.tasks, timerKey]);

  const idle = local.timer.phase === "idle";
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
  const buddy = deriveBuddyState(local, now);

  function toggleFocus() {
    if (!local.focus.on && idle) {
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
    <div className="plover-card">
      <label className="plover-toggle">
        Focus mode
        <input
          type="checkbox"
          checked={local.focus.on}
          onChange={toggleFocus}
        />
      </label>
      {focusConflict && (
        <ConflictOffer
          event={focusConflict}
          now={now}
          takeFocus
          onShorten={(endBy) => startFocus(endBy)}
          onAnyway={() => startFocus()}
        />
      )}
      {!local.focus.on && (
        <label className="plover-toggle">
          Block sites now
          <input
            type="checkbox"
            checked={local.blockingOn}
            onChange={() =>
              void sendCommand({ type: "blocking/set", on: !local.blockingOn })
            }
          />
        </label>
      )}
      {settings.blocklist.length === 0 && (
        <p className="plover-empty-hint">
          No sites to block yet ·{" "}
          <button
            type="button"
            className="plover-btn-text"
            onClick={() =>
              void browser.tabs.create({
                url: browser.runtime.getURL("/options.html#blocked-sites"),
              })
            }
          >
            Add sites
          </button>
        </p>
      )}
    </div>
  );

  const showSignIn = local.needsSignIn && idle;
  const nudge =
    local.transient.nudgeUntil > now ? local.transient.nudgeText : null;
  const eyebrow = eyebrowFor(
    local.timer.phase,
    local.focus.on,
    local.transient.awaitingStart,
  );
  const body = (
    <>
      {nudge && <p className="plover-nudge">{nudge}</p>}
      {local.transient.checkInPending && idle && (
        <div className="plover-card">
          <CheckIn
            task={checkInTask}
            onAnswered={(message) => announce(message, "task-input")}
          />
        </div>
      )}
      {showSignIn && <SignIn />}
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
      {idle ? (
        <div className="plover-idle" hidden={showSignIn}>
          <TaskBreakdown
            events={local.calendar.events}
            workMinutes={settings.workMinutes}
            now={now}
            autoFocus={surface === "popup" && !showSignIn}
          />
          <SavedTasks
            tasks={local.tasks}
            activeTaskId={local.activeTaskId}
            events={local.calendar.events}
            workMinutes={settings.workMinutes}
            blocksPerLongBreak={settings.blocksPerLongBreak}
            now={now}
            justDone={justDone}
            onJustDoneExpired={() => setJustDone(null)}
            onRestored={(task) =>
              announce(`Restored “${task.title}”.`, `resume-${task.id}`)
            }
          />
          {focusSwitch}
        </div>
      ) : (
        <>
          {(titledTask || local.transient.checkInPending) && (
            <div className="plover-card">
              {titledTask && (
                <h2 className="plover-task">{titledTask.title}</h2>
              )}
              {local.transient.checkInPending ? (
                <CheckIn
                  task={checkInTask}
                  onAnswered={(message) => announce(message, "timer")}
                />
              ) : (
                activeTask && <ActiveSteps task={activeTask} />
              )}
              {activeTask && !local.transient.checkInPending && (
                <button
                  type="button"
                  className="plover-btn-secondary"
                  onClick={() => {
                    setJustDone({ id: activeTask.id, title: activeTask.title });
                    void sendCommand({
                      type: "task/markDone",
                      taskId: activeTask.id,
                    });
                  }}
                >
                  <Icon name="check" />
                  Mark task done
                </button>
              )}
            </div>
          )}
          <TimerControls
            timer={local.timer}
            now={now}
            canPark={activeTask !== undefined}
            autoFocusPause={justStarted}
            awaitingStart={local.transient.awaitingStart}
            buddy={
              surface === "popup" ? (
                <div className="plover-buddy-small">
                  <Buddy state={buddy} />
                </div>
              ) : undefined
            }
          />
          {focusSwitch}
        </>
      )}
    </>
  );

  return (
    <div
      ref={panelRef}
      className={`plover-panel plover-surface-${surface}`}
      data-buddy={buddy}
    >
      <div className="plover-sr" role="status" aria-live="polite">
        {announcement}
      </div>
      <p className="plover-eyebrow">{eyebrow}</p>
      {surface === "popup" && (
        <SiteAccess dismissedUntil={local.siteBannerDismissedUntil} now={now} />
      )}
      {surface === "popup" && idle && (
        <div className="plover-buddy-large">
          <Buddy state={buddy} />
        </div>
      )}
      {body}
      <div className="plover-footer">
        <button
          type="button"
          className="plover-btn-icon"
          aria-label="Settings"
          title="Settings"
          onClick={() => void browser.runtime.openOptionsPage()}
        >
          <Icon name="settings" />
        </button>
        {(local.sessions.length > 0 ||
          local.tasks.some((t) => t.doneAt !== null)) && (
          <button
            type="button"
            className="plover-btn-icon"
            aria-label="History"
            title="History"
            onClick={() =>
              void browser.tabs.create({
                url: browser.runtime.getURL("/task-history.html"),
              })
            }
          >
            <Icon name="history" />
          </button>
        )}
      </div>
    </div>
  );
}
