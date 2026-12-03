import { useEffect, useRef, useState } from "react";
import type { CSSProperties, MouseEvent, PointerEvent } from "react";
import { normalizeDomain } from "@/features/blocking/domains";
import {
  isCloseKey,
  isPanelCloseMessage,
  isPanelHeightMessage,
  shouldCloseOnPointer,
} from "@/features/buddy/panel-dismiss";
import { BUDDY_DIMENSIONS } from "@/features/buddy/size";
import {
  isBuddyVisible,
  nearestCorner,
  showDragHint,
} from "@/features/buddy/visibility";
import { sendCommand } from "@/shared/messages";
import { updateSettings } from "@/shared/storage";
import type { BuddyCorner, Settings } from "@/shared/types";
import { Buddy } from "@/ui/components/Buddy";
import { useBuddySnapshot } from "@/ui/hooks/useBuddySnapshot";
import { BuddyClock } from "./BuddyClock";
import { MARGIN } from "./layout";
import type { PanelFrame } from "./panel-frame";
import { useSyncedSettings } from "./use-synced-settings";

const DRAG_THRESHOLD = 4;
const CHECKIN_TEXT = "Which step did you finish?";
const READY_TEXT = "Ready for the next block?";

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
  const [open, setOpen] = useState(false);
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const start = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const [hintShown, setHintShown] = useState(false);
  const corner = settings.buddyCorner;
  const size = settings.buddySize;
  const dims = BUDDY_DIMENSIONS[size];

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
    const close = () => setOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (isCloseKey(e.key)) close();
    };
    const onPointer = (e: globalThis.PointerEvent) => {
      if (shouldCloseOnPointer(e.composedPath(), hostEl, panel.frameElement()))
        close();
    };
    const onMessage = (e: MessageEvent) => {
      const frameWindow = panel.frameWindow();
      if (isPanelCloseMessage(e.data, e.source, frameWindow)) close();
      else if (isPanelHeightMessage(e.data, e.source, frameWindow))
        panel.setContentHeight(e.data.height);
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

  function onPointerDown(e: PointerEvent) {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    suppressClick.current = false;
    start.current = { x: e.clientX, y: e.clientY, moved: false };
  }

  function onPointerMove(e: PointerEvent) {
    const s = start.current;
    if (!s) return;
    if (
      !s.moved &&
      Math.hypot(e.clientX - s.x, e.clientY - s.y) < DRAG_THRESHOLD
    )
      return;
    s.moved = true;
    setDrag({
      x: e.clientX - dims.width / 2,
      y: e.clientY - dims.height / 2,
    });
  }

  function onPointerUp(e: PointerEvent) {
    const s = start.current;
    start.current = null;
    if (!s) return;
    if (s.moved) {
      suppressClick.current = true;
      setDrag(null);
      void updateSettings({
        buddyCorner: nearestCorner(
          e.clientX,
          e.clientY,
          window.innerWidth,
          window.innerHeight,
        ),
      });
    }
  }

  function onClick(e: MouseEvent) {
    const afterDrag = suppressClick.current;
    suppressClick.current = false;
    if (afterDrag && e.detail !== 0) return;
    setOpen((o) => !o);
  }

  function onPointerCancel() {
    start.current = null;
    setDrag(null);
  }

  const host = normalizeDomain(location.hostname);
  const style: CSSProperties = drag
    ? { left: drag.x, top: drag.y }
    : cornerStyle(corner);
  const below = corner.startsWith("top");
  const bubble = snap.checkInPending
    ? CHECKIN_TEXT
    : snap.awaitingStart
      ? READY_TEXT
      : snap.nudgeText;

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
          onClick={() => setOpen(true)}
        >
          {bubble}
        </button>
      )}
      <button
        type="button"
        className="plover-buddy-button"
        aria-label="Plover"
        aria-expanded={open}
        onClick={onClick}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
      >
        <div
          className="plover-buddy-figure"
          style={
            {
              "--plover-buddy-w": `${dims.width}px`,
              "--plover-buddy-h": `${dims.height}px`,
            } as CSSProperties
          }
        >
          <Buddy state={snap.buddyState} />
          {snap.clock && !drag && <BuddyClock clock={snap.clock} />}
        </div>
      </button>
    </div>
  );
}
