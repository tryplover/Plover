import { useState } from "react";
import { EXTEND_OFFER_TEXT } from "@/features/buddy/buddy-state";
import {
  canUseStopwatch,
  isOnTrial,
  trialEndedNoticeVisible,
} from "@/features/plan/limits";
import type { Task } from "@/shared/types";
import { ActiveSteps } from "@/ui/components/ActiveSteps";
import { Buddy } from "@/ui/components/Buddy";
import { CalendarHint, CalendarNext } from "@/ui/components/CalendarNext";
import { CheckIn } from "@/ui/components/CheckIn";
import { ExtendOffer } from "@/ui/components/ExtendOffer";
import { FocusSwitch } from "@/ui/components/PanelFocusSwitch";
import { PanelBird } from "@/ui/components/PanelBird";
import { idleHeroFor, type PanelContext } from "@/ui/components/panel-layout";
import { Segmented } from "@/ui/components/Segmented";
import { SignIn } from "@/ui/components/SignIn";
import { SiteAccess } from "@/ui/components/SiteAccess";
import { StopwatchControls } from "@/ui/components/StopwatchControls";
import { AddTaskButton } from "@/ui/components/AddTaskButton";
import { TaskBreakdown } from "@/ui/components/TaskBreakdown";
import { TimerStartCard } from "@/ui/components/TimerStartCard";
import { TimerControls } from "@/ui/components/TimerControls";
import { TrialEndedNotice, TrialLine } from "@/ui/components/TrialNotices";

export function useNowUiState() {
  const [watchMode, setWatchMode] = useState(false);
  const [reauth, setReauth] = useState(false);
  const [addingTask, setAddingTask] = useState(false);
  return {
    watchMode,
    setWatchMode,
    reauth,
    setReauth,
    addingTask,
    setAddingTask,
  };
}

type NowUiState = ReturnType<typeof useNowUiState>;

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
  if (idleHeroFor(ctx) === "buddy")
    return (
      <div className="plover-buddy-large">
        <Buddy state={ctx.facts.buddy} />
      </div>
    );
  return (
    <>
      <PanelBird celebrating={ctx.facts.buddy === "celebrating"} />
      {!ctx.local.stopwatch && (
        <TimerModeSwitch showWatch={showWatch} onChange={onWatchMode} />
      )}
    </>
  );
}

function TaskCard({ ctx }: { ctx: PanelContext }) {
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
          <h2 className="plover-task" title={titledTask.title}>
            {titledTask.title}
          </h2>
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
      {checkInTask && <p className="plover-eyebrow">{checkInTask.title}</p>}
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

function IdleBody({ ctx, ui }: { ctx: PanelContext; ui: NowUiState }) {
  const { surface, local, now, facts } = ctx;
  const trialMessage =
    isOnTrial(local.plan.trialEndsAt, now) ||
    trialEndedNoticeVisible(local, now);
  return (
    <div className="plover-idle" hidden={facts.signedOutIdle}>
      {surface === "buddy" ? (
        <PanelTimerOrTask ctx={ctx} ui={ui} />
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

function useCloseFormWhenBusy(ctx: PanelContext, ui: NowUiState) {
  if (!ctx.facts.idle && ui.addingTask) ui.setAddingTask(false);
}

function PanelTimerOrTask({ ctx, ui }: { ctx: PanelContext; ui: NowUiState }) {
  const { local, now, workMinutes, announcer } = ctx;
  const { addingTask, setAddingTask } = ui;
  function close() {
    setAddingTask(false);
    announcer.requestFocus("add-task");
  }
  if (addingTask)
    return (
      <TaskBreakdown
        events={local.calendar.events}
        workMinutes={workMinutes}
        now={now}
        onStarted={() => setAddingTask(false)}
        onClose={close}
      />
    );
  return (
    <>
      <TimerStartCard ctx={ctx} autoFocus={false} />
      <AddTaskButton onClick={() => setAddingTask(true)} />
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
  const card = <TaskCard ctx={ctx} />;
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
        focusStart={arrived && !checkInPending}
        awaitingStart={local.transient.awaitingStart}
        buddy={<Buddy state={facts.buddy} placement="peek" />}
      />
      {!asking && card}
      {!(surface === "popup" && asking) && <FocusSwitch ctx={ctx} />}
    </>
  );
}

function NowBody(props: NowViewProps & { showWatch: boolean }) {
  const { ctx, showWatch } = props;
  if (showWatch) return <WatchBody ctx={ctx} />;
  if (ctx.facts.idle) return <IdleBody ctx={ctx} ui={props.ui} />;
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
      {local.needsSignIn && !facts.idle && <ReauthBanner ui={ui} />}
    </>
  );
}

export function NowView(props: NowViewProps) {
  const { ctx, ui } = props;
  const { local, now, facts } = ctx;
  const { watchMode, setWatchMode } = ui;
  useCloseFormWhenBusy(ctx, ui);
  const showWatch =
    !!local.stopwatch || (watchMode && facts.idle && !local.needsSignIn);
  return (
    <>
      <NowHeader ctx={ctx} showWatch={showWatch} onWatchMode={setWatchMode} />
      <NowSignIn ctx={ctx} ui={ui} />
      <CalendarNext
        events={local.calendar.events}
        connected={local.calendarConnected}
        now={now}
      />
      <NowBody {...props} showWatch={showWatch} />
    </>
  );
}
