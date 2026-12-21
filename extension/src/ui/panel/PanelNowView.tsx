import { Card } from "@/ui/cards/Card";
import { Button } from "@/ui/buttons/Button";
import { useState } from "react";
import { EXTEND_OFFER_TEXT } from "@/features/buddy/buddy-state";
import { isOnTrial, trialEndedNoticeVisible } from "@/features/plan/limits";
import type { Task } from "@/shared/types";
import { proPreview } from "@/shared/preview";
import { ActiveSteps } from "@/ui/tasks/ActiveSteps";
import { Buddy } from "@/ui/visuals/Buddy";
import { CalendarHint, CalendarNext } from "@/ui/calendar/CalendarNext";
import { CheckIn } from "@/ui/tasks/CheckIn";
import { ExtendOffer } from "@/ui/tasks/ExtendOffer";
import {
  BlockNowCard,
  FocusConflictCard,
  FocusCorner,
} from "@/ui/panel/PanelFocusSwitch";
import { PanelBird } from "@/ui/visuals/PanelBird";
import { showsSandyBird, type PanelContext } from "@/ui/panel/panel-layout";
import { Segmented } from "@/ui/controls/Segmented";
import { SignIn } from "@/ui/signin/SignIn";
import { SiteAccess } from "@/ui/blocking/SiteAccess";
import { StopwatchControls } from "@/ui/timer/StopwatchControls";
import { TaskBreakdown } from "@/ui/tasks/TaskBreakdown";
import { TimerControls } from "@/ui/timer/TimerControls";
import { TrialEndedNotice, TrialLine } from "@/ui/plan/TrialNotices";

export function useNowUiState() {
  const [watchMode, setWatchMode] = useState(false);
  const [reauth, setReauth] = useState(false);
  return { watchMode, setWatchMode, reauth, setReauth };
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
  const { surface, local, facts } = ctx;
  if (showsSandyBird(ctx)) return <PanelBird />;
  const plain = !facts.signedOutIdle && !local.stopwatch;
  return (
    <div className="plover-buddy-large">
      <Buddy state={facts.buddy} />
      {proPreview && plain ? (
        <TimerModeSwitch showWatch={showWatch} onChange={onWatchMode} />
      ) : (
        surface === "popup" &&
        plain && <p className="plover-tagline">Ready when you are.</p>
      )}
    </div>
  );
}

function TaskCard({ ctx }: { ctx: PanelContext }) {
  const { local, facts, announcer } = ctx;
  const { titledTask, asking, offer, checkInTask, activeTask } = facts;
  if (!titledTask && !asking) return null;
  return (
    <Card className="plover-card-fill">
      {titledTask &&
        (asking ? (
          <p className="plover-eyebrow">{titledTask.title}</p>
        ) : (
          <h2 className="plover-task">{titledTask.title}</h2>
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
    </Card>
  );
}

function IdleCheckIn({ ctx }: { ctx: PanelContext }) {
  const { checkInTask } = ctx.facts;
  return (
    <Card>
      {checkInTask && <p className="plover-eyebrow">{checkInTask.title}</p>}
      <CheckIn
        task={checkInTask}
        onAnswered={(message) => ctx.announcer.announce(message, "task-input")}
      />
    </Card>
  );
}

function ReauthBanner({ ui }: { ui: NowUiState }) {
  const { reauth: open, setReauth: setOpen } = ui;
  return (
    <div className="plover-banner">
      <Button variant="secondary" onClick={() => setOpen(!open)}>
        Sign in again
      </Button>
      {open && <SignIn intro={false} />}
    </div>
  );
}

function IdleBody({ ctx }: { ctx: PanelContext }) {
  const { surface, local, now, workMinutes, facts } = ctx;
  const trialMessage =
    isOnTrial(local.plan.trialEndsAt, now) ||
    trialEndedNoticeVisible(local, now);
  return (
    <div className="plover-idle" hidden={facts.signedOutIdle}>
      <TaskBreakdown
        events={local.calendar.events}
        workMinutes={workMinutes}
        now={now}
        autoFocus={surface === "popup" && !facts.signedOutIdle}
      />
      <FocusConflictCard ctx={ctx} />
      <BlockNowCard ctx={ctx} />
      <TrialLine plan={local.plan} now={now} />
      <TrialEndedNotice local={local} now={now} />
      {!trialMessage && (
        <CalendarHint
          connected={local.calendarConnected}
          dismissed={local.calendarHintDismissed}
        />
      )}
    </div>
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
      />
      {local.stopwatch && !local.needsSignIn && <BlockNowCard ctx={ctx} />}
    </>
  );
}

function RunningBody({ ctx, markDone, arrived, justStarted }: NowViewProps) {
  const { local, now, facts } = ctx;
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
      <BlockNowCard ctx={ctx} />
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
      {surface === "popup" && (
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
      {facts.signedOutIdle && <SignIn />}
      {local.needsSignIn && !facts.idle && <ReauthBanner ui={ui} />}
    </>
  );
}

export function NowView(props: NowViewProps) {
  const { ctx, ui } = props;
  const { local, now, facts } = ctx;
  const { watchMode, setWatchMode } = ui;
  const showWatch =
    !!local.stopwatch ||
    (proPreview && watchMode && facts.idle && !local.needsSignIn);
  const corner =
    !facts.signedOutIdle &&
    !local.needsSignIn &&
    (!showWatch || !!local.stopwatch);
  return (
    <>
      {corner && <FocusCorner ctx={ctx} />}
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
