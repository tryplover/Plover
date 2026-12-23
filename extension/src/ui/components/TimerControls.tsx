import { useEffect, useRef } from "react";
import type { ReactNode, RefObject } from "react";
import type { Command } from "@/shared/messages";
import type { PhaseTiming } from "@/features/timer/progress";
import type { TimerState } from "@/features/timer/types";
import { Icon } from "@/ui/components/Icon";
import { isBreakPhase, TimerRing } from "@/ui/components/TimerRing";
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
    <button
      ref={pauseRef}
      data-focus-target="timer"
      type="button"
      className="plover-btn-round"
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
    </button>
  );
}

function SkipButton({ isBreak, run }: { isBreak: boolean; run: RunCommand }) {
  const label = isBreak ? "Skip break" : "Skip to break";
  return (
    <button
      type="button"
      className="plover-btn-icon is-outlined"
      aria-label={label}
      title={label}
      onClick={() => void run({ type: "timer/skip" })}
    >
      <Icon name="skip" size={17} strokeWidth={2.6} />
    </button>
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
      <button
        type="button"
        className="plover-btn-icon is-outlined"
        aria-label="Mark task done"
        title="Mark task done"
        onClick={onDone}
      >
        <Icon name="check" size={18} strokeWidth={2.8} />
      </button>
    );
  }
  return (
    <button
      type="button"
      className="plover-btn-icon is-outlined"
      aria-label="Stop"
      title="Stop"
      onClick={() => void run({ type: "timer/stop" })}
    >
      <Icon name="stop" size={17} strokeWidth={2.6} />
    </button>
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
      {awaitingStart && (
        <p className="plover-phase">Ready for the next block?</p>
      )}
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
        <button
          type="button"
          className="plover-btn-secondary"
          onClick={() => void run({ type: "task/park" })}
        >
          Save for later
        </button>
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
      <div className="plover-timer plover-card">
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
      </div>
    </div>
  );
}
