import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties, RefObject } from "react";
import { normalizeDomain } from "@/features/blocking/domains";
import type { BuddySnapshot } from "@/features/buddy/buddy-state";
import {
  playerMode,
  togglePanel,
  type PlayerMode,
} from "@/features/buddy/player";
import { PLAYER_SCALE } from "@/features/buddy/size";
import { isBuddyVisible } from "@/features/buddy/visibility";
import { updateSettings } from "@/shared/storage";
import type { BuddyCorner, BuddySize, Settings } from "@/shared/types";
import { Buddy } from "@/ui/components/Buddy";
import { Icon } from "@/ui/components/Icon";
import { useBuddySnapshot } from "@/ui/hooks/useBuddySnapshot";
import { PlayerTime, StopwatchTime } from "./PlayerTime";
import { MARGIN } from "./layout";
import type { PanelFrame } from "./panel-frame";
import { sendLogged } from "./send-logged";
import { useBuddyDrag } from "./use-buddy-drag";
import {
  useDragHint,
  usePanelDismissal,
  usePanelFrame,
  usePanelState,
} from "./use-panel";
import { useSyncedSettings } from "./use-synced-settings";

const CHECKIN_TEXT = "Which step did you finish?";

function cornerStyle(corner: BuddyCorner): CSSProperties {
  return {
    alignItems: corner.endsWith("left") ? "flex-start" : "flex-end",
    [corner.startsWith("top") ? "top" : "bottom"]: MARGIN,
    [corner.endsWith("left") ? "left" : "right"]: MARGIN,
  };
}

interface PanelHost {
  panel: PanelFrame;
  hostEl: HTMLElement;
  onExtensionGone: () => void;
}

export function BuddyApp(host: PanelHost) {
  const settings = useSyncedSettings();
  const [fullscreen, setFullscreen] = useState(
    () => document.fullscreenElement !== null,
  );

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement !== null);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  if (!settings || fullscreen || !isBuddyVisible(location.href, settings))
    return null;
  return <BuddyView settings={settings} {...host} />;
}

function HideMenu({
  settings,
  hint,
  below,
}: {
  settings: Settings;
  hint: boolean;
  below: boolean;
}) {
  const host = normalizeDomain(location.hostname);
  return (
    <div className={`plover-buddy-menu ${below ? "plover-below" : ""}`}>
      <div className="plover-row">
        {hint && <p className="plover-drag-hint">Drag me if I'm in the way</p>}
        {host && (
          <button
            type="button"
            className="plover-primary"
            onClick={() =>
              void updateSettings({
                hiddenSites: [...new Set([...settings.hiddenSites, host])],
              })
            }
          >
            Hide on this site
          </button>
        )}
        <button
          type="button"
          onClick={() => void updateSettings({ hideEverywhere: true })}
        >
          Hide everywhere
        </button>
      </div>
    </div>
  );
}

function StartButtons({
  mode,
  onStart,
}: {
  mode: PlayerMode;
  onStart: () => void;
}) {
  if (mode === "idle")
    return (
      <button type="button" className="plover-player-start" onClick={onStart}>
        Start
      </button>
    );
  if (mode === "waiting")
    return (
      <button
        type="button"
        className="plover-player-start"
        onClick={() => void sendLogged({ type: "timer/resume" })}
      >
        Start next block
      </button>
    );
  return null;
}

function PauseButton({ mode }: { mode: PlayerMode }) {
  const label = mode === "paused" ? "Resume" : "Pause";
  return (
    <button
      type="button"
      className="plover-player-btn is-filled"
      aria-label={label}
      title={label}
      onClick={() =>
        void sendLogged({
          type: mode === "paused" ? "timer/resume" : "timer/pause",
        })
      }
    >
      <Icon name={mode === "paused" ? "play" : "pause"} filled />
    </button>
  );
}

function ToggleButton({
  open,
  onToggle,
}: {
  open: boolean;
  onToggle: () => void;
}) {
  const label = open ? "Close Plover" : "Open Plover";
  return (
    <button
      type="button"
      className="plover-player-btn"
      aria-label={label}
      aria-expanded={open}
      title={label}
      onClick={onToggle}
    >
      <Icon name={open ? "collapse" : "expand"} />
    </button>
  );
}

interface PlayerProps {
  snap: BuddySnapshot;
  mode: PlayerMode;
  open: boolean;
  size: BuddySize;
  playerRef: RefObject<HTMLDivElement | null>;
  faceRef: RefObject<HTMLButtonElement | null>;
  faceHandlers: ReturnType<typeof useBuddyDrag>["faceHandlers"];
  onStart: () => void;
  onToggle: () => void;
}

function PlayerFace({
  snap,
  open,
  faceRef,
  faceHandlers,
}: Pick<PlayerProps, "snap" | "open" | "faceRef" | "faceHandlers">) {
  return (
    <button
      ref={faceRef}
      type="button"
      className="plover-player-face"
      aria-label="Open Plover"
      aria-expanded={open}
      {...faceHandlers}
    >
      <span className="plover-player-face-clip">
        <Buddy state={snap.buddyState} />
      </span>
    </button>
  );
}

function RunningTime({ snap, mode }: Pick<PlayerProps, "snap" | "mode">) {
  const { clock, stopwatch } = snap;
  if (mode === "stopwatch" && stopwatch)
    return (
      <StopwatchTime
        key={stopwatch.pausedAt ?? "running"}
        stopwatch={stopwatch}
      />
    );
  if (!clock || mode === "waiting") return null;
  return (
    <>
      <PlayerTime clock={clock} />
      <PauseButton mode={mode} />
    </>
  );
}

function Player({
  snap,
  mode,
  open,
  size,
  playerRef,
  faceRef,
  faceHandlers,
  onStart,
  onToggle,
}: PlayerProps) {
  const accent =
    snap.clock && snap.clock.phase !== "work" ? "is-break" : "is-work";
  return (
    <div
      ref={playerRef}
      className={`plover-player is-${mode} ${accent}`}
      data-mode={mode}
      style={{ zoom: PLAYER_SCALE[size] }}
    >
      <PlayerFace
        snap={snap}
        open={open}
        faceRef={faceRef}
        faceHandlers={faceHandlers}
      />
      <StartButtons mode={mode} onStart={onStart} />
      <RunningTime snap={snap} mode={mode} />
      {mode !== "idle" && <ToggleButton open={open} onToggle={onToggle} />}
    </div>
  );
}

function useBuddyController(
  settings: Settings,
  { panel, hostEl, onExtensionGone }: PanelHost,
) {
  const snap = useBuddySnapshot(onExtensionGone);
  const { panelState, setPanelState } = usePanelState(snap);
  const open = panelState.open;
  const faceRef = useRef<HTMLButtonElement>(null);
  const toggle = () => setPanelState(togglePanel);
  const { drag, playerRef, faceHandlers } = useBuddyDrag(toggle);
  const close = useCallback(
    () => setPanelState({ open: false, auto: false }),
    [setPanelState],
  );
  const hint = useDragHint(open, snap);

  usePanelFrame(panel, {
    shown: open && !drag,
    corner: settings.buddyCorner,
    size: settings.buddySize,
    theme: settings.theme,
  });
  usePanelDismissal({ open, hostEl, panel, faceRef, onClose: close });

  return {
    snap,
    open,
    drag,
    hint,
    playerRef,
    faceRef,
    faceHandlers,
    toggle,
    openPanel: () => setPanelState({ open: true, auto: false }),
    startBlock: () =>
      void sendLogged({ type: "task/startRecent" }).then((succeeded) => {
        if (!succeeded) setPanelState({ open: true, auto: false });
      }),
  };
}

function Bubble({
  text,
  below,
  onClick,
}: {
  text: string;
  below: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={`plover-bubble ${below ? "plover-below" : ""}`}
      onClick={onClick}
    >
      {text}
    </button>
  );
}

function BuddyView({ settings, ...host }: PanelHost & { settings: Settings }) {
  const view = useBuddyController(settings, host);
  const { snap, open, drag } = view;
  if (!snap) return null;

  const below = settings.buddyCorner.startsWith("top");
  const bubble = snap.checkInPending ? CHECKIN_TEXT : snap.nudgeText;
  const style = drag
    ? { left: drag.x, top: drag.y }
    : cornerStyle(settings.buddyCorner);

  return (
    <div
      className="plover-buddy-wrap"
      data-theme={settings.theme === "system" ? undefined : settings.theme}
      style={style}
    >
      {open && !drag && (
        <HideMenu settings={settings} hint={view.hint} below={below} />
      )}
      {!open && !drag && bubble && (
        <Bubble text={bubble} below={below} onClick={view.openPanel} />
      )}
      <Player
        snap={snap}
        mode={playerMode(snap)}
        open={open}
        size={settings.buddySize}
        playerRef={view.playerRef}
        faceRef={view.faceRef}
        faceHandlers={view.faceHandlers}
        onStart={view.startBlock}
        onToggle={view.toggle}
      />
    </div>
  );
}
