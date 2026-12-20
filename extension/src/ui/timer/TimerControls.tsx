import { Card } from "@/ui/cards/Card";
import { Button } from "@/ui/buttons/Button";
import { IconButton } from "@/ui/buttons/IconButton";
import { RoundButton } from "@/ui/buttons/RoundButton";
import { useEffect, useRef } from "react";
import type { ReactNode, RefObject } from "react";
import type { Command } from "@/shared/messages";
import type { PhaseTiming } from "@/features/timer/progress";
import type { TimerState } from "@/features/timer/types";
import { Icon } from "@/ui/visuals/Icon";
import { isBreakPhase, TimerRing } from "@/ui/visuals/TimerRing";
import { useCommand } from "@/ui/hooks/useCommand";

type RunCommand = (command: Command) => Promise<boolean>;

function useFocusPause(
  autoFocusPause: boolean,
  awaitingStart: boolean,
  focusStart: boolean,
): RefObject<HTMLButtonElement | null> {
  const pauseRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (autoFocusPause && document.hasFocus()) pauseRef.current?.focus();
  }, [autoFocusPause]);
  useEffect(() => {
    if (awaitingStart && focusStart && document.hasFocus())
      pauseRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- focus only when the start prompt appears, not when focusStart changes
  }, [awaitingStart]);
  return pauseRef;
}

function PlayButton({
  paused,
  awaitingStart,
  pauseRef,
  run,
}: {
  paused: boolean;
  awaitingStart: boolean;
  pauseRef: RefObject<HTMLButtonElement | null>;
  run: RunCommand;
}) {
  const label = awaitingStart ? "Start" : paused ? "Resume" : "Pause";
  return (
    <RoundButton
      ref={pauseRef}
      data-focus-target="timer"
      aria-label={label}
      title={label}
      onClick={() =>
        void run({ type: paused ? "timer/resume" : "timer/pause" })
      }
    >
      <Icon
        name={paused ? "play" : "pause"}
        filled
        size={24}
        strokeWidth={paused ? 2 : 3.4}
      />
    </RoundButton>
  );
}

function SkipButton({ isBreak, run }: { isBreak: boolean; run: RunCommand }) {
  const label = isBreak ? "Skip break" : "Skip to break";
  return (
    <IconButton
      className="is-outlined"
      label={label}
      title={label}
      onClick={() => void run({ type: "timer/skip" })}
    >
      <Icon name="skip" size={17} strokeWidth={2.6} />
    </IconButton>
  );
}

function EndButton({
  onDone,
  run,
}: {
  onDone: (() => void) | undefined;
  run: RunCommand;
}) {
  if (onDone) {
    return (
      <IconButton
        className="is-outlined"
        label="Mark task done"
        title="Mark task done"
        onClick={onDone}
      >
        <Icon name="check" size={18} strokeWidth={2.8} />
      </IconButton>
    );
  }
  return (
    <IconButton
      className="is-outlined"
      label="Stop"
      title="Stop"
      onClick={() => void run({ type: "timer/stop" })}
    >
      <Icon name="stop" size={17} strokeWidth={2.6} />
    </IconButton>
  );
}

interface SideProps {
  timer: TimerState;
  awaitingStart: boolean;
  canPark: boolean;
  onDone: (() => void) | undefined;
  autoFocusPause: boolean;
  focusStart: boolean;
}

function TimerSide(props: SideProps) {
  const { timer, awaitingStart, canPark, onDone } = props;
  const pauseRef = useFocusPause(
    props.autoFocusPause,
    awaitingStart,
    props.focusStart,
  );
  const { run, error } = useCommand();
  return (
    <div className="plover-timer-side">
      <div className="plover-timer-controls">
        {!awaitingStart && (
          <SkipButton isBreak={isBreakPhase(timer)} run={run} />
        )}
        <PlayButton
          paused={timer.pausedAt !== null}
          awaitingStart={awaitingStart}
          pauseRef={pauseRef}
          run={run}
        />
        <EndButton onDone={onDone} run={run} />
      </div>
      {canPark && (
        <Button
          variant="secondary"
          onClick={() => void run({ type: "task/park" })}
        >
          Save for later
        </Button>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

interface TimerControlsProps {
  timer: TimerState;
  timing: PhaseTiming;
  now: number;
  buddy?: ReactNode;
  canPark?: boolean;
  onDone?: () => void;
  autoFocusPause?: boolean;
  focusStart?: boolean;
  awaitingStart?: boolean;
}

export function TimerControls(props: TimerControlsProps) {
  const { timer, timing, now, buddy } = props;
  const awaitingStart = props.awaitingStart ?? false;
  return (
    <div className="plover-run">
      {buddy && <div className="plover-peek">{buddy}</div>}
      <Card className="plover-timer">
        <TimerRing
          timer={timer}
          timing={timing}
          now={now}
          awaitingStart={awaitingStart}
        />
        <TimerSide
          timer={timer}
          awaitingStart={awaitingStart}
          canPark={props.canPark ?? false}
          onDone={props.onDone}
          autoFocusPause={props.autoFocusPause ?? false}
          focusStart={props.focusStart ?? true}
        />
      </Card>
    </div>
  );
}
