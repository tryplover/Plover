import { useEffect, useRef, useState } from "react";
import type { CSSProperties, MouseEvent, PointerEvent } from "react";
import { normalizeDomain } from "@/features/blocking/domains";
import {
  isCloseKey,
  isPanelCloseMessage,
  isPanelHeightMessage,
  shouldCloseOnPointer,
} from "@/features/buddy/panel-dismiss";
import {
  followAttention,
  needsAttention,
  playerMode,
  togglePanel,
  type PanelState,
} from "@/features/buddy/player";
import { PLAYER_SCALE } from "@/features/buddy/size";
import {
  isBuddyVisible,
  nearestCorner,
  showDragHint,
} from "@/features/buddy/visibility";
import { sendCommand } from "@/shared/messages";
import { updateSettings } from "@/shared/storage";
import type { BuddyCorner, Settings } from "@/shared/types";
import { Buddy } from "@/ui/components/Buddy";
import { Icon } from "@/ui/components/Icon";
import { useBuddySnapshot } from "@/ui/hooks/useBuddySnapshot";
import { PlayerTime } from "./PlayerTime";
import { MARGIN } from "./layout";
import type { PanelFrame } from "./panel-frame";
import { useSyncedSettings } from "./use-synced-settings";

const DRAG_THRESHOLD = 4;
const CHECKIN_TEXT = "Which step did you finish?";

function cornerStyle(corner: BuddyCorner): CSSProperties {
  return {
    alignItems: corner.endsWith("left") ? "flex-start" : "flex-end",
    [corner.startsWith("top") ? "top" : "bottom"]: MARGIN,
    [corner.endsWith("left") ? "left" : "right"]: MARGIN,
  };
}

export function BuddyApp({
  panel,
  hostEl,
}: {
  panel: PanelFrame;
  hostEl: HTMLElement;
}) {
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
  return <BuddyView settings={settings} panel={panel} hostEl={hostEl} />;
}

function BuddyView({
  settings,
  panel,
  hostEl,
}: {
  settings: Settings;
  panel: PanelFrame;
  hostEl: HTMLElement;
}) {
  const snap = useBuddySnapshot();
  const [panelState, setPanelState] = useState<PanelState>({
    open: false,
    auto: false,
  });
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const start = useRef<{
    x: number;
    y: number;
    dx: number;
    dy: number;
    moved: boolean;
  } | null>(null);
  const playerRef = useRef<HTMLDivElement>(null);
  const faceRef = useRef<HTMLButtonElement>(null);
  const suppressClick = useRef(false);
  const attention = useRef<boolean | null>(null);
  const open = panelState.open;
  const [hintShown, setHintShown] = useState(false);
  const corner = settings.buddyCorner;
  const size = settings.buddySize;

  const attentionNow = snap ? needsAttention(snap) : null;
  useEffect(() => {
    if (attentionNow === null) return;
    const was = attention.current;
    attention.current = attentionNow;
    if (was === null) return;
    setPanelState((previous) => followAttention(previous, was, attentionNow));
  }, [attentionNow]);

  useEffect(() => {
    if (open && !drag) panel.show(corner, size);
    else panel.hide();
  }, [open, drag, corner, size, panel]);
  useEffect(() => () => panel.hide(), [panel]);

  const seen = snap?.dragHintSeen ?? true;
  const hint = showDragHint(open, seen, hintShown);
  const [prevOpen, setPrevOpen] = useState(false);
  if (open !== prevOpen) {
    setPrevOpen(open);
    setHintShown(open && !seen);
  }
  useEffect(() => {
    if (open && !seen) void sendCommand({ type: "buddy/dragHintSeen" });
  }, [open, seen]);

  useEffect(() => {
    if (!open) return;
    const close = () => setPanelState({ open: false, auto: false });
    const closeAndFocus = () => {
      close();
      faceRef.current?.focus();
    };
    const onKey = (event: KeyboardEvent) => {
      if (isCloseKey(event.key)) closeAndFocus();
    };
    const onPointer = (event: globalThis.PointerEvent) => {
      if (
        shouldCloseOnPointer(event.composedPath(), hostEl, panel.frameElement())
      )
        close();
    };
    const onMessage = (event: MessageEvent) => {
      const frameWindow = panel.frameWindow();
      if (isPanelCloseMessage(event.data, event.source, frameWindow))
        closeAndFocus();
      else if (isPanelHeightMessage(event.data, event.source, frameWindow))
        panel.setContentHeight(event.data.height);
    };
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("pointerdown", onPointer, true);
    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("pointerdown", onPointer, true);
      window.removeEventListener("message", onMessage);
    };
  }, [open, hostEl, panel]);

  if (!snap) return null;

  function toggle() {
    setPanelState(togglePanel);
  }

  function onPointerDown(event: PointerEvent) {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    suppressClick.current = false;
    const box = playerRef.current?.getBoundingClientRect();
    start.current = {
      x: event.clientX,
      y: event.clientY,
      dx: box ? event.clientX - box.left : 0,
      dy: box ? event.clientY - box.top : 0,
      moved: false,
    };
  }

  function onPointerMove(event: PointerEvent) {
    const dragStart = start.current;
    if (!dragStart) return;
    if (
      !dragStart.moved &&
      Math.hypot(event.clientX - dragStart.x, event.clientY - dragStart.y) <
        DRAG_THRESHOLD
    )
      return;
    dragStart.moved = true;
    setDrag({
      x: event.clientX - dragStart.dx,
      y: event.clientY - dragStart.dy,
    });
  }

  function onPointerUp(event: PointerEvent) {
    const dragStart = start.current;
    start.current = null;
    if (!dragStart) return;
    if (dragStart.moved) {
      suppressClick.current = true;
      setDrag(null);
      void updateSettings({
        buddyCorner: nearestCorner(
          event.clientX,
          event.clientY,
          window.innerWidth,
          window.innerHeight,
        ),
      });
    }
  }

  function onFaceClick(event: MouseEvent) {
    const afterDrag = suppressClick.current;
    suppressClick.current = false;
    if (afterDrag && event.detail !== 0) return;
    toggle();
  }

  function onPointerCancel() {
    start.current = null;
    setDrag(null);
  }

  function startBlock() {
    void sendCommand({ type: "task/startRecent" }).then((response) => {
      if (!response.ok) setPanelState({ open: true, auto: false });
    });
  }

  const host = normalizeDomain(location.hostname);
  const style: CSSProperties = drag
    ? { left: drag.x, top: drag.y }
    : cornerStyle(corner);
  const below = corner.startsWith("top");
  const bubble = snap.checkInPending ? CHECKIN_TEXT : snap.nudgeText;
  const mode = playerMode(snap);
  const accent =
    snap.clock && snap.clock.phase !== "work" ? "is-break" : "is-work";

  return (
    <div
      className="plover-buddy-wrap"
      data-theme={settings.theme === "system" ? undefined : settings.theme}
      style={style}
    >
      {open && !drag && (
        <div className={`plover-buddy-menu ${below ? "plover-below" : ""}`}>
          <div className="plover-row">
            {hint && (
              <p className="plover-drag-hint">Drag me if I'm in the way</p>
            )}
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
      )}
      {!open && !drag && bubble && (
        <button
          type="button"
          className={`plover-bubble ${below ? "plover-below" : ""}`}
          onClick={() => setPanelState({ open: true, auto: false })}
        >
          {bubble}
        </button>
      )}
      <div
        ref={playerRef}
        className={`plover-player is-${mode} ${accent}`}
        data-mode={mode}
        style={{ zoom: PLAYER_SCALE[size] }}
      >
        <button
          ref={faceRef}
          type="button"
          className="plover-player-face"
          aria-label="Open Plover"
          aria-expanded={open}
          onClick={onFaceClick}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
        >
          <span className="plover-player-face-clip">
            <Buddy state={snap.buddyState} placement="face" />
          </span>
        </button>
        {mode === "idle" && (
          <button
            type="button"
            className="plover-player-start"
            onClick={startBlock}
          >
            Start
          </button>
        )}
        {mode === "waiting" && (
          <button
            type="button"
            className="plover-player-start"
            onClick={() => void sendCommand({ type: "timer/resume" })}
          >
            Start next block
          </button>
        )}
        {snap.clock && mode !== "waiting" && (
          <>
            <PlayerTime clock={snap.clock} />
            <button
              type="button"
              className="plover-player-btn is-filled"
              aria-label={mode === "paused" ? "Resume" : "Pause"}
              title={mode === "paused" ? "Resume" : "Pause"}
              onClick={() =>
                void sendCommand({
                  type: mode === "paused" ? "timer/resume" : "timer/pause",
                })
              }
            >
              <Icon name={mode === "paused" ? "play" : "pause"} filled />
            </button>
          </>
        )}
        {mode !== "idle" && (
          <button
            type="button"
            className="plover-player-btn"
            aria-label={open ? "Close Plover" : "Open Plover"}
            aria-expanded={open}
            title={open ? "Close Plover" : "Open Plover"}
            onClick={toggle}
          >
            <Icon name={open ? "collapse" : "expand"} />
          </button>
        )}
      </div>
    </div>
  );
}
