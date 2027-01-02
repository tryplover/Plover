import { useState } from "react";
import { EXTEND_OFFER_TEXT } from "@/features/buddy/buddy-state";
import {
  canUseStopwatch,
  isOnTrial,
  trialEndedNoticeVisible,
} from "@/features/plan/limits";
import {
  canStartEdit,
  draftFromTask,
  EDIT_BLOCKED_REASON,
  emptyDraft,
} from "@/features/tasks/draft";
import type { Task } from "@/shared/types";
import { ActiveSteps } from "@/ui/components/ActiveSteps";
import { PeekingBird } from "@/ui/components/PeekingBird";
import { CalendarHint, CalendarNext } from "@/ui/components/CalendarNext";
import { CheckIn } from "@/ui/components/CheckIn";
import { ExtendOffer } from "@/ui/components/ExtendOffer";
import { FocusSwitch } from "@/ui/components/PanelFocusSwitch";
import { PanelBird } from "@/ui/components/PanelBird";
import type { PanelContext } from "@/ui/components/panel-layout";
import { Segmented } from "@/ui/components/Segmented";
import { SignIn } from "@/ui/components/SignIn";
import { SiteAccess } from "@/ui/components/SiteAccess";
import { StopwatchControls } from "@/ui/components/StopwatchControls";
import { AddTaskButton } from "@/ui/components/AddTaskButton";
import { useTaskForm } from "@/ui/components/useTaskForm";
import { TaskBreakdown } from "@/ui/components/TaskBreakdown";
import { TimerStartCard } from "@/ui/components/TimerStartCard";
import { TimerControls } from "@/ui/components/TimerControls";
import { TrialEndedNotice, TrialLine } from "@/ui/components/TrialNotices";

export function useNowUiState() {
  const [watchMode, setWatchMode] = useState(false);
  const [reauth, setReauth] = useState(false);
  return {
    watchMode,
    setWatchMode,
    reauth,
    setReauth,
  };
}

type NowUiState = ReturnType<typeof useNowUiState>;

const EDIT_BUTTON = "edit-task";

/** The open edit of the running task. A check-in or offer comes first, and the text waits. */
function runningEdit({ facts, taskDraft }: PanelContext) {
  const { draft } = taskDraft;
  return draft && draft.id === facts.activeTask?.id && !facts.asking
    ? draft
    : null;
}

/** The popup is 600 px tall at most, so only the timer and the form show during an edit. */
const isPopupEdit = (ctx: PanelContext) =>
  ctx.surface === "popup" && runningEdit(ctx) !== null;

/** The start prompt may not take focus from a check-in or from someone typing. */
const canPromptTakeFocus = (ctx: PanelContext) =>
  !ctx.local.transient.checkInPending && !runningEdit(ctx);

interface NowViewProps {
  ui: NowUiState;
  ctx: PanelContext;
  markDone: (task: Task) => void;
  arrived: boolean;
  justStarted: boolean;
}

function TimerModeSwitch({
  showWatch,
  onChange,
}: {
  showWatch: boolean;
  onChange: (watch: boolean) => void;
}) {
  return (
    <Segmented
      name="timerMode"
      label="Timer mode"
      value={showWatch ? "stopwatch" : "pomodoro"}
      options={[
        { label: "Timer", value: "pomodoro" },
        { label: "Stopwatch", value: "stopwatch" },
      ]}
      onChange={(mode) => onChange(mode === "stopwatch")}
    />
  );
}

function IdleHero({
  ctx,
  showWatch,
  onWatchMode,
}: {
  ctx: PanelContext;
  showWatch: boolean;
  onWatchMode: (watch: boolean) => void;
}) {
  return (
    <>
      <PanelBird celebrating={ctx.facts.buddy === "celebrating"} />
      {!ctx.local.stopwatch && !ctx.facts.signedOutIdle && (
        <TimerModeSwitch showWatch={showWatch} onChange={onWatchMode} />
      )}
    </>
  );
}

function RunningTaskTitle({
  ctx,
  task,
  onEdit,
}: {
  ctx: PanelContext;
  task: Task;
  onEdit: () => void;
}) {
  const canEdit = canStartEdit(ctx.taskDraft.draft);
  return (
    <div className="plover-task-head">
      <h2 className="plover-task" title={task.title}>
        {task.title}
      </h2>
      {!ctx.local.needsSignIn && (
        <button
          type="button"
          className="plover-btn-secondary"
          data-focus-target={EDIT_BUTTON}
          aria-label="Edit task"
          disabled={!canEdit}
          title={canEdit ? undefined : EDIT_BLOCKED_REASON}
          onClick={onEdit}
        >
          Edit
        </button>
      )}
    </div>
  );
}

function RunningTask({ ctx }: { ctx: PanelContext }) {
  const form = useTaskForm(ctx, ctx.local.needsSignIn ? "timer" : EDIT_BUTTON);
  const { activeTask } = ctx.facts;
  const draft = runningEdit(ctx);
  if (draft)
    return (
      <TaskBreakdown
        {...form.props}
        draft={draft}
        onStarted={form.end}
        onEdited={({ title }) => {
          form.end();
          ctx.announcer.announce(`Saved “${title.trim()}”.`, EDIT_BUTTON);
        }}
      />
    );
  return (
    <TaskCard
      ctx={ctx}
      onEdit={() => activeTask && form.open(draftFromTask(activeTask))}
    />
  );
}

function TaskCard({ ctx, onEdit }: { ctx: PanelContext; onEdit: () => void }) {
  const { local, facts, announcer } = ctx;
  const { titledTask, asking, offer, checkInTask, activeTask } = facts;
  if (!titledTask && !asking) return null;
  return (
    <div className="plover-card plover-card-fill">
      {titledTask &&
        (asking ? (
          <p className="plover-eyebrow" title={titledTask.title}>
            {titledTask.title}
          </p>
        ) : (
          <RunningTaskTitle ctx={ctx} task={titledTask} onEdit={onEdit} />
        ))}
      {local.transient.checkInPending ? (
        <CheckIn
          task={checkInTask}
          onAnswered={(message) => announcer.announce(message, "timer")}
        />
      ) : offer ? (
        <ExtendOffer onShown={() => announcer.say(EXTEND_OFFER_TEXT)} />
      ) : (
        activeTask && <ActiveSteps task={activeTask} />
      )}
    </div>
  );
}

function IdleCheckIn({ ctx }: { ctx: PanelContext }) {
  const { checkInTask } = ctx.facts;
  return (
    <div className="plover-card plover-card-fill">
      {checkInTask && (
        <p className="plover-eyebrow" title={checkInTask.title}>
          {checkInTask.title}
        </p>
      )}
      <CheckIn
        task={checkInTask}
        onAnswered={(message) => ctx.announcer.announce(message, "start-timer")}
      />
    </div>
  );
}

function ReauthBanner({ ui }: { ui: NowUiState }) {
  const { reauth: open, setReauth: setOpen } = ui;
  return (
    <div className="plover-banner">
      <button
        type="button"
        className="plover-btn-secondary"
        onClick={() => setOpen(!open)}
      >
        Sign in again
      </button>
      {open && <SignIn intro={false} />}
    </div>
  );
}

function IdleBody({ ctx }: { ctx: PanelContext }) {
  const { surface, local, now, facts } = ctx;
  const trialMessage =
    isOnTrial(local.plan.trialEndsAt, now) ||
    trialEndedNoticeVisible(local, now);
  return (
    <div className="plover-idle" hidden={facts.signedOutIdle}>
      {surface === "buddy" ? (
        <PanelTimerOrTask ctx={ctx} />
      ) : (
        <TimerStartCard ctx={ctx} autoFocus={!facts.signedOutIdle} />
      )}
      <FocusSwitch ctx={ctx} />
      <TrialLine plan={local.plan} now={now} />
      <TrialEndedNotice local={local} now={now} />
      {!trialMessage && !facts.activeTask && (
        <CalendarHint
          connected={local.calendarConnected}
          dismissed={local.calendarHintDismissed}
        />
      )}
    </div>
  );
}

function PanelTimerOrTask({ ctx }: { ctx: PanelContext }) {
  const { draft } = ctx.taskDraft;
  const form = useTaskForm(ctx);
  if (draft)
    return (
      <TaskBreakdown
        {...form.props}
        draft={draft}
        onStarted={form.end}
        onEdited={form.end}
      />
    );
  return (
    <>
      <TimerStartCard ctx={ctx} autoFocus={false} />
      <AddTaskButton onClick={() => form.open(emptyDraft())} />
    </>
  );
}

function WatchBody({ ctx }: { ctx: PanelContext }) {
  const { local, now } = ctx;
  return (
    <>
      <StopwatchControls
        tasks={local.tasks}
        watch={local.stopwatch}
        now={now}
        canStart={canUseStopwatch(local.plan.plan)}
      />
      {local.stopwatch && !local.needsSignIn && <FocusSwitch ctx={ctx} />}
    </>
  );
}

function RunningBody({ ctx, markDone, arrived, justStarted }: NowViewProps) {
  const { surface, local, now, facts } = ctx;
  const { activeTask, asking } = facts;
  const card = <RunningTask ctx={ctx} />;
  const checkInPending = local.transient.checkInPending;
  return (
    <>
      {asking && card}
      <TimerControls
        timer={local.timer}
        timing={local}
        now={now}
        canPark={activeTask !== undefined}
        onDone={
          activeTask && !checkInPending ? () => markDone(activeTask) : undefined
        }
        autoFocusPause={justStarted && arrived}
        focusStart={arrived && canPromptTakeFocus(ctx)}
        awaitingStart={local.transient.awaitingStart}
        buddy={<PeekingBird state={facts.buddy} />}
      />
      {!asking && card}
      {!(surface === "popup" && asking) && !isPopupEdit(ctx) && (
        <FocusSwitch ctx={ctx} />
      )}
    </>
  );
}

function NowBody(props: NowViewProps & { showWatch: boolean }) {
  const { ctx, showWatch } = props;
  if (showWatch) return <WatchBody ctx={ctx} />;
  if (ctx.facts.idle) return <IdleBody ctx={ctx} />;
  return <RunningBody {...props} />;
}

function NowHeader({
  ctx,
  showWatch,
  onWatchMode,
}: {
  ctx: PanelContext;
  showWatch: boolean;
  onWatchMode: (watch: boolean) => void;
}) {
  const { surface, local, now, facts } = ctx;
  return (
    <>
      {surface === "popup" && !facts.signedOutIdle && (
        <SiteAccess dismissedUntil={local.siteBannerDismissedUntil} now={now} />
      )}
      {facts.idle && (
        <IdleHero ctx={ctx} showWatch={showWatch} onWatchMode={onWatchMode} />
      )}
      {facts.nudge && <p className="plover-nudge">{facts.nudge}</p>}
    </>
  );
}

function NowSignIn({ ctx, ui }: { ctx: PanelContext; ui: NowUiState }) {
  const { local, facts } = ctx;
  return (
    <>
      {local.transient.checkInPending && facts.idle && (
        <IdleCheckIn ctx={ctx} />
      )}
      {facts.signedOutIdle && <SignIn confirmationCard />}
      {local.needsSignIn && !facts.signedOutIdle && <ReauthBanner ui={ui} />}
    </>
  );
}

export function NowView(props: NowViewProps) {
  const { ctx, ui } = props;
  const { local, now, facts } = ctx;
  const { watchMode, setWatchMode } = ui;
  const showWatch =
    !!local.stopwatch || (watchMode && facts.idle && !local.needsSignIn);
  return (
    <>
      {!isPopupEdit(ctx) && (
        <NowHeader ctx={ctx} showWatch={showWatch} onWatchMode={setWatchMode} />
      )}
      <NowSignIn ctx={ctx} ui={ui} />
      {!isPopupEdit(ctx) && (
        <CalendarNext
          events={local.calendar.events}
          connected={local.calendarConnected}
          now={now}
        />
      )}
      <NowBody {...props} showWatch={showWatch} />
    </>
  );
}
