import type { ReactNode } from "react";
import type { PlayerMode } from "@/features/buddy/player";
import { Icon } from "@/ui/visuals/Icon";
import { sendLogged } from "./send-logged";

function PlayerButton({
  label,
  filled,
  onClick,
  children,
  ...aria
}: {
  label: string;
  filled?: boolean;
  onClick: () => void;
  children: ReactNode;
  "aria-expanded"?: boolean;
}) {
  return (
    <button
      type="button"
      className={filled ? "plover-player-btn is-filled" : "plover-player-btn"}
      aria-label={label}
      title={label}
      onClick={onClick}
      {...aria}
    >
      {children}
    </button>
  );
}

function StartButton({
  onClick,
  children,
}: {
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button type="button" className="plover-player-start" onClick={onClick}>
      {children}
    </button>
  );
}

export function StartButtons({
  mode,
  onStart,
}: {
  mode: PlayerMode;
  onStart: () => void;
}) {
  if (mode === "idle")
    return <StartButton onClick={onStart}>Start</StartButton>;
  if (mode === "waiting")
    return (
      <StartButton onClick={() => void sendLogged({ type: "timer/resume" })}>
        Start next block
      </StartButton>
    );
  return null;
}

export function PauseButton({ mode }: { mode: PlayerMode }) {
  const label = mode === "paused" ? "Resume" : "Pause";
  return (
    <PlayerButton
      filled
      label={label}
      onClick={() =>
        void sendLogged({
          type: mode === "paused" ? "timer/resume" : "timer/pause",
        })
      }
    >
      <Icon name={mode === "paused" ? "play" : "pause"} filled />
    </PlayerButton>
  );
}

export function ToggleButton({
  open,
  onToggle,
}: {
  open: boolean;
  onToggle: () => void;
}) {
  const label = open ? "Close Plover" : "Open Plover";
  return (
    <PlayerButton label={label} aria-expanded={open} onClick={onToggle}>
      <Icon name={open ? "collapse" : "expand"} />
    </PlayerButton>
  );
}
